import { Router } from "express";
import { db, subjectsTable, assignmentsTable, notesTable, flashcardsTable, studySessionsTable } from "@workspace/db";
import { eq, and, gte, lte, sql, ne } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (req, res) => {
  const now = new Date();
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [subjects] = await db.select({ count: sql<number>`count(*)::int` }).from(subjectsTable);
  const [allAssignments] = await db.select({ count: sql<number>`count(*)::int` }).from(assignmentsTable);
  const [pending] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentsTable)
    .where(ne(assignmentsTable.status, "completed"));
  const [completed] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentsTable)
    .where(eq(assignmentsTable.status, "completed"));
  const [notes] = await db.select({ count: sql<number>`count(*)::int` }).from(notesTable);
  const [flashcards] = await db.select({ count: sql<number>`count(*)::int` }).from(flashcardsTable);
  const [weekStudy] = await db
    .select({ total: sql<number>`coalesce(sum(duration_minutes), 0)::int` })
    .from(studySessionsTable)
    .where(gte(studySessionsTable.createdAt, weekAgo));
  const [overdue] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentsTable)
    .where(
      and(
        lte(assignmentsTable.dueDate, now),
        ne(assignmentsTable.status, "completed")
      )
    );

  res.json({
    totalSubjects: subjects.count,
    totalAssignments: allAssignments.count,
    pendingAssignments: pending.count,
    completedAssignments: completed.count,
    totalNotes: notes.count,
    totalFlashcards: flashcards.count,
    weeklyStudyMinutes: weekStudy.total,
    overdueCount: overdue.count,
  });
});

router.get("/dashboard/upcoming", async (req, res) => {
  const now = new Date();
  const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      id: assignmentsTable.id,
      subjectId: assignmentsTable.subjectId,
      title: assignmentsTable.title,
      description: assignmentsTable.description,
      dueDate: assignmentsTable.dueDate,
      priority: assignmentsTable.priority,
      status: assignmentsTable.status,
      grade: assignmentsTable.grade,
      createdAt: assignmentsTable.createdAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(assignmentsTable)
    .leftJoin(subjectsTable, eq(assignmentsTable.subjectId, subjectsTable.id))
    .where(
      and(
        gte(assignmentsTable.dueDate, now),
        lte(assignmentsTable.dueDate, weekLater),
        ne(assignmentsTable.status, "completed")
      )
    )
    .orderBy(assignmentsTable.dueDate);

  res.json(rows);
});

router.get("/dashboard/study-stats", async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      subjectId: subjectsTable.id,
      subjectName: subjectsTable.name,
      color: subjectsTable.color,
      totalMinutes: sql<number>`coalesce(sum(${studySessionsTable.durationMinutes}), 0)::int`,
    })
    .from(subjectsTable)
    .leftJoin(
      studySessionsTable,
      and(
        eq(studySessionsTable.subjectId, subjectsTable.id),
        gte(studySessionsTable.createdAt, weekAgo)
      )
    )
    .groupBy(subjectsTable.id, subjectsTable.name, subjectsTable.color)
    .orderBy(subjectsTable.name);

  res.json(rows);
});

export default router;
