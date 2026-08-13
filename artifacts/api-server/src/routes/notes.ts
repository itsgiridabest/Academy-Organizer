import { Router } from "express";
import { db, notesTable, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateNoteBody,
  GetNoteParams,
  UpdateNoteParams,
  UpdateNoteBody,
  DeleteNoteParams,
  ListNotesQueryParams,
  SummarizeNoteParams,
} from "@workspace/api-zod";
import { getAiClient } from "../lib/openrouter";

const router = Router();

router.get("/notes", async (req, res) => {
  const query = ListNotesQueryParams.parse({
    subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
  });

  const rows = await db
    .select({
      id: notesTable.id,
      subjectId: notesTable.subjectId,
      title: notesTable.title,
      content: notesTable.content,
      summary: notesTable.summary,
      createdAt: notesTable.createdAt,
      updatedAt: notesTable.updatedAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(notesTable)
    .leftJoin(subjectsTable, eq(notesTable.subjectId, subjectsTable.id))
    .where(query.subjectId ? eq(notesTable.subjectId, query.subjectId) : undefined)
    .orderBy(notesTable.updatedAt);

  res.json(rows);
});

router.post("/notes", async (req, res) => {
  const body = CreateNoteBody.parse(req.body);
  const [note] = await db.insert(notesTable).values(body).returning();
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, note.subjectId));
  res.status(201).json({ ...note, subject });
});

router.get("/notes/:id", async (req, res) => {
  const { id } = GetNoteParams.parse({ id: Number(req.params.id) });
  const rows = await db
    .select({
      id: notesTable.id,
      subjectId: notesTable.subjectId,
      title: notesTable.title,
      content: notesTable.content,
      summary: notesTable.summary,
      createdAt: notesTable.createdAt,
      updatedAt: notesTable.updatedAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(notesTable)
    .leftJoin(subjectsTable, eq(notesTable.subjectId, subjectsTable.id))
    .where(eq(notesTable.id, id));
  if (!rows[0]) return res.status(404).json({ error: "Not found" });
  return res.json(rows[0]);
});

router.put("/notes/:id", async (req, res) => {
  const { id } = UpdateNoteParams.parse({ id: Number(req.params.id) });
  const body = UpdateNoteBody.parse(req.body);
  const [updated] = await db
    .update(notesTable)
    .set({ ...body, updatedAt: new Date() })
    .where(eq(notesTable.id, id))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, updated.subjectId));
  return res.json({ ...updated, subject });
});

router.delete("/notes/:id", async (req, res) => {
  const { id } = DeleteNoteParams.parse({ id: Number(req.params.id) });
  await db.delete(notesTable).where(eq(notesTable.id, id));
  res.status(204).send();
});

router.post("/notes/:id/summarize", async (req, res) => {
  const { id } = SummarizeNoteParams.parse({ id: Number(req.params.id) });
  const [note] = await db.select().from(notesTable).where(eq(notesTable.id, id));
  if (!note) return res.status(404).json({ error: "Not found" });
  const { client, model } = getAiClient();

  const response = await client.chat.completions.create({
    model,
    max_tokens: 512,
    messages: [
      {
        role: "system",
        content: "You are a study assistant. Summarize the following notes concisely in 2-4 bullet points that capture the key ideas.",
      },
      { role: "user", content: note.content },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "";
  await db.update(notesTable).set({ summary: text, updatedAt: new Date() }).where(eq(notesTable.id, id));
  return res.json({ text });
});

export default router;
