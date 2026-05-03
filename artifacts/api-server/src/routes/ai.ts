import { Router } from "express";
import { db, chatMessagesTable } from "@workspace/db";
import { AiChatBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { desc } from "drizzle-orm";

const router = Router();

router.post("/ai/chat", async (req, res) => {
  const body = AiChatBody.parse(req.body);

  const history = await db
    .select()
    .from(chatMessagesTable)
    .orderBy(chatMessagesTable.createdAt)
    .limit(20);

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

  const response = await openai.chat.completions.create({
    model: "gpt-5.1",
    max_completion_tokens: 1024,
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

export default router;
