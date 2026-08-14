import { Router } from "express";
import { db, subjectsTable, assignmentsTable, settingsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

const COLORS = [
  "#C15F3C", "#1C6BBB", "#557A46", "#8B5A44", "#D97706",
  "#6D28D9", "#0E7490", "#B91C1C", "#4D7C0F", "#9333EA",
  "#0369A1", "#A21CAF", "#15803D", "#B45309", "#1D4ED8",
];

function parseSyncBody(body: unknown): { canvasUrl: string; canvasToken: string } {
  if (!body || typeof body !== "object") {
    throw new Error("Request body is required");
  }
  const b = body as Record<string, unknown>;
  if (typeof b.canvasUrl !== "string" || !b.canvasUrl.trim()) {
    throw new Error("Canvas URL is required");
  }
  if (typeof b.canvasToken !== "string" || !b.canvasToken.trim()) {
    throw new Error("Canvas API token is required");
  }
  return { canvasUrl: b.canvasUrl.trim(), canvasToken: b.canvasToken.trim() };
}

interface CanvasCourse {
  id: number;
  name: string;
  course_code?: string;
}

interface CanvasAssignment {
  id: number;
  name: string;
  description?: string;
  due_at?: string | null;
  points_possible?: number;
  course_id?: number;
  submission_types?: string[];
}

async function canvasFetch(
  canvasUrl: string,
  token: string,
  path: string,
): Promise<{ data: unknown[]; nextUrl: string | null }> {
  const base = canvasUrl.replace(/\/$/, "");
  // `path` may be a relative API path (first request) or an absolute URL
  // returned in the Canvas `Link` pagination header (subsequent requests).
  const url = path.startsWith("http") ? path : `${base}/api/v1/${path}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error("Invalid Canvas API token. Please check your token and try again.");
    }
    if (res.status === 404) {
      throw new Error("Canvas URL not found. Make sure it looks like https://your-school.instructure.com");
    }
    throw new Error(`Canvas API error (${res.status}): ${await res.text().then(t => t.slice(0, 200))}`);
  }

  const data = (await res.json()) as unknown[];

  // Parse Link header for pagination
  const linkHeader = res.headers.get("link");
  let nextUrl: string | null = null;
  if (linkHeader) {
    const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/);
    if (match) nextUrl = match[1];
  }

  return { data, nextUrl };
}

async function fetchAllPages(
  canvasUrl: string,
  token: string,
  path: string,
): Promise<unknown[]> {
  const results: unknown[] = [];
  let currentPath = path;

  while (currentPath) {
    const { data, nextUrl } = await canvasFetch(canvasUrl, token, currentPath);
    results.push(...data);
    if (!nextUrl) break;
    // Pass the absolute next-page URL straight through.
    currentPath = nextUrl;
  }

  return results;
}

router.post("/canvas/sync", async (req, res) => {
  const { canvasUrl, canvasToken } = parseSyncBody(req.body);

  // 1. Fetch all active courses
  const coursesRaw = await fetchAllPages(
    canvasUrl,
    canvasToken,
    "courses?enrollment_state=active&per_page=50",
  ) as CanvasCourse[];

  let subjectsCreated = 0;
  let subjectsUpdated = 0;
  let assignmentsCreated = 0;
  let assignmentsSkipped = 0;

  // 2. For each course, create or update subject
  for (let i = 0; i < coursesRaw.length; i++) {
    const course = coursesRaw[i];
    if (!course.name) continue;

    const color = COLORS[i % COLORS.length];

    // Find existing subject by name
    const [existing] = await db
      .select({ id: subjectsTable.id })
      .from(subjectsTable)
      .where(eq(subjectsTable.name, course.name));

    let subjectId: number;

    if (existing) {
      subjectId = existing.id;
      await db
        .update(subjectsTable)
        .set({ period: course.course_code ?? undefined })
        .where(eq(subjectsTable.id, subjectId));
      subjectsUpdated++;
    } else {
      const [created] = await db
        .insert(subjectsTable)
        .values({
          name: course.name,
          color,
          period: course.course_code ?? undefined,
        })
        .returning({ id: subjectsTable.id });
      subjectId = created.id;
      subjectsCreated++;
    }

    // 3. Fetch assignments for this course
    const assignmentsRaw = await fetchAllPages(
      canvasUrl,
      canvasToken,
      `courses/${course.id}/assignments?per_page=50`,
    ) as CanvasAssignment[];

    // 4. Upsert each assignment
    for (const a of assignmentsRaw) {
      if (!a.name) continue;

      // Check if assignment already exists (match by title + subjectId)
      const [existingAssign] = await db
        .select({ id: assignmentsTable.id })
        .from(assignmentsTable)
        .where(
          and(
            eq(assignmentsTable.subjectId, subjectId),
            eq(assignmentsTable.title, a.name),
          ),
        );

      if (existingAssign) {
        // Update due date if changed
        await db
          .update(assignmentsTable)
          .set({
            description: a.description ?? undefined,
            dueDate: a.due_at ? new Date(a.due_at) : undefined,
            canvasCourseId: course.id,
            canvasAssignmentId: a.id,
            submissionTypes: JSON.stringify(a.submission_types ?? []),
          })
          .where(eq(assignmentsTable.id, existingAssign.id));
        assignmentsSkipped++;
        continue;
      }

      await db.insert(assignmentsTable).values({
        subjectId,
        title: a.name,
        description: a.description ?? undefined,
        dueDate: a.due_at ? new Date(a.due_at) : undefined,
        priority: "medium",
        status: "pending",
        canvasCourseId: course.id,
        canvasAssignmentId: a.id,
        submissionTypes: JSON.stringify(a.submission_types ?? []),
      });
      assignmentsCreated++;
    }
  }

  return res.json({
    coursesFound: coursesRaw.length,
    subjectsCreated,
    subjectsUpdated,
    assignmentsCreated,
    assignmentsSkipped,
  });
});

async function getCanvasCredentialsFromSettings(): Promise<{ canvasUrl: string; canvasToken: string }> {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  if (!row || !row.canvasUrl || !row.canvasToken) {
    throw new Error("Canvas credentials are not configured. Save them in Settings first.");
  }
  return { canvasUrl: row.canvasUrl.trim(), canvasToken: row.canvasToken.trim() };
}

async function getLinkedCanvasAssignment(assignmentId: number) {
  const [assignment] = await db
    .select()
    .from(assignmentsTable)
    .where(eq(assignmentsTable.id, assignmentId));
  if (!assignment) throw new Error("Assignment not found");
  if (!assignment.canvasCourseId || !assignment.canvasAssignmentId) {
    throw new Error("This assignment is not linked to a Canvas assignment. Sync from Canvas first.");
  }
  return assignment;
}

router.post("/canvas/turn-in", async (req, res) => {
  const body = (req.body ?? {}) as {
    assignmentId?: number;
    submissionType?: string;
    body?: string;
    url?: string;
    fileIds?: number[];
  };
  if (!body.assignmentId || !body.submissionType) {
    return res.status(400).json({ error: "assignmentId and submissionType are required" });
  }

  const { canvasUrl, canvasToken } = await getCanvasCredentialsFromSettings();
  const assignment = await getLinkedCanvasAssignment(body.assignmentId);

  const params = new URLSearchParams();
  params.set("submission[submission_type]", body.submissionType);
  if (body.submissionType === "online_text_entry") {
    params.set("submission[body]", body.body ?? "");
  }
  if (body.submissionType === "online_url" && body.url) {
    params.set("submission[url]", body.url);
  }
  (body.fileIds ?? []).forEach((id, i) => {
    params.set(`submission[file_ids][${i}]`, String(id));
  });

  const base = canvasUrl.replace(/\/$/, "");
  const resp = await fetch(
    `${base}/api/v1/courses/${assignment.canvasCourseId}/assignments/${assignment.canvasAssignmentId}/submissions`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${canvasToken}` },
      body: params,
    },
  );

  if (!resp.ok) {
    throw new Error(`Canvas submission failed (${resp.status})`);
  }

  return res.json({ ok: true });
});

router.post("/canvas/upload", async (req, res) => {
  const body = (req.body ?? {}) as {
    assignmentId?: number;
    fileName?: string;
    contentType?: string;
    dataBase64?: string;
  };
  if (!body.assignmentId || !body.fileName || !body.dataBase64) {
    return res.status(400).json({ error: "assignmentId, fileName, and dataBase64 are required" });
  }

  const { canvasUrl, canvasToken } = await getCanvasCredentialsFromSettings();
  const assignment = await getLinkedCanvasAssignment(body.assignmentId);

  const fileBytes = Buffer.from(body.dataBase64, "base64");
  const base = canvasUrl.replace(/\/$/, "");
  const contentType = body.contentType || "application/octet-stream";

  // Step 1: ask Canvas for an upload location
  const qs = new URLSearchParams({
    name: body.fileName,
    size: String(fileBytes.length),
    content_type: contentType,
  });
  const step1 = await fetch(
    `${base}/api/v1/courses/${assignment.canvasCourseId}/assignments/${assignment.canvasAssignmentId}/submissions/self/files?${qs.toString()}`,
    { method: "POST", headers: { Authorization: `Bearer ${canvasToken}` } },
  );
  if (!step1.ok) {
    throw new Error(`Canvas upload init failed (${step1.status})`);
  }
  const fileInfo = (await step1.json()) as {
    id: number;
    upload_url: string;
    upload_params?: Record<string, string>;
  };

  // Step 2: upload the file bytes to the returned URL (multipart, no auth)
  const form = new FormData();
  for (const [key, value] of Object.entries(fileInfo.upload_params ?? {})) {
    form.append(key, value);
  }
  form.append("file", new Blob([fileBytes], { type: contentType }), body.fileName);

  const step2 = await fetch(fileInfo.upload_url, {
    method: "POST",
    body: form,
    redirect: "manual",
  });
  if (step2.status >= 400) {
    throw new Error(`Canvas file upload failed (${step2.status})`);
  }

  // Step 3: follow the redirect back to Canvas to finalize the upload
  const location = step2.headers.get("location");
  if (location) {
    const finalizeUrl = location.startsWith("http") ? location : `${base}${location}`;
    const finalize = await fetch(finalizeUrl, {
      headers: { Authorization: `Bearer ${canvasToken}` },
    });
    if (finalize.status >= 400) {
      throw new Error(`Canvas upload finalize failed (${finalize.status})`);
    }
  }

  return res.json({ fileId: fileInfo.id });
});

export default router;
