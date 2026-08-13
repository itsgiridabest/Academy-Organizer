import { Router } from "express";
import { db, chatMessagesTable, flashcardsTable, subjectsTable } from "@workspace/db";
import { AiChatBody, ExamPrepBody } from "@workspace/api-zod";
import { getAiClient } from "../lib/openrouter";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.post("/ai/chat", async (req, res) => {
  const body = AiChatBody.parse(req.body);
  const { client, model } = getAiClient();

  // Keep the most recent messages for context (newest first, then reversed
  // back to chronological order). Ordering ascending + limit would keep the
  // oldest messages instead and the context would never update.
  const history = (
    await db
      .select()
      .from(chatMessagesTable)
      .orderBy(desc(chatMessagesTable.createdAt))
      .limit(20)
  ).reverse();

  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    {
      role: "system",
      content: `You are a helpful AI tutor for a high school student at Massachusetts Academy of Math & Science (Mass Academy), a rigorous STEM school. 
You help with all subjects including math, science, computer science, English, history, and more. 
Be concise, clear, and encouraging. Break down complex topics. Use examples where helpful.
${body.subjectContext ? `Current subject context: ${body.subjectContext}` : ""}`,
    },
    ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    { role: "user", content: body.message },
  ];

  const response = await client.chat.completions.create({
    model,
    max_tokens: 1024,
    messages,
  });

  const reply = response.choices[0]?.message?.content ?? "";

  await db.insert(chatMessagesTable).values({ role: "user", content: body.message });
  const [saved] = await db.insert(chatMessagesTable).values({ role: "assistant", content: reply }).returning();

  res.json({ reply, messageId: saved.id });
});

router.get("/ai/chat/history", async (req, res) => {
  const messages = await db
    .select()
    .from(chatMessagesTable)
    .orderBy(chatMessagesTable.createdAt)
    .limit(100);
  res.json(messages);
});

router.delete("/ai/chat/history", async (req, res) => {
  await db.delete(chatMessagesTable);
  res.status(204).send();
});

router.post("/ai/exam-prep", async (req, res) => {
  const body = ExamPrepBody.parse(req.body);
  const { client, model } = getAiClient();
  const history = body.history ?? [];

  const cards = await db
    .select({ front: flashcardsTable.front, back: flashcardsTable.back })
    .from(flashcardsTable)
    .where(eq(flashcardsTable.subjectId, body.subjectId));

  const [subject] = await db
    .select({ name: subjectsTable.name })
    .from(subjectsTable)
    .where(eq(subjectsTable.id, body.subjectId));

  const cardList = cards
    .map((c, i) => `Q${i + 1}: ${c.front}\nA${i + 1}: ${c.back}`)
    .join("\n\n");

  const systemPrompt = `You are a rigorous but encouraging exam prep tutor for a student at Massachusetts Academy of Math & Science.
Your job is to quiz the student on their flashcards for ${subject?.name ?? "their subject"}.

Here are all the flashcard Q&A pairs you must use as your question bank:
${cardList || "No flashcards found — ask the student to add some first."}

Rules:
1. Start by asking ONE question from the list. Do not reveal the answer yet.
2. When the student answers, evaluate it carefully. Partial credit is fine for partial answers.
3. Respond with a JSON object (no markdown, no code fences) in EXACTLY this format:
   {"reply":"Your encouraging feedback + the next question (or wrap-up if all done)","isCorrect":true,"feedback":"Brief explanation of why correct/incorrect"}
   - isCorrect: true if their answer is correct or substantially correct, false otherwise, null if this is the first message
4. Keep replies concise and energetic. After feedback on their answer, immediately ask the next question.
5. Track which questions you've already asked and don't repeat them.
6. After all questions are exhausted, summarize their performance and offer encouragement.
7. NEVER output anything except valid JSON.`;

  const messages: { role: "system" | "user" | "assistant"; content: string }[] = [
    { role: "system", content: systemPrompt },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: body.message },
  ];

  const response = await client.chat.completions.create({
    model,
    max_tokens: 512,
    messages,
  });

  const raw = response.choices[0]?.message?.content ?? '{"reply":"Sorry, something went wrong. Try again!","isCorrect":null}';

  let parsed: { reply: string; isCorrect?: boolean | null; feedback?: string } = { reply: raw };
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = { reply: raw, isCorrect: null };
  }

  res.json({
    reply: parsed.reply,
    isCorrect: parsed.isCorrect ?? null,
    feedback: parsed.feedback ?? null,
  });
});

export default router;
