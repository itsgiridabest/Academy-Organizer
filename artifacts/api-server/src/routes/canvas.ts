import { Router } from "express";
import { db, subjectsTable, assignmentsTable } from "@workspace/db";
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

export default router;
