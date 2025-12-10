/**
 * Audit Logs Schema
 * Defines the flexauth_audit_logs table
 * Tracks all permission checks and admin actions for compliance and debugging
 */

import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  text,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';
import { tenants } from './tenants';

/**
 * Audit Logs table
 * Records permission checks and admin actions
 */
export const auditLogs = pgTable(
  'flexauth_audit_logs',
  {
    /** Primary key */
    id: uuid('id').defaultRandom().primaryKey(),

    /** Reference to the tenant (optional for system-level actions) */
    tenantId: uuid('tenant_id').references(() => tenants.id),

    /** Subject type (e.g., 'user', 'service', 'api_key') */
    subjectType: varchar('subject_type', { length: 50 }).notNull(),

    /** Subject ID */
    subjectId: varchar('subject_id', { length: 255 }).notNull(),

    /** Action that was checked/performed */
    action: varchar('action', { length: 100 }).notNull(),

    /** Resource that was accessed */
    resource: varchar('resource', { length: 100 }).notNull(),

    /** Resource instance ID (if applicable) */
    resourceId: varchar('resource_id', { length: 255 }),

    /** The decision made ('allow' or 'deny') */
    decision: varchar('decision', { length: 20 }).notNull(),

    /** Reason for the decision */
    reason: text('reason'),

    /** Additional context data */
    context: jsonb('context').$type<Record<string, unknown>>(),

    /** IP address of the requester */
    ipAddress: varchar('ip_address', { length: 45 }),

    /** User agent of the requester */
    userAgent: text('user_agent'),

    /** Timestamp when the log was created */
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => ({
    /** Index for querying by tenant and creation time */
    indexTenantCreated: index('idx_audit_tenant_created').on(
      table.tenantId,
      table.createdAt
    ),

    /** Index for querying by subject and creation time */
    indexSubjectCreated: index('idx_audit_subject_created').on(
      table.subjectType,
      table.subjectId,
      table.createdAt
    ),

    /** Index for querying by resource */
    indexResource: index('idx_audit_resource').on(
      table.resource,
      table.createdAt
    ),

    /** Index for querying by action */
    indexAction: index('idx_audit_action').on(
      table.action,
      table.createdAt
    ),

    /** Index for querying by decision */
    indexDecision: index('idx_audit_decision').on(
      table.decision,
      table.createdAt
    ),
  })
);

/**
 * Type inference for AuditLog insert
 */
export type AuditLogInsert = typeof auditLogs.$inferInsert;

/**
 * Type inference for AuditLog select
 */
export type AuditLogSelect = typeof auditLogs.$inferSelect;
