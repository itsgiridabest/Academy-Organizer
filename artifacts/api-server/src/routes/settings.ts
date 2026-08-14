import { Router } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router = Router();

// Single-user app: preferences live in a singleton row (id = 1).
const SINGLETON_ID = 1;

const DEFAULTS = {
  canvasUrl: "",
  canvasToken: "",
  dashboardStyle: "default",
  theme: "light",
  textColor: "default",
  background: "none",
  customBackground: "",
  backgroundFit: "cover",
  backgroundPosition: "center",
  autoSyncEnabled: true,
  lastSyncAt: null,
};

function toSettings(row: {
  canvasUrl: string;
  canvasToken: string;
  dashboardStyle: string;
  theme: string;
  textColor: string;
  background: string;
  customBackground: string;
  backgroundFit: string;
  backgroundPosition: string;
  autoSyncEnabled: boolean;
  lastSyncAt: string | null;
}) {
  return {
    canvasUrl: row.canvasUrl,
    canvasToken: row.canvasToken,
    dashboardStyle: row.dashboardStyle,
    theme: row.theme,
    textColor: row.textColor,
    background: row.background,
    customBackground: row.customBackground,
    backgroundFit: row.backgroundFit,
    backgroundPosition: row.backgroundPosition,
    autoSyncEnabled: row.autoSyncEnabled,
    lastSyncAt: row.lastSyncAt,
  };
}

router.get("/settings", async (_req, res) => {
  const [row] = await db
    .select()
    .from(settingsTable)
    .where(eq(settingsTable.id, SINGLETON_ID));

  if (!row) return res.json(DEFAULTS);
  return res.json(toSettings(row));
});

router.put("/settings", async (req, res) => {
  const body = UpdateSettingsBody.parse(req.body);

  const [existing] = await db
    .select()
    .from(settingsTable)
    .where(eq(settingsTable.id, SINGLETON_ID));

  if (existing) {
    const [updated] = await db
      .update(settingsTable)
      .set(body)
      .where(eq(settingsTable.id, SINGLETON_ID))
      .returning();
    return res.json(toSettings(updated));
  }

  const [created] = await db
    .insert(settingsTable)
    .values({ id: SINGLETON_ID, ...body })
    .returning();
  return res.json(toSettings(created));
});

export default router;
