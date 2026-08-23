import { Router, type IRouter } from "express";
import healthRouter from "./health";
import profileRouter from "./profile";
import apiAccessRouter from "./api-access";

const router: IRouter = Router();

router.use(healthRouter);
router.use(profileRouter);
router.use(apiAccessRouter);

export default router;
