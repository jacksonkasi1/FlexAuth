/**
 * CacheAdapter interface
 * Abstract interface for cache implementations (Redis, Memory, etc.)
 */

/**
 * Cache adapter interface that all cache implementations must follow
 * Enables swapping between Redis, Memory, or custom cache solutions
 */
export interface CacheAdapter {
  /**
   * Get a value from cache
   * @param key - Cache key
   * @returns The cached value or null if not found/expired
   */
  get<T>(key: string): Promise<T | null>;

  /**
   * Set a value in cache
   * @param key - Cache key
   * @param value - Value to cache
   * @param ttlSeconds - Time to live in seconds (optional)
   */
  set<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;

  /**
   * Delete a specific key from cache
   * @param key - Cache key to delete
   */
  delete(key: string): Promise<void>;

  /**
   * Invalidate all keys matching a pattern
   * @param pattern - Pattern to match (e.g., 'flexauth:user:123:*')
   */
  invalidatePattern(pattern: string): Promise<void>;

  /**
   * Clear all cached data
   */
  clear(): Promise<void>;

  /**
   * Check if a key exists in cache
   * @param key - Cache key to check
   */
  exists(key: string): Promise<boolean>;

  /**
   * Get multiple values from cache
   * @param keys - Array of cache keys
   * @returns Map of key to value (null for missing keys)
   */
  getMany<T>(keys: string[]): Promise<Map<string, T | null>>;

  /**
   * Set multiple values in cache
   * @param entries - Array of key-value pairs with optional TTL
   */
  setMany<T>(
    entries: Array<{ key: string; value: T; ttlSeconds?: number }>
  ): Promise<void>;
}

/**
 * Default TTL values for different cache types (in seconds)
 */
export const CACHE_TTL = {
  /** Individual permission check: 5 minutes */
  PERMISSION_CHECK: 300,

  /** All permissions bulk: 1 minute */
  ALL_PERMISSIONS: 60,

  /** Permission matrix: 30 seconds */
  PERMISSION_MATRIX: 30,

  /** Role data: 10 minutes */
  ROLE_DATA: 600,

  /** Resource/Action definitions: 1 hour */
  DEFINITIONS: 3600,

  /** Super admin status: 5 minutes */
  SUPER_ADMIN: 300,

  /** Subject roles: 5 minutes */
  SUBJECT_ROLES: 300,

  /** Resource actions: 10 minutes */
  RESOURCE_ACTIONS: 600,
} as const;

/**
 * Hash context object for cache key generation
 * Creates a deterministic short hash for context objects
 */
export function hashContext(context: Record<string, unknown>): string {
  // Sort keys for deterministic stringification
  const sorted = JSON.stringify(context, Object.keys(context).sort());

  // Simple hash function
  let hash = 0;
  for (let i = 0; i < sorted.length; i++) {
    const char = sorted.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }

  // Convert to base36 for shorter string
  return Math.abs(hash).toString(36);
}
