import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

// Single-user app: one row (id = 1) holds all user preferences.
export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  canvasUrl: text("canvas_url").notNull().default(""),
  canvasToken: text("canvas_token").notNull().default(""),
  dashboardStyle: text("dashboard_style").notNull().default("default"),
  theme: text("theme").notNull().default("light"),
  textColor: text("text_color").notNull().default("default"),
  background: text("background").notNull().default("none"),
  customBackground: text("custom_background").notNull().default(""),
  backgroundFit: text("background_fit").notNull().default("cover"),
  backgroundPosition: text("background_position").notNull().default("center"),
  autoSyncEnabled: boolean("auto_sync_enabled").notNull().default(true),
  lastSyncAt: text("last_sync_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export type SettingsRow = typeof settingsTable.$inferSelect;
