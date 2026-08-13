import { Router } from "express";
import { db, gpaCoursesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateGpaCourseBody,
  UpdateGpaCourseBody,
  UpdateGpaCourseParams,
  DeleteGpaCourseParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/gpa-courses", async (_req, res) => {
  const rows = await db
    .select()
    .from(gpaCoursesTable)
    .orderBy(gpaCoursesTable.createdAt);
  res.json(rows);
});

router.post("/gpa-courses", async (req, res) => {
  const body = CreateGpaCourseBody.parse(req.body);
  const [course] = await db.insert(gpaCoursesTable).values(body).returning();
  res.status(201).json(course);
});

router.put("/gpa-courses/:id", async (req, res) => {
  const { id } = UpdateGpaCourseParams.parse({ id: Number(req.params.id) });
  const body = UpdateGpaCourseBody.parse(req.body);

  const [updated] = await db
    .update(gpaCoursesTable)
    .set(body)
    .where(eq(gpaCoursesTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.delete("/gpa-courses/:id", async (req, res) => {
  const { id } = DeleteGpaCourseParams.parse({ id: Number(req.params.id) });
  await db.delete(gpaCoursesTable).where(eq(gpaCoursesTable.id, id));
  res.status(204).send();
});

export default router;
