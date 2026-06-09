import { Router, type IRouter } from "express";
import healthRouter from "./health";
import categoriesRouter from "./categories";
import itemsRouter from "./items";
import platformsRouter from "./platforms";
import statsRouter from "./stats";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(categoriesRouter);
router.use(itemsRouter);
router.use(platformsRouter);
router.use(statsRouter);
router.use(settingsRouter);

export default router;
