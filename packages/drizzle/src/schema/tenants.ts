/**
 * Tenants Schema
 * Defines the flexauth_tenants table
 * Tenants are organizations/hospitals/companies in a multi-tenant system
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';

/**
 * Tenant settings type
 */
export interface TenantSettingsType {
  /** Whether sharing requires approval */
  requireApprovalForShare?: boolean;

  /** Whether downloads require approval */
  requireApprovalForDownload?: boolean;

  /** Hours before sending approval reminder */
  approvalReminderHours?: number;

  /** Any additional tenant-specific settings */
  [key: string]: unknown;
}

/**
 * Tenants table
 * Organizations/hospitals/companies in a multi-tenant system
 */
export const tenants = pgTable('flexauth_tenants', {
  /** Primary key */
  id: uuid('id').defaultRandom().primaryKey(),

  /** Unique tenant key (e.g., 'hospital_123') */
  key: varchar('key', { length: 100 }).notNull().unique(),

  /** Human-readable name */
  name: varchar('name', { length: 255 }).notNull(),

  /** Tenant-specific settings */
  settings: jsonb('settings')
    .$type<TenantSettingsType>()
    .default({})
    .notNull(),

  /** Whether the tenant is currently active */
  isActive: boolean('is_active').default(true).notNull(),

  /** Timestamp when the tenant was created */
  createdAt: timestamp('created_at').defaultNow().notNull(),

  /** Timestamp when the tenant was last updated */
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

/**
 * Type inference for Tenant insert
 */
export type TenantInsert = typeof tenants.$inferInsert;

/**
 * Type inference for Tenant select
 */
export type TenantSelect = typeof tenants.$inferSelect;
