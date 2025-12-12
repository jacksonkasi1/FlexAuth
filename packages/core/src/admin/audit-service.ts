/**
 * FlexAuth Audit Service
 * Handles audit logging operations
 */

import type { DatabaseAdapter, Logger, EqFunction } from "@/types/config";
import { resolveTable } from "@/types/config";
import type { AuditLogQueryOptions } from "./types";

/**
 * Audit service configuration
 */
export interface AuditServiceConfig {
  /** Database adapter */
  db: DatabaseAdapter;

  /** Logger instance */
  logger: Logger;
}

/**
 * Audit log entry
 */
export interface AuditLogEntry {
  /** Log ID */
  id: string;

  /** Tenant ID */
  tenantId: string;

  /** Subject ID that performed the action */
  subjectId: string;

  /** Subject type */
  subjectType: string;

  /** Resource being accessed */
  resource: string;

  /** Action being performed */
  action: string;

  /** Resource instance ID (if applicable) */
  resourceId: string | null;

  /** Decision (allowed or denied) */
  decision: "allowed" | "denied";

  /** How the permission was resolved */
  resolvedBy: string;

  /** Reason for the decision */
  reason: string | null;

  /** Additional context */
  context: Record<string, unknown> | null;

  /** IP address of the request */
  ipAddress: string | null;

  /** User agent of the request */
  userAgent: string | null;

  /** Request duration in milliseconds */
  durationMs: number | null;

  /** Created timestamp */
  createdAt: Date;
}

/**
 * Audit log statistics
 */
export interface AuditLogStats {
  /** Total number of logs */
  total: number;

  /** Number of allowed decisions */
  allowed: number;

  /** Number of denied decisions */
  denied: number;

  /** Most accessed resources */
  topResources: Array<{
    resource: string;
    count: number;
  }>;

  /** Most active subjects */
  topSubjects: Array<{
    subjectId: string;
    subjectType: string;
    count: number;
  }>;

  /** Average request duration */
  avgDurationMs: number | null;
}

/**
 * Audit log input for creating a new entry
 */
export interface CreateAuditLogInput {
  /** Tenant ID */
  tenantId: string;

  /** Subject ID that performed the action */
  subjectId: string;

  /** Subject type */
  subjectType: string;

  /** Resource being accessed */
  resource: string;

  /** Action being performed */
  action: string;

  /** Resource instance ID (if applicable) */
  resourceId?: string;

  /** Decision (allowed or denied) */
  decision: "allowed" | "denied";

  /** How the permission was resolved */
  resolvedBy: string;

  /** Reason for the decision */
  reason?: string;

  /** Additional context */
  context?: Record<string, unknown>;

  /** IP address of the request */
  ipAddress?: string;

  /** User agent of the request */
  userAgent?: string;

  /** Request duration in milliseconds */
  durationMs?: number;
}

/**
 * Audit service for admin operations
 * Handles audit log querying and management
 */
export class AuditService {
  private db: DatabaseAdapter;
  private logger: Logger;
  private eq: EqFunction;

  constructor(config: AuditServiceConfig) {
    this.db = config.db;
    this.logger = config.logger;
    this.eq =
      config.db.eq ||
      (() => {
        throw new Error("eq function not provided in database adapter");
      });
  }

  /**
   * Create a new audit log entry
   */
  async createLog(input: CreateAuditLogInput): Promise<{ id: string }> {
    try {
      const auditLogsTable = resolveTable(this.db, "flexauth_audit_logs");
      const results = await this.db
        .insert(auditLogsTable)
        .values({
          tenantId: input.tenantId,
          subjectId: input.subjectId,
          subjectType: input.subjectType,
          resource: input.resource,
          action: input.action,
          resourceId: input.resourceId || null,
          decision: input.decision,
          resolvedBy: input.resolvedBy,
          reason: input.reason || null,
          context: input.context || null,
          ipAddress: input.ipAddress || null,
          userAgent: input.userAgent || null,
          durationMs: input.durationMs || null,
          createdAt: new Date(),
        })
        .returning();

      const inserted = results[0] as { id: string } | undefined;
      if (!inserted) {
        throw new Error("Failed to create audit log");
      }
      const id = inserted.id;

      this.logger.debug(`Audit log created: ${id}`);
      return { id };
    } catch (error) {
      this.logger.error("Failed to create audit log", error);
      throw error;
    }
  }

  /**
   * Get audit logs with filtering and pagination
   */
  async getLogs(
    tenantId: string,
    options?: AuditLogQueryOptions,
  ): Promise<{ logs: AuditLogEntry[]; total: number }> {
    try {
      const logs = await this.db.query.auditLogs.findMany({
        where: (
          log: {
            tenantId: string;
            subjectId: string;
            subjectType: string;
            resource: string;
            action: string;
            decision: string;
            createdAt: Date;
          },
          {
            and,
            eq,
            gte,
            lte,
          }: {
            and: (...args: unknown[]) => boolean;
            eq: (a: unknown, b: unknown) => boolean;
            gte: (a: Date, b: Date) => boolean;
            lte: (a: Date, b: Date) => boolean;
          },
        ) => {
          const conditions: unknown[] = [eq(log.tenantId, tenantId)];

          if (options?.subjectId) {
            conditions.push(eq(log.subjectId, options.subjectId));
          }
          if (options?.subjectType) {
            conditions.push(eq(log.subjectType, options.subjectType));
          }
          if (options?.resource) {
            conditions.push(eq(log.resource, options.resource));
          }
          if (options?.action) {
            conditions.push(eq(log.action, options.action));
          }
          if (options?.decision) {
            conditions.push(eq(log.decision, options.decision));
          }
          if (options?.startDate) {
            conditions.push(gte(log.createdAt, options.startDate));
          }
          if (options?.endDate) {
            conditions.push(lte(log.createdAt, options.endDate));
          }

          return and(...conditions);
        },
        limit: options?.limit ?? 50,
        offset: options?.offset ?? 0,
        orderBy: (
          log: {
            createdAt: unknown;
            subjectId: unknown;
            resource: unknown;
            action: unknown;
          },
          {
            asc,
            desc,
          }: { asc: (a: unknown) => unknown; desc: (a: unknown) => unknown },
        ) => {
          const field = options?.orderBy || "createdAt";
          const direction = options?.orderDirection === "asc" ? asc : desc;
          return direction(log[field as keyof typeof log]);
        },
      });

      // Get total count (simplified - in production use COUNT query)
      const allLogs = await this.db.query.auditLogs.findMany({
        where: (
          log: { tenantId: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(log.tenantId, tenantId),
      });

      return {
        logs: logs.map((log: unknown) => this.mapToAuditLogEntry(log)),
        total: allLogs.length,
      };
    } catch (error) {
      this.logger.error("Failed to get audit logs", error);
      throw error;
    }
  }

  /**
   * Get a single audit log by ID
   */
  async getLogById(logId: string): Promise<AuditLogEntry | null> {
    try {
      const log = await this.db.query.auditLogs.findFirst({
        where: (
          l: { id: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(l.id, logId),
      });

      if (!log) {
        return null;
      }

      return this.mapToAuditLogEntry(log);
    } catch (error) {
      this.logger.error(`Failed to get audit log: ${logId}`, error);
      throw error;
    }
  }

  /**
   * Get audit logs for a specific subject
   */
  async getSubjectLogs(
    subjectId: string,
    subjectType: string,
    tenantId: string,
    options?: Pick<
      AuditLogQueryOptions,
      "limit" | "offset" | "startDate" | "endDate"
    >,
  ): Promise<AuditLogEntry[]> {
    try {
      const logs = await this.db.query.auditLogs.findMany({
        where: (
          log: {
            tenantId: string;
            subjectId: string;
            subjectType: string;
            createdAt: Date;
          },
          {
            and,
            eq,
            gte,
            lte,
          }: {
            and: (...args: unknown[]) => boolean;
            eq: (a: string, b: string) => boolean;
            gte: (a: Date, b: Date) => boolean;
            lte: (a: Date, b: Date) => boolean;
          },
        ) => {
          const conditions: unknown[] = [
            eq(log.tenantId, tenantId),
            eq(log.subjectId, subjectId),
            eq(log.subjectType, subjectType),
          ];

          if (options?.startDate) {
            conditions.push(gte(log.createdAt, options.startDate));
          }
          if (options?.endDate) {
            conditions.push(lte(log.createdAt, options.endDate));
          }

          return and(...conditions);
        },
        limit: options?.limit ?? 50,
        offset: options?.offset ?? 0,
        orderBy: (
          log: { createdAt: unknown },
          { desc }: { desc: (a: unknown) => unknown },
        ) => desc(log.createdAt),
      });

      return logs.map((log: unknown) => this.mapToAuditLogEntry(log));
    } catch (error) {
      this.logger.error(`Failed to get subject logs: ${subjectId}`, error);
      throw error;
    }
  }

  /**
   * Get audit log statistics for a tenant
   */
  async getStats(
    tenantId: string,
    options?: Pick<AuditLogQueryOptions, "startDate" | "endDate">,
  ): Promise<AuditLogStats> {
    try {
      // Get all logs within the time range
      const logs = await this.db.query.auditLogs.findMany({
        where: (
          log: { tenantId: string; createdAt: Date },
          {
            and,
            eq,
            gte,
            lte,
          }: {
            and: (...args: unknown[]) => boolean;
            eq: (a: string, b: string) => boolean;
            gte: (a: Date, b: Date) => boolean;
            lte: (a: Date, b: Date) => boolean;
          },
        ) => {
          const conditions: unknown[] = [eq(log.tenantId, tenantId)];

          if (options?.startDate) {
            conditions.push(gte(log.createdAt, options.startDate));
          }
          if (options?.endDate) {
            conditions.push(lte(log.createdAt, options.endDate));
          }

          return and(...conditions);
        },
      });

      const entries = logs.map((log: unknown) => this.mapToAuditLogEntry(log));

      // Calculate statistics
      const total = entries.length;
      const allowed = entries.filter((e) => e.decision === "allowed").length;
      const denied = entries.filter((e) => e.decision === "denied").length;

      // Top resources
      const resourceCounts = new Map<string, number>();
      for (const entry of entries) {
        const count = resourceCounts.get(entry.resource) || 0;
        resourceCounts.set(entry.resource, count + 1);
      }
      const topResources = Array.from(resourceCounts.entries())
        .map(([resource, count]) => ({ resource, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Top subjects
      const subjectCounts = new Map<
        string,
        { subjectType: string; count: number }
      >();
      for (const entry of entries) {
        const key = `${entry.subjectType}:${entry.subjectId}`;
        const existing = subjectCounts.get(key);
        if (existing) {
          existing.count++;
        } else {
          subjectCounts.set(key, { subjectType: entry.subjectType, count: 1 });
        }
      }
      const topSubjects = Array.from(subjectCounts.entries())
        .map(([key, value]) => ({
          subjectId: key.split(":")[1],
          subjectType: value.subjectType,
          count: value.count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      // Average duration
      const durations = entries
        .filter((e) => e.durationMs !== null)
        .map((e) => e.durationMs as number);
      const avgDurationMs =
        durations.length > 0
          ? durations.reduce((a, b) => a + b, 0) / durations.length
          : null;

      return {
        total,
        allowed,
        denied,
        topResources,
        topSubjects,
        avgDurationMs,
      };
    } catch (error) {
      this.logger.error("Failed to get audit stats", error);
      throw error;
    }
  }

  /**
   * Delete old audit logs (for data retention)
   */
  async deleteOldLogs(
    tenantId: string,
    olderThan: Date,
  ): Promise<{ deleted: number }> {
    try {
      // Get logs to delete
      const logsToDelete = await this.db.query.auditLogs.findMany({
        where: (
          log: { tenantId: string; createdAt: Date },
          {
            and,
            eq,
            lt,
          }: {
            and: (...args: unknown[]) => boolean;
            eq: (a: string, b: string) => boolean;
            lt: (a: Date, b: Date) => boolean;
          },
        ) => and(eq(log.tenantId, tenantId), lt(log.createdAt, olderThan)),
      });

      const count = logsToDelete.length;

      // Delete logs (in production, use a single DELETE query)
      const auditLogsTable = resolveTable(this.db, "flexauth_audit_logs") as {
        id: unknown;
      };
      for (const log of logsToDelete) {
        const logId = (log as { id: string }).id;
        await this.db
          .delete(auditLogsTable)
          .where(this.eq(auditLogsTable.id, logId));
      }

      this.logger.info(
        `Deleted ${count} old audit logs for tenant ${tenantId}`,
      );
      return { deleted: count };
    } catch (error) {
      this.logger.error("Failed to delete old audit logs", error);
      throw error;
    }
  }

  /**
   * Get super admin transfer history
   */
  async getSuperAdminTransfers(
    tenantId: string,
    options?: Pick<AuditLogQueryOptions, "limit" | "offset">,
  ): Promise<
    Array<{
      id: string;
      fromSubjectId: string;
      fromSubjectType: string;
      toSubjectId: string;
      toSubjectType: string;
      reason: string | null;
      transferredBy: string;
      createdAt: Date;
    }>
  > {
    try {
      const transfers = await this.db.query.superAdminTransfers.findMany({
        where: (
          t: { tenantId: string },
          { eq }: { eq: (a: string, b: string) => boolean },
        ) => eq(t.tenantId, tenantId),
        limit: options?.limit ?? 50,
        offset: options?.offset ?? 0,
        orderBy: (
          t: { createdAt: unknown },
          { desc }: { desc: (a: unknown) => unknown },
        ) => desc(t.createdAt),
      });

      return transfers.map((t: unknown) => {
        const transfer = t as {
          id: string;
          fromSubjectId: string;
          fromSubjectType: string;
          toSubjectId: string;
          toSubjectType: string;
          reason: string | null;
          transferredBy: string;
          createdAt: Date;
        };
        return {
          id: transfer.id,
          fromSubjectId: transfer.fromSubjectId,
          fromSubjectType: transfer.fromSubjectType,
          toSubjectId: transfer.toSubjectId,
          toSubjectType: transfer.toSubjectType,
          reason: transfer.reason,
          transferredBy: transfer.transferredBy,
          createdAt: transfer.createdAt,
        };
      });
    } catch (error) {
      this.logger.error("Failed to get super admin transfers", error);
      throw error;
    }
  }

  /**
   * Map database result to AuditLogEntry
   */
  private mapToAuditLogEntry(log: unknown): AuditLogEntry {
    const l = log as {
      id: string;
      tenantId: string;
      subjectId: string;
      subjectType: string;
      resource: string;
      action: string;
      resourceId: string | null;
      decision: "allowed" | "denied";
      resolvedBy: string;
      reason: string | null;
      context: Record<string, unknown> | null;
      ipAddress: string | null;
      userAgent: string | null;
      durationMs: number | null;
      createdAt: Date;
    };

    return {
      id: l.id,
      tenantId: l.tenantId,
      subjectId: l.subjectId,
      subjectType: l.subjectType,
      resource: l.resource,
      action: l.action,
      resourceId: l.resourceId,
      decision: l.decision,
      resolvedBy: l.resolvedBy,
      reason: l.reason,
      context: l.context,
      ipAddress: l.ipAddress,
      userAgent: l.userAgent,
      durationMs: l.durationMs,
      createdAt: l.createdAt,
    };
  }
}

/**
 * Create an audit service instance
 */
export function createAuditService(config: AuditServiceConfig): AuditService {
  return new AuditService(config);
}
