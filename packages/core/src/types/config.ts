/**
 * FlexAuth configuration types
 * Used to configure the FlexAuth instance at initialization
 */

import type { CacheAdapter } from "@/adapters/types";

/**
 * Drizzle eq function type for where clauses
 */
export type EqFunction = <T>(column: T, value: unknown) => unknown;

/**
 * Table name to key mapping
 */
export type FlexAuthTableName =
  | "flexauth_resources"
  | "flexauth_actions"
  | "flexauth_resource_actions"
  | "flexauth_conditions"
  | "flexauth_tenants"
  | "flexauth_roles"
  | "flexauth_role_permissions"
  | "flexauth_subject_roles"
  | "flexauth_subject_permissions"
  | "flexauth_audit_logs"
  | "flexauth_super_admin_transfers";

/**
 * Mapping from table names to table keys used in db.tables
 */
export const TABLE_NAME_TO_KEY: Record<FlexAuthTableName, string> = {
  flexauth_resources: "resources",
  flexauth_actions: "actions",
  flexauth_resource_actions: "resourceActions",
  flexauth_conditions: "conditions",
  flexauth_tenants: "tenants",
  flexauth_roles: "roles",
  flexauth_role_permissions: "rolePermissions",
  flexauth_subject_roles: "subjectRoles",
  flexauth_subject_permissions: "subjectPermissions",
  flexauth_audit_logs: "auditLogs",
  flexauth_super_admin_transfers: "superAdminTransfers",
};

/**
 * Table map interface for resolving string table names to Drizzle table objects
 */
export interface TableMap {
  flexauth_resources: unknown;
  flexauth_actions: unknown;
  flexauth_resource_actions: unknown;
  flexauth_conditions: unknown;
  flexauth_tenants: unknown;
  flexauth_roles: unknown;
  flexauth_role_permissions: unknown;
  flexauth_subject_roles: unknown;
  flexauth_subject_permissions: unknown;
  flexauth_audit_logs: unknown;
  flexauth_super_admin_transfers: unknown;
  [key: string]: unknown;
}

/**
 * Database adapter interface
 * FlexAuth uses this to interact with the database
 *
 * The adapter supports two modes:
 * 1. Direct Drizzle usage with table objects
 * 2. String-based table names (requires tableMap to be provided)
 */
export interface DatabaseAdapter {
  /** Drizzle ORM instance or compatible query builder */
  query: {
    [key: string]: {
      findFirst: (options?: unknown) => Promise<unknown>;
      findMany: (options?: unknown) => Promise<unknown[]>;
    };
  };
  /**
   * Insert function - accepts table object or string name
   * When using string names, tableMap must be provided in config
   * Returns the inserted row with id
   */
  insert: (table: unknown) => {
    values: (values: unknown) => {
      returning: () => Promise<unknown[]>;
    };
  };
  /**
   * Update function - accepts table object or string name
   * When using string names, tableMap must be provided in config
   * Uses Drizzle eq() for where conditions
   */
  update: (table: unknown) => {
    set: (values: unknown) => {
      where: (condition: unknown) => {
        returning: () => Promise<unknown[]>;
      };
    };
  };
  /**
   * Delete function - accepts table object or string name
   * When using string names, tableMap must be provided in config
   * Uses Drizzle eq() for where conditions
   */
  delete: (table: unknown) => {
    where: (condition: unknown) => Promise<unknown>;
  };
  /** Execute raw SQL query */
  execute?: (query: string, params?: unknown[]) => Promise<unknown[]>;
  /**
   * Optional table map for string-based table name resolution
   * Required when admin services use string table names
   */
  tables?: TableMap;
  /**
   * Drizzle eq function for building where conditions
   * Required for update/delete operations
   */
  eq?: EqFunction;
}

/**
 * Resolve a table name string to the actual table object
 * Used by admin services to work with Drizzle
 */
export function resolveTable(db: DatabaseAdapter, tableName: string): unknown {
  // If tables map is provided, use it to resolve the table
  if (db.tables) {
    const tableKey = TABLE_NAME_TO_KEY[tableName as FlexAuthTableName];
    if (tableKey && db.tables[tableKey]) {
      return db.tables[tableKey];
    }
    // Fallback to direct table name lookup
    if (db.tables[tableName]) {
      return db.tables[tableName];
    }
  }
  // If no tables map, assume the table name itself is the table object
  // (this handles cases where the adapter directly accepts table objects)
  return tableName;
}

/**
 * Logger interface
 */
export interface Logger {
  debug: (message: string, ...args: unknown[]) => void;
  info: (message: string, ...args: unknown[]) => void;
  warn: (message: string, ...args: unknown[]) => void;
  error: (message: string, ...args: unknown[]) => void;
}

/**
 * FlexAuth configuration options
 */
export interface FlexAuthConfig {
  /** Database adapter (Drizzle instance) */
  db: DatabaseAdapter;

  /** Cache adapter for permission caching */
  cache: CacheAdapter;

  /** Whether to deny by default (default: true) */
  defaultDeny?: boolean;

  /** Whether audit logging is enabled (default: true) */
  auditEnabled?: boolean;

  /** Whether caching is enabled (default: true) */
  cacheEnabled?: boolean;

  /** Cache TTL in seconds (default: 300) */
  cacheTTL?: number;

  /** Custom logger (default: console) */
  logger?: Logger;

  /** Whether to log permission checks (default: false) */
  logPermissionChecks?: boolean;
}

/**
 * Default configuration values
 */
export const DEFAULT_CONFIG: Required<
  Omit<FlexAuthConfig, "db" | "cache" | "logger">
> = {
  defaultDeny: true,
  auditEnabled: true,
  cacheEnabled: true,
  cacheTTL: 300,
  logPermissionChecks: false,
};

/**
 * Merge user config with defaults
 */
export function mergeConfig(config: FlexAuthConfig): Required<FlexAuthConfig> {
  return {
    ...DEFAULT_CONFIG,
    ...config,
    logger: config.logger ?? createDefaultLogger(),
  };
}

/**
 * Create default console logger
 */
export function createDefaultLogger(): Logger {
  return {
    debug: (message: string, ...args: unknown[]) => {
      if (process.env.NODE_ENV === "development") {
        console.debug(`[FlexAuth] ${message}`, ...args);
      }
    },
    info: (message: string, ...args: unknown[]) => {
      console.info(`[FlexAuth] ${message}`, ...args);
    },
    warn: (message: string, ...args: unknown[]) => {
      console.warn(`[FlexAuth] ${message}`, ...args);
    },
    error: (message: string, ...args: unknown[]) => {
      console.error(`[FlexAuth] ${message}`, ...args);
    },
  };
}

/**
 * Create a no-op logger (for testing or silent mode)
 */
export function createNoopLogger(): Logger {
  const noop = () => {};
  return {
    debug: noop,
    info: noop,
    warn: noop,
    error: noop,
  };
}

/**
 * Validate configuration
 */
export function validateConfig(config: FlexAuthConfig): void {
  if (!config.db) {
    throw new Error("FlexAuth: Database adapter (db) is required");
  }

  if (!config.cache) {
    throw new Error("FlexAuth: Cache adapter (cache) is required");
  }

  if (config.cacheTTL !== undefined && config.cacheTTL < 0) {
    throw new Error("FlexAuth: cacheTTL must be a positive number");
  }
}
