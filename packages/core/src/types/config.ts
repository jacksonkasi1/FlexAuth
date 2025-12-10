/**
 * FlexAuth configuration types
 * Used to configure the FlexAuth instance at initialization
 */

import type { CacheAdapter } from '@/adapters/cache-adapter';

/**
 * Database adapter interface
 * FlexAuth uses this to interact with the database
 */
export interface DatabaseAdapter {
  /** Drizzle ORM instance or compatible query builder */
  query: {
    [key: string]: {
      findFirst: (options?: unknown) => Promise<unknown>;
      findMany: (options?: unknown) => Promise<unknown[]>;
    };
  };
  insert: (table: unknown) => {
    values: (values: unknown) => Promise<unknown>;
  };
  update: (table: unknown) => {
    set: (values: unknown) => {
      where: (condition: unknown) => Promise<unknown>;
    };
  };
  delete: (table: unknown) => {
    where: (condition: unknown) => Promise<unknown>;
  };
  execute: (query: string, params?: unknown[]) => Promise<unknown[]>;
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
export const DEFAULT_CONFIG: Required<Omit<FlexAuthConfig, 'db' | 'cache' | 'logger'>> = {
  defaultDeny: true,
  auditEnabled: true,
  cacheEnabled: true,
  cacheTTL: 300,
  logPermissionChecks: false,
};

/**
 * Merge user config with defaults
 */
export function mergeConfig(
  config: FlexAuthConfig
): Required<FlexAuthConfig> {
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
      if (process.env.NODE_ENV === 'development') {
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
    throw new Error('FlexAuth: Database adapter (db) is required');
  }

  if (!config.cache) {
    throw new Error('FlexAuth: Cache adapter (cache) is required');
  }

  if (config.cacheTTL !== undefined && config.cacheTTL < 0) {
    throw new Error('FlexAuth: cacheTTL must be a positive number');
  }
}
