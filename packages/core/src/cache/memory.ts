/**
 * MemoryAdapter - In-memory cache implementation
 * Ideal for development, testing, and single-instance deployments
 */

import type { CacheAdapter } from './cache-adapter';

/**
 * Cache entry with value and expiration time
 */
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * In-memory cache adapter implementation
 * Uses a Map for storage with TTL support
 */
export class MemoryAdapter implements CacheAdapter {
  private cache: Map<string, CacheEntry<unknown>> = new Map();
  private defaultTTL: number;

  /**
   * Create a new MemoryAdapter
   * @param defaultTTL - Default TTL in seconds (default: 300)
   */
  constructor(defaultTTL = 300) {
    this.defaultTTL = defaultTTL;
  }

  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }

    return entry.value as T;
  }

  /**
   * Set a value in cache
   */
  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const ttl = ttlSeconds ?? this.defaultTTL;
    this.cache.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1000,
    });
  }

  /**
   * Delete a specific key from cache
   */
  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  /**
   * Invalidate all keys matching a pattern
   * Supports * as wildcard
   */
  async invalidatePattern(pattern: string): Promise<void> {
    // Convert glob pattern to regex
    const regexPattern = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&') // Escape special regex chars except *
      .replace(/\*/g, '.*'); // Convert * to .*

    const regex = new RegExp(`^${regexPattern}$`);

    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Clear all cached data
   */
  async clear(): Promise<void> {
    this.cache.clear();
  }

  /**
   * Check if a key exists in cache (and is not expired)
   */
  async exists(key: string): Promise<boolean> {
    const value = await this.get(key);
    return value !== null;
  }

  /**
   * Get multiple values from cache
   */
  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const result = new Map<string, T | null>();

    for (const key of keys) {
      const value = await this.get<T>(key);
      result.set(key, value);
    }

    return result;
  }

  /**
   * Set multiple values in cache
   */
  async setMany<T>(
    entries: Array<{ key: string; value: T; ttlSeconds?: number }>
  ): Promise<void> {
    for (const entry of entries) {
      await this.set(entry.key, entry.value, entry.ttlSeconds);
    }
  }

  /**
   * Get the current size of the cache
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Clean up expired entries
   * Can be called periodically to free memory
   */
  cleanup(): void {
    const now = Date.now();

    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Start automatic cleanup interval
   * @param intervalMs - Cleanup interval in milliseconds (default: 60000 = 1 minute)
   * @returns Cleanup interval ID for stopping later
   */
  startAutoCleanup(intervalMs = 60000): NodeJS.Timeout {
    return setInterval(() => this.cleanup(), intervalMs);
  }

  /**
   * Get all keys (for debugging)
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get cache statistics
   */
  stats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: this.keys(),
    };
  }
}

/**
 * Create a new MemoryAdapter instance
 * Factory function for convenience
 */
export function createMemoryAdapter(defaultTTL = 300): MemoryAdapter {
  return new MemoryAdapter(defaultTTL);
}
