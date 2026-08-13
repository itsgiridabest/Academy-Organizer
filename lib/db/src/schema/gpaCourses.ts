import { pgTable, serial, text, real, timestamp } from "drizzle-orm/pg-core";

export const gpaCoursesTable = pgTable("gpa_courses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  grade: text("grade").notNull(),
  credits: real("credits").notNull().default(1),
  type: text("type").notNull().default("regular"),
  semester: text("semester").notNull().default("s1"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type GpaCourse = typeof gpaCoursesTable.$inferSelect;
