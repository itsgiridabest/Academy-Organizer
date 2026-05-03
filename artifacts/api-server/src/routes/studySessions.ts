import { Router } from "express";
import { db, studySessionsTable, subjectsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateStudySessionBody,
  ListStudySessionsQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/study-sessions", async (req, res) => {
  const query = ListStudySessionsQueryParams.parse({
    subjectId: req.query.subjectId ? Number(req.query.subjectId) : undefined,
  });

  const rows = await db
    .select({
      id: studySessionsTable.id,
      subjectId: studySessionsTable.subjectId,
      durationMinutes: studySessionsTable.durationMinutes,
      notes: studySessionsTable.notes,
      createdAt: studySessionsTable.createdAt,
      subject: {
        id: subjectsTable.id,
        name: subjectsTable.name,
        color: subjectsTable.color,
        teacher: subjectsTable.teacher,
        period: subjectsTable.period,
        createdAt: subjectsTable.createdAt,
      },
    })
    .from(studySessionsTable)
    .leftJoin(subjectsTable, eq(studySessionsTable.subjectId, subjectsTable.id))
    .where(query.subjectId ? eq(studySessionsTable.subjectId, query.subjectId) : undefined)
    .orderBy(studySessionsTable.createdAt);

  res.json(rows);
});

router.post("/study-sessions", async (req, res) => {
  const body = CreateStudySessionBody.parse(req.body);
  const [session] = await db.insert(studySessionsTable).values(body).returning();
  const [subject] = await db.select().from(subjectsTable).where(eq(subjectsTable.id, session.subjectId));
  res.status(201).json({ ...session, subject });
});

export default router;
