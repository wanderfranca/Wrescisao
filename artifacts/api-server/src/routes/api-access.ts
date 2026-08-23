import { createHash, randomBytes } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { and, eq, isNull, sql } from "drizzle-orm";
import { apiKeys, apiSettings, apiUsage, db, employments, simulations, userProfiles } from "@workspace/db";

const router = Router();
const DEFAULT_LIMIT = 30;

function hashKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

function todayIn(timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function bearer(req: Request) {
  const value = req.header("authorization") ?? "";
  return value.startsWith("Bearer ") ? value.slice(7).trim() : "";
}

async function authenticate(req: Request, res: Response) {
  const plainKey = bearer(req);
  if (!plainKey || !plainKey.startsWith("wr_live_")) {
    res.status(401).json({ error: "API key ausente ou inválida.", code: "invalid_api_key" });
    return null;
  }
  const found = (await db.select({ key: apiKeys, profile: userProfiles })
    .from(apiKeys)
    .innerJoin(userProfiles, eq(apiKeys.profileId, userProfiles.id))
    .where(and(eq(apiKeys.keyHash, hashKey(plainKey)), isNull(apiKeys.revokedAt), isNull(userProfiles.deletedAt)))
    .limit(1))[0];
  if (!found || found.profile.isBlocked) {
    res.status(401).json({ error: "API key revogada ou sem acesso.", code: "invalid_api_key" });
    return null;
  }

  const settings = (await db.select().from(apiSettings).where(eq(apiSettings.id, 1)).limit(1))[0];
  const limit = found.key.dailyLimit ?? settings?.dailyLimit ?? DEFAULT_LIMIT;
  const timeZone = settings?.timezone ?? "America/Sao_Paulo";
  const usageDate = todayIn(timeZone);
  const used = (await db.select().from(apiUsage).where(and(eq(apiUsage.apiKeyId, found.key.id), eq(apiUsage.usageDate, usageDate))).limit(1))[0];
  if ((used?.count ?? 0) >= limit) {
    res.setHeader("Retry-After", "86400");
    res.status(429).json({ error: "Limite diário de consultas atingido.", code: "daily_limit_exceeded", limit, used: used?.count ?? 0, usageDate });
    return null;
  }
  await db.insert(apiUsage).values({ apiKeyId: found.key.id, usageDate, count: 1 }).onConflictDoUpdate({
    target: [apiUsage.apiKeyId, apiUsage.usageDate],
    set: { count: sql`${apiUsage.count} + 1` },
  });
  await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, found.key.id));
  return { profile: found.profile, key: found.key, limit, used: (used?.count ?? 0) + 1, usageDate };
}

router.get("/v1/me/rescisao", async (req, res) => {
  const access = await authenticate(req, res);
  if (!access) return;
  const jobs = await db.select().from(employments).where(eq(employments.profileId, access.profile.id));
  const history = await db.select().from(simulations).where(eq(simulations.profileId, access.profile.id)).orderBy(sql`${simulations.createdAt} DESC`).limit(30);
  const employmentId = typeof req.query.employmentId === "string" ? req.query.employmentId : null;
  const selectedEmployment = employmentId ? jobs.find((job) => job.id === employmentId) : jobs[0] ?? null;
  const selectedHistory = employmentId ? history.filter((item) => item.employmentId === employmentId) : history;
  return res.json({
    apiVersion: "v1",
    generatedAt: new Date().toISOString(),
    usage: { dailyLimit: access.limit, usedToday: access.used, remainingToday: Math.max(0, access.limit - access.used), usageDate: access.usageDate },
    user: { name: access.profile.name, email: access.profile.email, lastUpdatedAt: access.profile.updatedAt },
    employment: selectedEmployment,
    employments: jobs,
    latestSimulation: selectedHistory[0] ?? null,
    simulations: selectedHistory,
    disclaimer: "Estimativa educativa. Não substitui cálculo oficial, orientação jurídica ou conferência de documentos.",
  });
});

router.get("/v1/me/usage", async (req, res) => {
  const access = await authenticate(req, res);
  if (!access) return;
  return res.json({ dailyLimit: access.limit, usedToday: access.used, remainingToday: Math.max(0, access.limit - access.used), usageDate: access.usageDate });
});

export function createApiKey() {
  const secret = `wr_live_${randomBytes(32).toString("base64url")}`;
  return { secret, prefix: secret.slice(0, 17), hash: hashKey(secret) };
}

export default router;