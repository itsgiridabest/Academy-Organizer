import { Router } from "express";
import { db, flashcardsTable, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateFlashcardBody,
  UpdateFlashcardParams,
  UpdateFlashcardBody,
  DeleteFlashcardParams,
  ListFlashcardsQueryParams,
  GenerateFlashcardsBody,
} from "@workspace/api-zod";
import { getAiClient } from "../lib/openrouter";

const router = Router();

router.get("/flashcards", async (req, res) => {
  const query = ListFlashcardsQueryParams.parse({
    subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
  });

  const rows = await db
    .select({
      id: flashcardsTable.id,
      subjectId: flashcardsTable.subjectId,
      front: flashcardsTable.front,
      back: flashcardsTable.back,
      difficulty: flashcardsTable.difficulty,
      lastReviewed: flashcardsTable.lastReviewed,
      createdAt: flashcardsTable.createdAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(flashcardsTable)
    .leftJoin(subjectsTable, eq(flashcardsTable.subjectId, subjectsTable.id))
    .where(query.subjectId ? eq(flashcardsTable.subjectId, query.subjectId) : undefined)
    .orderBy(flashcardsTable.createdAt);

  res.json(rows);
});

router.post("/flashcards", async (req, res) => {
  const body = CreateFlashcardBody.parse(req.body);
  const [flashcard] = await db.insert(flashcardsTable).values(body).returning();
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, flashcard.subjectId));
  res.status(201).json({ ...flashcard, subject });
});

router.post("/flashcards/generate", async (req, res) => {
  const body = GenerateFlashcardsBody.parse(req.body);
  const { client, model } = getAiClient();
  const count = body.count ?? 5;

  const response = await client.chat.completions.create({
    model,
    max_tokens: 2048,
    messages: [
      {
        role: "system",
        content: `You are a study assistant. Generate exactly ${count} flashcards from the provided content. 
Return a JSON array with objects having "front" (question) and "back" (answer) fields only. 
Make questions clear and concise. Make answers accurate and helpful for studying.
Return ONLY the JSON array, no other text.`,
      },
      { role: "user", content: body.content },
    ],
  });

  const text = response.choices[0]?.message?.content ?? "[]";
  let cards: { front: string; back: string }[] = [];
  try {
    cards = JSON.parse(text);
  } catch {
    cards = [];
  }

  const inserted = await Promise.all(
    cards.map(async (card) => {
      const [fc] = await db
        .insert(flashcardsTable)
        .values({ subjectId: body.subjectId, front: card.front, back: card.back, difficulty: "medium" })
        .returning();
      const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, fc.subjectId));
      return { ...fc, subject };
    })
  );

  res.json(inserted);
});

router.put("/flashcards/:id", async (req, res) => {
  const { id } = UpdateFlashcardParams.parse({ id: Number(req.params.id) });
  const body = UpdateFlashcardBody.parse(req.body);
  const [updated] = await db.update(flashcardsTable).set(body).where(eq(flashcardsTable.id, id)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, updated.subjectId));
  return res.json({ ...updated, subject });
});

router.delete("/flashcards/:id", async (req, res) => {
  const { id } = DeleteFlashcardParams.parse({ id: Number(req.params.id) });
  await db.delete(flashcardsTable).where(eq(flashcardsTable.id, id));
  res.status(204).send();
});

export default router;
