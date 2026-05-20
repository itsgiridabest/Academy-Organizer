import OpenAI from "openai";

const OPENROUTER_FREE_MODEL = "openrouter/free";
const DEAD_OPENROUTER_FREE_MODELS = new Set([
  "meta-llama/llama-3.1-8b-instruct:free",
]);

function getOpenRouterModel() {
  const model = (process.env.OPENROUTER_MODEL ?? process.env.AI_MODEL)?.trim();

  if (!model || DEAD_OPENROUTER_FREE_MODELS.has(model)) {
    return OPENROUTER_FREE_MODEL;
  }

  return model;
}

function getSiteUrl() {
  const rawUrl =
    process.env.SITE_URL ??
    process.env.VERCEL_PROJECT_PRODUCTION_URL ??
    process.env.VERCEL_URL ??
    "studyforgiri.vercel.app";

  return rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
}

export function getAiClient() {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (openRouterKey) {
    return {
      client: new OpenAI({
        baseURL: "https://openrouter.ai/api/v1",
        apiKey: openRouterKey,
        defaultHeaders: {
          "HTTP-Referer": getSiteUrl(),
          "X-Title": "StudyForGiri",
        },
      }),
      model: getOpenRouterModel(),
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
