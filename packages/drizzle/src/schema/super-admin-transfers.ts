/**
 * Super Admin Transfers Schema
 * Defines the flexauth_super_admin_transfers table
 * Tracks transfers of super admin privileges between subjects
 */

import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  text,
  index,
} from 'drizzle-orm/pg-core';
import { tenants } from './tenants';

/**
 * Super Admin Transfers table
 * Logs when super admin privileges are transferred between subjects
 * Used for auditing and compliance
 */
export const superAdminTransfers = pgTable(
  'flexauth_super_admin_transfers',
  {
    /** Primary key */
    id: uuid('id').defaultRandom().primaryKey(),

    /** Reference to the tenant */
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),

    /** Subject ID losing super admin privileges */
    fromSubjectId: varchar('from_subject_id', { length: 255 }).notNull(),

    /** Subject ID gaining super admin privileges */
    toSubjectId: varchar('to_subject_id', { length: 255 }).notNull(),

    /** Reason for the transfer */
    reason: text('reason'),

    /** Timestamp when the transfer occurred */
    transferredAt: timestamp('transferred_at').defaultNow().notNull(),
  },
  (table) => ({
    /** Index for querying by tenant */
    indexTenant: index('idx_super_admin_transfers_tenant').on(
      table.tenantId
    ),

    /** Index for querying by from subject */
    indexFromSubject: index('idx_super_admin_transfers_from').on(
      table.fromSubjectId
    ),

    /** Index for querying by to subject */
    indexToSubject: index('idx_super_admin_transfers_to').on(
      table.toSubjectId
    ),

    /** Index for querying by transfer time */
    indexTransferredAt: index('idx_super_admin_transfers_time').on(
      table.transferredAt
    ),
  })
);

/**
 * Type inference for SuperAdminTransfer insert
 */
export type SuperAdminTransferInsert = typeof superAdminTransfers.$inferInsert;

/**
 * Type inference for SuperAdminTransfer select
 */
export type SuperAdminTransferSelect = typeof superAdminTransfers.$inferSelect;
