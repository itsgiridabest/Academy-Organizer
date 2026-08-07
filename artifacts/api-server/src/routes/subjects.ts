import { Router } from "express";
import { db, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateSubjectBody,
  GetSubjectParams,
  UpdateSubjectParams,
  UpdateSubjectBody,
  DeleteSubjectParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/subjects", async (req, res) => {
  const subjects = await db.select().from(subjectsTable).orderBy(subjectsTable.createdAt);
  res.json(subjects);
});

router.post("/subjects", async (req, res) => {
  const body = CreateSubjectBody.parse(req.body);
  const [subject] = await db.insert(subjectsTable).values(body).returning();
  res.status(201).json(subject);
});

router.get("/subjects/:id", async (req, res) => {
  const { id } = GetSubjectParams.parse({ id: Number(req.params.id) });
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, id));
  if (!subject) return res.status(404).json({ error: "Not found" });
  return res.json(subject);
});

router.put("/subjects/:id", async (req, res) => {
  const { id } = UpdateSubjectParams.parse({ id: Number(req.params.id) });
  const body = UpdateSubjectBody.parse(req.body);
  const [updated] = await db.update(subjectsTable).set(body).where(eq(subjectsTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.delete("/subjects/:id", async (req, res) => {
  const { id } = DeleteSubjectParams.parse({ id: Number(req.params.id) });
  await db.delete(subjectsTable).where(eq(subjectsTable.id, id));
  res.status(204).send();
});

export default router;
