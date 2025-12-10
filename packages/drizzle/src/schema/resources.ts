/**
 * Resources Schema
 * Defines the flexauth_resources table
 * Resources are entities that can be protected (e.g., document, case, user)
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
 * Resources table
 * Developer-defined entities that can be protected
 */
export const resources = pgTable('flexauth_resources', {
  /** Primary key */
  id: uuid('id').defaultRandom().primaryKey(),

  /** Unique resource key (e.g., 'case', 'document') */
  key: varchar('key', { length: 100 }).notNull().unique(),

  /** Human-readable display name */
  displayName: varchar('display_name', { length: 255 }).notNull(),

  /** Optional description */
  description: text('description'),

  /** Icon identifier for UI (e.g., 'file', 'folder', 'user') */
  icon: varchar('icon', { length: 50 }),

  /** Category for grouping (e.g., 'Medical', 'Admin') */
  category: varchar('category', { length: 100 }),

  /** Whether the resource is currently active */
  isActive: boolean('is_active').default(true).notNull(),

  /** Timestamp when the resource was created */
  createdAt: timestamp('created_at').defaultNow().notNull(),

  /** Timestamp when the resource was last updated */
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Type inference for Resource insert
 */
export type ResourceInsert = typeof resources.$inferInsert;

/**
 * Type inference for Resource select
 */
export type ResourceSelect = typeof resources.$inferSelect;
