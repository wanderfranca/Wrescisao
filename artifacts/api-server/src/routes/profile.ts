import { Router, type Request, type Response } from "express";
import { clerkClient, getAuth } from "@clerk/express";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { apiKeys, apiSettings, apiUsage, db, employments, simulations, userProfiles } from "@workspace/db";
import { createApiKey } from "./api-access";

const router = Router();

function authUserId(req: Request) {
  const auth = getAuth(req);
  return (auth as any)?.userId ?? (auth as any)?.sessionClaims?.userId ?? null;
}

function requireAuth(req: Request, res: Response, next: () => void): void {
  const userId = authUserId(req);
  if (!userId) {
    res.status(401).json({ error: "Não autenticado." });
    return;
  }
  (req as Request & { userId: string }).userId = userId;
  next();
}

function requireMaster(req: Request, res: Response, next: () => void): void {
  const claims = getAuth(req).sessionClaims as Record<string, unknown> | undefined;
  const metadata = claims?.metadata as Record<string, unknown> | undefined;
  if (metadata?.role !== "master" && process.env.MASTER_CLERK_USER_ID !== authUserId(req)) {
    res.status(403).json({ error: "Acesso restrito ao usuário master." });
    return;
  }
  next();
}

function validCpf(value: unknown) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  let check = (sum * 10) % 11;
  if (check === 10) check = 0;
  if (check !== Number(digits[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += Number(digits[i]) * (11 - i);
  check = (sum * 10) % 11;
  if (check === 10) check = 0;
  return check === Number(digits[10]);
}

function validPhone(value: unknown) {
  return String(value ?? "").replace(/\D/g, "").length >= 10;
}

router.get("/profile", requireAuth, async (req, res) => {
  const profile = (await db.select().from(userProfiles).where(and(eq(userProfiles.clerkUserId, (req as any).userId), isNull(userProfiles.deletedAt))).limit(1))[0];
  if (!profile) return res.status(404).json({ profile: null });
  const jobs = await db.select().from(employments).where(eq(employments.profileId, profile.id)).orderBy(desc(employments.updatedAt));
  const history = await db.select().from(simulations).where(eq(simulations.profileId, profile.id)).orderBy(desc(simulations.createdAt)).limit(30);
  return res.json({ profile, employments: jobs, simulations: history, updatedAt: profile.updatedAt });
});

router.put("/profile", requireAuth, async (req, res) => {
  const { name, email, phone, cpf } = req.body ?? {};
  if (!name || !email || !validPhone(phone) || !validCpf(cpf)) {
    return res.status(400).json({ error: "Informe nome, e-mail, telefone e CPF válidos." });
  }
  const clerkUserId = (req as any).userId as string;
  const existing = (await db.select().from(userProfiles).where(eq(userProfiles.clerkUserId, clerkUserId)).limit(1))[0];
  const values = { name: String(name).trim(), email: String(email).trim().toLowerCase(), phone: String(phone), cpf: String(cpf).replace(/\D/g, ""), updatedAt: new Date(), deletedAt: null };
  const profile = existing
    ? (await db.update(userProfiles).set(values).where(eq(userProfiles.clerkUserId, clerkUserId)).returning())[0]
    : (await db.insert(userProfiles).values({ clerkUserId, ...values }).returning())[0];
  return res.json({ profile });
});

router.post("/employments", requireAuth, async (req, res) => {
  const profile = (await db.select().from(userProfiles).where(eq(userProfiles.clerkUserId, (req as any).userId)).limit(1))[0];
  if (!profile || profile.isBlocked || profile.deletedAt) return res.status(403).json({ error: "Perfil indisponível." });
  const { companyName, admission, currentFgtsBalance = 0, hasFgtsLoan = false, fgtsBlockedAmount = 0 } = req.body ?? {};
  if (!companyName || !admission) return res.status(400).json({ error: "Empresa e data de entrada são obrigatórias." });
  const employment = (await db.insert(employments).values({ profileId: profile.id, companyName, admission, currentFgtsBalance: String(currentFgtsBalance), hasFgtsLoan: Boolean(hasFgtsLoan), fgtsBlockedAmount: String(fgtsBlockedAmount) }).returning())[0];
  return res.status(201).json({ employment });
});

router.put("/employments/:id", requireAuth, async (req, res) => {
  const profile = (await db.select().from(userProfiles).where(eq(userProfiles.clerkUserId, (req as any).userId)).limit(1))[0];
  if (!profile) return res.status(404).json({ error: "Perfil não encontrado." });
  const { companyName, admission, currentFgtsBalance = 0, hasFgtsLoan = false, fgtsBlockedAmount = 0 } = req.body ?? {};
  const employment = (await db.update(employments).set({ companyName, admission, currentFgtsBalance: String(currentFgtsBalance), hasFgtsLoan: Boolean(hasFgtsLoan), fgtsBlockedAmount: String(fgtsBlockedAmount), updatedAt: new Date() }).where(and(eq(employments.id, String(req.params.id)), eq(employments.profileId, profile.id))).returning())[0];
  if (!employment) return res.status(404).json({ error: "Emprego não encontrado." });
  return res.json({ employment });
});

router.post("/simulations", requireAuth, async (req, res) => {
  const profile = (await db.select().from(userProfiles).where(eq(userProfiles.clerkUserId, (req as any).userId)).limit(1))[0];
  if (!profile || profile.isBlocked || profile.deletedAt) return res.status(403).json({ error: "Perfil indisponível." });
  const employmentId = req.body?.employmentId ? String(req.body.employmentId) : null;
  if (employmentId) {
    const employment = (await db.select({ id: employments.id }).from(employments).where(and(eq(employments.id, employmentId), eq(employments.profileId, profile.id))).limit(1))[0];
    if (!employment) return res.status(404).json({ error: "Emprego não encontrado neste perfil." });
  }
  const simulation = (await db.insert(simulations).values({ profileId: profile.id, employmentId, data: req.body?.data ?? {}, result: req.body?.result ?? {} }).returning())[0];
  return res.status(201).json({ simulation });
});

router.get("/master/users", requireAuth, requireMaster, async (_req, res) => {
  const users = await db.select().from(userProfiles).orderBy(desc(userProfiles.updatedAt));
  const jobs = await db.select().from(employments);
  const history = await db.select().from(simulations).orderBy(desc(simulations.createdAt));
  return res.json({ users, employments: jobs, simulations: history });
});

router.get("/master/api-settings", requireAuth, requireMaster, async (_req, res) => {
  const settings = (await db.select().from(apiSettings).where(eq(apiSettings.id, 1)).limit(1))[0] ?? { id: 1, dailyLimit: 30, timezone: "America/Sao_Paulo" };
  const keys = await db.select({
    id: apiKeys.id,
    profileId: apiKeys.profileId,
    name: apiKeys.name,
    keyPrefix: apiKeys.keyPrefix,
    dailyLimit: apiKeys.dailyLimit,
    revokedAt: apiKeys.revokedAt,
    createdAt: apiKeys.createdAt,
    lastUsedAt: apiKeys.lastUsedAt,
  }).from(apiKeys).orderBy(sql`${apiKeys.createdAt} DESC`);
  return res.json({ settings, keys });
});

router.patch("/master/api-settings", requireAuth, requireMaster, async (req, res) => {
  const dailyLimit = Number(req.body?.dailyLimit);
  const timezone = String(req.body?.timezone ?? "America/Sao_Paulo");
  if (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 100000) return res.status(400).json({ error: "O limite diário deve ser um inteiro entre 1 e 100.000." });
  try { new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(); } catch { return res.status(400).json({ error: "Fuso horário inválido." }); }
  const settings = (await db.insert(apiSettings).values({ id: 1, dailyLimit, timezone, updatedAt: new Date() }).onConflictDoUpdate({ target: apiSettings.id, set: { dailyLimit, timezone, updatedAt: new Date() } }).returning())[0];
  return res.json({ settings });
});

router.post("/master/api-keys", requireAuth, requireMaster, async (req, res) => {
  const profileId = String(req.body?.profileId ?? "");
  const name = String(req.body?.name ?? "Integração IA").trim().slice(0, 80) || "Integração IA";
  const dailyLimit = req.body?.dailyLimit == null || req.body.dailyLimit === "" ? null : Number(req.body.dailyLimit);
  const profile = (await db.select().from(userProfiles).where(and(eq(userProfiles.id, profileId), isNull(userProfiles.deletedAt))).limit(1))[0];
  if (!profile) return res.status(404).json({ error: "Perfil não encontrado." });
  if (dailyLimit !== null && (!Number.isInteger(dailyLimit) || dailyLimit < 1 || dailyLimit > 100000)) return res.status(400).json({ error: "Limite individual inválido." });
  const generated = createApiKey();
  const key = (await db.insert(apiKeys).values({ profileId, name, dailyLimit, keyPrefix: generated.prefix, keyHash: generated.hash }).returning())[0];
  return res.status(201).json({ key: { id: key.id, profileId: key.profileId, name: key.name, keyPrefix: key.keyPrefix, dailyLimit: key.dailyLimit, createdAt: key.createdAt }, secret: generated.secret, warning: "Guarde esta chave agora. Ela não será exibida novamente." });
});

router.delete("/master/api-keys/:id", requireAuth, requireMaster, async (req, res) => {
  const key = (await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, String(req.params.id)), isNull(apiKeys.revokedAt))).returning())[0];
  if (!key) return res.status(404).json({ error: "Chave não encontrada ou já revogada." });
  return res.json({ message: "Chave revogada." });
});

router.patch("/master/users/:id", requireAuth, requireMaster, async (req, res) => {
  const patch: Record<string, unknown> = {};
  for (const key of ["name", "email", "phone", "cpf", "isBlocked"]) if (key in (req.body ?? {})) patch[key] = req.body[key];
  if ("cpf" in patch && !validCpf(patch.cpf)) return res.status(400).json({ error: "CPF inválido." });
  const existing = (await db.select().from(userProfiles).where(eq(userProfiles.id, String(req.params.id))).limit(1))[0];
  if (!existing) return res.status(404).json({ error: "Usuário não encontrado." });
  if ("email" in patch && (!String(patch.email).includes("@") || String(patch.email).length > 254)) {
    return res.status(400).json({ error: "E-mail inválido." });
  }
  if ("isBlocked" in patch && typeof patch.isBlocked !== "boolean") {
    return res.status(400).json({ error: "O status de bloqueio é inválido." });
  }
  try {
    if (patch.isBlocked === true) await clerkClient.users.banUser(existing.clerkUserId);
    if (patch.isBlocked === false) await clerkClient.users.unbanUser(existing.clerkUserId);
    if ("name" in patch) {
      await clerkClient.users.updateUser(existing.clerkUserId, {
        ...(patch.name ? { firstName: String(patch.name).trim() } : {}),
      });
    }
    if (patch.email) {
      await clerkClient.emailAddresses.createEmailAddress({
        userId: existing.clerkUserId,
        emailAddress: String(patch.email).trim().toLowerCase(),
        verified: true,
        primary: true,
      });
    }
  } catch (error) {
    req.log?.error?.({ error }, "Clerk admin update failed");
    return res.status(502).json({ error: "Não foi possível atualizar a conta no Clerk." });
  }
  const user = (await db.update(userProfiles).set({
    ...patch,
    ...(patch.email ? { email: String(patch.email).trim().toLowerCase() } : {}),
    ...(patch.name ? { name: String(patch.name).trim() } : {}),
    ...(patch.cpf ? { cpf: String(patch.cpf).replace(/\D/g, "") } : {}),
    updatedAt: new Date(),
  }).where(eq(userProfiles.id, String(req.params.id))).returning())[0];
  if (!user) return res.status(404).json({ error: "Usuário não encontrado." });
  return res.json({ user });
});

router.delete("/master/users/:id", requireAuth, requireMaster, async (req, res) => {
  const user = (await db.update(userProfiles).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(userProfiles.id, String(req.params.id))).returning())[0];
  if (!user) return res.status(404).json({ error: "Usuário não encontrado." });
  return res.json({ user });
});

router.post("/master/users/:id/actions", requireAuth, requireMaster, async (req, res) => {
  const profile = (await db.select().from(userProfiles).where(eq(userProfiles.id, String(req.params.id))).limit(1))[0];
  if (!profile || profile.deletedAt) return res.status(404).json({ error: "Usuário não encontrado." });
  const action = req.body?.action;
  try {
    if (action === "change_email") {
      const email = String(req.body?.email ?? "").trim().toLowerCase();
      if (!email.includes("@") || email.length > 254) return res.status(400).json({ error: "E-mail inválido." });
      await clerkClient.emailAddresses.createEmailAddress({ userId: profile.clerkUserId, emailAddress: email, verified: true, primary: true });
      const user = (await db.update(userProfiles).set({ email, updatedAt: new Date() }).where(eq(userProfiles.id, profile.id)).returning())[0];
      return res.json({ message: "E-mail alterado no Clerk.", user });
    }
    if (action === "change_password") {
      const password = String(req.body?.password ?? "");
      if (password.length < 8) return res.status(400).json({ error: "A nova senha deve ter ao menos 8 caracteres." });
      const user = await clerkClient.users.updateUser(profile.clerkUserId, { password, signOutOfOtherSessions: true });
      return res.json({ message: "Senha alterada no Clerk e sessões anteriores encerradas.", user: { id: profile.id, email: user.primaryEmailAddress?.emailAddress ?? profile.email } });
    }
    if (action === "send_reset") {
      const email = profile.email;
      await clerkClient.emails.create({
        to: { address: email },
        from: { address: process.env.CLERK_FROM_EMAIL ?? "noreply@wrescisao.com.br" },
        subject: "Redefina sua senha no W Rescisão",
        text: `Olá, ${profile.name}. Acesse o W Rescisão e use a opção "Esqueci minha senha" para criar uma nova senha com segurança.`,
      });
      return res.json({ message: `Instruções de redefinição enviadas para ${email}.` });
    }
    return res.status(400).json({ error: "Ação administrativa inválida." });
  } catch (error) {
    req.log?.error?.({ error, action }, "Clerk admin action failed");
    return res.status(502).json({ error: "A API administrativa do Clerk não concluiu a operação." });
  }
});
export default router;