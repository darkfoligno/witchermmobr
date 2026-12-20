import express from "express";
import {
  rootDir,
  runHeavyTask,
  execFileAsync,
  createAdminAuthMiddleware,
  createAdminValidationAndAuditMiddleware,
  ensureSwitchesAndVariables,
  ensureNpcTable
} from "./admin/helpers.js";
import { registerMapsRoutes } from "./admin/mapsRouter.js";
import { registerEntitiesRoutes } from "./admin/entitiesRouter.js";
import { registerCatalogRoutes } from "./admin/catalogRouter.js";
import { registerMediaRoutes } from "./admin/mediaRouter.js";
import { registerSystemRoutes } from "./admin/systemRouter.js";
import { registerUsersRoutes } from "./admin/usersRouter.js";
import { registerGmRoutes } from "./admin/gmRouter.js";
import { registerAiAssistantRoutes } from "./admin/aiRouter.js";
import { registerVfxRoutes } from "./admin/vfxRouter.js";

export function createAdminRouter(gameEngine) {
  const router = express.Router();
  const ADMIN_KEY = process.env.ADMIN_KEY;
  if (!ADMIN_KEY || String(ADMIN_KEY).trim().length < 8) {
    console.error("[Admin] ERRO FATAL: process.env.ADMIN_KEY não definida ou menor que 8 caracteres. Abortando boot.");
    process.exit(1);
  }
  const checkAdminAuth = createAdminAuthMiddleware(ADMIN_KEY);

  // BLINDAGEM UNIVERSAL: Trava 100% das rotas sob /api/admin/* por padrão
  router.use(checkAdminAuth);
  router.use(createAdminValidationAndAuditMiddleware());

  ensureSwitchesAndVariables();
  ensureNpcTable();

  const ctx = { gameEngine, checkAdminAuth, runHeavyTask, execFileAsync, rootDir };
  registerMediaRoutes(router, ctx);
  registerUsersRoutes(router, ctx);
  registerSystemRoutes(router, ctx);
  registerEntitiesRoutes(router, ctx);
  registerMapsRoutes(router, ctx);
  registerCatalogRoutes(router, ctx);
  registerGmRoutes(router, ctx);
  registerAiAssistantRoutes(router, ctx);
  registerVfxRoutes(router, ctx);

  return router;
}
