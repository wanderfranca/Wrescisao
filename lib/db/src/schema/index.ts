import { boolean, date, foreignKey, integer, jsonb, numeric, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const userProfiles = pgTable("user_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  clerkUserId: text("clerk_user_id").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  cpf: text("cpf").notNull(),
  isBlocked: boolean("is_blocked").notNull().default(false),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const employments = pgTable("employments", {
  id: uuid("id").defaultRandom().primaryKey(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id),
  companyName: text("company_name").notNull(),
  admission: text("admission").notNull(),
  currentFgtsBalance: numeric("current_fgts_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  hasFgtsLoan: boolean("has_fgts_loan").notNull().default(false),
  fgtsBlockedAmount: numeric("fgts_blocked_amount", { precision: 12, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  profileEmploymentKey: unique("employments_id_profile_id_unique").on(table.id, table.profileId),
}));

export const simulations = pgTable("simulations", {
  id: uuid("id").defaultRandom().primaryKey(),
  profileId: uuid("profile_id").references(() => userProfiles.id),
  employmentId: uuid("employment_id").references(() => employments.id),
  data: jsonb("data").notNull(),
  result: jsonb("result").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  employmentBelongsToProfile: foreignKey({
    columns: [table.employmentId, table.profileId],
    foreignColumns: [employments.id, employments.profileId],
  }),
}));

export const apiSettings = pgTable("api_settings", {
  id: integer("id").primaryKey().default(1),
  dailyLimit: integer("daily_limit").notNull().default(30),
  timezone: text("timezone").notNull().default("America/Sao_Paulo"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  profileId: uuid("profile_id").notNull().references(() => userProfiles.id),
  name: text("name").notNull().default("Integração IA"),
  keyPrefix: text("key_prefix").notNull(),
  keyHash: text("key_hash").notNull().unique(),
  dailyLimit: integer("daily_limit"),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
});

export const apiUsage = pgTable("api_usage", {
  id: uuid("id").defaultRandom().primaryKey(),
  apiKeyId: uuid("api_key_id").notNull().references(() => apiKeys.id),
  usageDate: date("usage_date").notNull(),
  count: integer("count").notNull().default(0),
}, (table) => ({
  apiUsageKey: unique().on(table.apiKeyId, table.usageDate),
}));