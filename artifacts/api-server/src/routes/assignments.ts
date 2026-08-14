import { Router } from "express";
import { db, assignmentsTable, subjectsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  CreateAssignmentBody,
  GetAssignmentParams,
  UpdateAssignmentParams,
  UpdateAssignmentBody,
  DeleteAssignmentParams,
  ListAssignmentsQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/assignments", async (req, res) => {
  const query = ListAssignmentsQueryParams.parse({
    subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
    status: req.query.status,
  });

  const conditions = [];
  if (query.subjectId) conditions.push(eq(assignmentsTable.subjectId, query.subjectId));
  if (query.status) conditions.push(eq(assignmentsTable.status, query.status));

  const rows = await db
    .select({
      id: assignmentsTable.id,
      subjectId: assignmentsTable.subjectId,
      title: assignmentsTable.title,
      description: assignmentsTable.description,
      dueDate: assignmentsTable.dueDate,
      priority: assignmentsTable.priority,
      status: assignmentsTable.status,
      grade: assignmentsTable.grade,
      completedAt: assignmentsTable.completedAt,
      canvasCourseId: assignmentsTable.canvasCourseId,
      canvasAssignmentId: assignmentsTable.canvasAssignmentId,
      submissionTypes: assignmentsTable.submissionTypes,
      createdAt: assignmentsTable.createdAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(assignmentsTable)
    .leftJoin(subjectsTable, eq(assignmentsTable.subjectId, subjectsTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(assignmentsTable.dueDate);

  res.json(rows);
});

router.post("/assignments", async (req, res) => {
  const body = CreateAssignmentBody.parse(req.body);
  const [assignment] = await db.insert(assignmentsTable).values(body).returning();
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, assignment.subjectId));
  res.status(201).json({ ...assignment, subject });
});

router.get("/assignments/:id", async (req, res) => {
  const { id } = GetAssignmentParams.parse({ id: Number(req.params.id) });
  const rows = await db
    .select({
      id: assignmentsTable.id,
      subjectId: assignmentsTable.subjectId,
      title: assignmentsTable.title,
      description: assignmentsTable.description,
      dueDate: assignmentsTable.dueDate,
      priority: assignmentsTable.priority,
      status: assignmentsTable.status,
      grade: assignmentsTable.grade,
      completedAt: assignmentsTable.completedAt,
      canvasCourseId: assignmentsTable.canvasCourseId,
      canvasAssignmentId: assignmentsTable.canvasAssignmentId,
      submissionTypes: assignmentsTable.submissionTypes,
      createdAt: assignmentsTable.createdAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(assignmentsTable)
    .leftJoin(subjectsTable, eq(assignmentsTable.subjectId, subjectsTable.id))
    .where(eq(assignmentsTable.id, id));
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  return res.json(rows[0]);
});

router.put("/assignments/:id", async (req, res) => {
  const { id } = UpdateAssignmentParams.parse({ id: Number(req.params.id) });
  const body = UpdateAssignmentBody.parse(req.body);

  const [existing] = await db.select().from(assignmentsTable).where(eq(assignmentsTable.id, id));
  if (!existing) return res.status(404).json({ error: "Not found" });

  // Auto-manage completion timestamp when status flips to/from "completed"
  const nextStatus = body.status ?? existing.status;
  const data: Record<string, unknown> = { ...body };
  if (nextStatus === "completed" && existing.status !== "completed") {
    data.completedAt = new Date();
  }
  if (nextStatus !== "completed" && existing.status === "completed") {
    data.completedAt = null;
  }

  const [updated] = await db
    .update(assignmentsTable)
    .set(data as typeof body)
    .where(eq(assignmentsTable.id, id))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, updated.subjectId));
  return res.json({ ...updated, subject });
});

router.delete("/assignments/:id", async (req, res) => {
  const { id } = DeleteAssignmentParams.parse({ id: Number(req.params.id) });
  await db.delete(assignmentsTable).where(eq(assignmentsTable.id, id));
  res.status(204).send();
});

export default router;
