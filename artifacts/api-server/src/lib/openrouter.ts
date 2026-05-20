import OpenAI from "openai";

export function getAiClient() {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (openRouterKey) {
    return {
      client: new OpenAI({
        baseURL: "https://openrouter.ai/api/v1",
        apiKey: openRouterKey,
        defaultHeaders: {
          "HTTP-Referer": "https://studyforgiri.app",
          "X-Title": "StudyForGiri",
        },
      }),
      model: process.env.OPENROUTER_MODEL ?? process.env.AI_MODEL ?? "openrouter/free",
    };
  }

  if (openAiKey) {
    return {
      client: new OpenAI({ apiKey: openAiKey }),
      model: process.env.OPENAI_MODEL ?? process.env.AI_MODEL ?? "gpt-4o-mini",
    };
  }

  throw new Error(
    "AI tutor is missing an API key. Set OPENROUTER_API_KEY or OPENAI_API_KEY in Vercel Production environment variables.",
  );
}
