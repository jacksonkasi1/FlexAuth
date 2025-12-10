/**
 * Audit log types for tracking permission checks and admin actions
 * Used for compliance, debugging, and security monitoring
 */

/**
 * Decision type for audit logs
 */
export type AuditDecision = 'allow' | 'deny';

/**
 * Audit log action type
 */
export type AuditAction =
  | 'permission_check'
  | 'role_created'
  | 'role_updated'
  | 'role_deleted'
  | 'permission_granted'
  | 'permission_revoked'
  | 'role_assigned'
  | 'role_unassigned'
  | 'super_admin_transfer';

/**
 * Audit log entry stored in database
 */
export interface AuditLog {
  id: string;
  tenantId: string | null;
  subjectType: string;
  subjectId: string;
  action: string;
  resource: string;
  resourceId: string | null;
  decision: AuditDecision;
  reason: string | null;
  context: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

/**
 * Input for creating an audit log entry
 */
export interface AuditLogInput {
  /** Tenant ID (if applicable) */
  tenantId?: string;

  /** Subject type (e.g., 'user', 'service') */
  subjectType: string;

  /** Subject ID */
  subjectId: string;

  /** Action that was checked/performed */
  action: string;

  /** Resource that was accessed */
  resource: string;

  /** Resource instance ID (if applicable) */
  resourceId?: string;

  /** The decision made */
  decision: AuditDecision;

  /** Reason for the decision */
  reason?: string;

  /** Additional context data */
  context?: Record<string, unknown>;

  /** IP address of the requester */
  ipAddress?: string;

  /** User agent of the requester */
  userAgent?: string;
}

/**
 * Options for querying audit logs
 */
export interface AuditLogQueryOptions {
  /** Filter by tenant ID */
  tenantId?: string;

  /** Filter by subject ID */
  subjectId?: string;

  /** Filter by subject type */
  subjectType?: string;

  /** Filter by action */
  action?: string;

  /** Filter by resource */
  resource?: string;

  /** Filter by decision */
  decision?: AuditDecision;

  /** Filter by date range - start */
  fromDate?: Date;

  /** Filter by date range - end */
  toDate?: Date;

  /** Number of records to return */
  limit?: number;

  /** Number of records to skip */
  offset?: number;

  /** Sort order */
  order?: 'asc' | 'desc';
}

/**
 * Super admin transfer log entry
 */
export interface SuperAdminTransfer {
  id: string;
  tenantId: string;
  fromSubjectId: string;
  toSubjectId: string;
  reason: string | null;
  transferredAt: Date;
}

/**
 * Input for creating a super admin transfer log
 */
export interface SuperAdminTransferInput {
  /** Tenant ID */
  tenantId: string;

  /** Subject ID losing super admin */
  fromSubjectId: string;

  /** Subject ID gaining super admin */
  toSubjectId: string;

  /** Reason for the transfer */
  reason?: string;
}

/**
 * Create an audit log input with required fields
 */
export function createAuditLogInput(
  subjectType: string,
  subjectId: string,
  action: string,
  resource: string,
  decision: AuditDecision,
  options?: Partial<Omit<AuditLogInput, 'subjectType' | 'subjectId' | 'action' | 'resource' | 'decision'>>
): AuditLogInput {
  return {
    subjectType,
    subjectId,
    action,
    resource,
    decision,
    tenantId: options?.tenantId,
    resourceId: options?.resourceId,
    reason: options?.reason,
    context: options?.context,
    ipAddress: options?.ipAddress,
    userAgent: options?.userAgent,
  };
}

/**
 * Create default query options
 */
export function createAuditQueryOptions(
  options?: Partial<AuditLogQueryOptions>
): AuditLogQueryOptions {
  return {
    limit: options?.limit ?? 50,
    offset: options?.offset ?? 0,
    order: options?.order ?? 'desc',
    ...options,
  };
}

/**
 * Check if audit log matches query filters
 */
export function matchesAuditQuery(
  log: AuditLog,
  query: AuditLogQueryOptions
): boolean {
  if (query.tenantId && log.tenantId !== query.tenantId) return false;
  if (query.subjectId && log.subjectId !== query.subjectId) return false;
  if (query.subjectType && log.subjectType !== query.subjectType) return false;
  if (query.action && log.action !== query.action) return false;
  if (query.resource && log.resource !== query.resource) return false;
  if (query.decision && log.decision !== query.decision) return false;
  if (query.fromDate && log.createdAt < query.fromDate) return false;
  if (query.toDate && log.createdAt > query.toDate) return false;
  return true;
}
