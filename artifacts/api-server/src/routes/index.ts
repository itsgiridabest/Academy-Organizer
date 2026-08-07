import { Router, type IRouter } from "express";
import healthRouter from "./health";
import subjectsRouter from "./subjects";
import assignmentsRouter from "./assignments";
import notesRouter from "./notes";
import flashcardsRouter from "./flashcards";
import aiRouter from "./ai";
import studySessionsRouter from "./studySessions";
import dashboardRouter from "./dashboard";
import canvasRouter from "./canvas";

const router: IRouter = Router();

router.use(healthRouter);
router.use(subjectsRouter);
router.use(assignmentsRouter);
router.use(notesRouter);
router.use(flashcardsRouter);
router.use(aiRouter);
router.use(studySessionsRouter);
router.use(dashboardRouter);
router.use(canvasRouter);

export default router;
