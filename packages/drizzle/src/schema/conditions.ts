/**
 * Conditions Schema
 * Defines the flexauth_conditions table
 * Conditions are contextual rules that must be met for permission to be granted
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  text,
  jsonb,
} from 'drizzle-orm/pg-core';

/**
 * Conditions table
 * Developer-defined contextual rules for permissions
 */
export const conditions = pgTable('flexauth_conditions', {
  /** Primary key */
  id: uuid('id').defaultRandom().primaryKey(),

  /** Unique condition key (e.g., 'approval_required', 'own_records') */
  key: varchar('key', { length: 100 }).notNull().unique(),

  /** Human-readable display name */
  displayName: varchar('display_name', { length: 255 }).notNull(),

  /** Optional description */
  description: text('description'),

  /** Handler function name (for runtime evaluation) */
  handler: varchar('handler', { length: 100 }).notNull(),

  /** JSON schema for parameters the condition accepts */
  paramsSchema: jsonb('params_schema').$type<Record<string, unknown>>(),

  /** Whether the condition is currently active */
  isActive: boolean('is_active').default(true).notNull(),

  /** Timestamp when the condition was created */
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

/**
 * Type inference for Condition insert
 */
export type ConditionInsert = typeof conditions.$inferInsert;

/**
 * Type inference for Condition select
 */
export type ConditionSelect = typeof conditions.$inferSelect;
