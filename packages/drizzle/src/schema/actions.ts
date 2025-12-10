/**
 * Actions Schema
 * Defines the flexauth_actions table
 * Actions are operations that can be performed on resources (e.g., create, read, update, delete)
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  text,
} from 'drizzle-orm/pg-core';

/**
 * Actions table
 * Developer-defined operations that can be performed on resources
 */
export const actions = pgTable('flexauth_actions', {
  /** Primary key */
  id: uuid('id').defaultRandom().primaryKey(),

  /** Unique action key (e.g., 'create', 'read', 'update', 'delete') */
  key: varchar('key', { length: 100 }).notNull().unique(),

  /** Human-readable display name */
  displayName: varchar('display_name', { length: 255 }).notNull(),

  /** Optional description */
  description: text('description'),

  /** Category for grouping ('crud', 'workflow', 'custom') */
  category: varchar('category', { length: 50 }),

  /** Whether the action is currently active */
  isActive: boolean('is_active').default(true).notNull(),

  /** Timestamp when the action was created */
  createdAt: timestamp('created_at').defaultNow().notNull(),

  /** Timestamp when the action was last updated */
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Type inference for Action insert
 */
export type ActionInsert = typeof actions.$inferInsert;

/**
 * Type inference for Action select
 */
export type ActionSelect = typeof actions.$inferSelect;
