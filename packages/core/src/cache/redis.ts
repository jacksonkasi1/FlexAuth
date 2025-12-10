/**
 * RedisAdapter - Redis cache implementation
 * Ideal for production and multi-instance deployments
 * Uses ioredis for connection management
 */

import type { Redis } from "ioredis";
import type { CacheAdapter } from "./cache-adapter";

/**
 * Redis cache adapter implementation
 * Provides distributed caching with pattern-based invalidation
 */
export class RedisAdapter implements CacheAdapter {
  private client: Redis;
  private prefix: string;
  private defaultTTL: number;

  /**
   * Create a new RedisAdapter
   * @param redis - ioredis client instance
   * @param prefix - Key prefix for namespacing (default: 'flexauth')
   * @param defaultTTL - Default TTL in seconds (default: 300)
   */
  constructor(redis: Redis, prefix = "flexauth", defaultTTL = 300) {
    this.client = redis;
    this.prefix = prefix;
    this.defaultTTL = defaultTTL;
  }

  /**
   * Build prefixed key
   */
  private getKey(key: string): string {
    return `${this.prefix}:${key}`;
  }

  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    const data = await this.client.get(this.getKey(key));

    if (!data) {
      return null;
    }

    try {
      return JSON.parse(data) as T;
    } catch {
      // If parsing fails, return null
      return null;
    }
  }

  /**
   * Set a value in cache
   */
  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const ttl = ttlSeconds ?? this.defaultTTL;
    const serialized = JSON.stringify(value);

    await this.client.setex(this.getKey(key), ttl, serialized);
  }

  /**
   * Delete a specific key from cache
   */
  async delete(key: string): Promise<void> {
    await this.client.del(this.getKey(key));
  }

  /**
   * Invalidate all keys matching a pattern
   * Uses Redis SCAN for efficiency with large datasets
   */
  async invalidatePattern(pattern: string): Promise<void> {
    const fullPattern = this.getKey(pattern);
    const keys: string[] = [];

    // Use SCAN for memory-efficient key iteration
    let cursor = "0";
    do {
      const [nextCursor, matchedKeys] = await this.client.scan(
        cursor,
        "MATCH",
        fullPattern,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      keys.push(...matchedKeys);
    } while (cursor !== "0");

    // Delete in batches for efficiency
    if (keys.length > 0) {
      // Use pipeline for batch deletion
      const pipeline = this.client.pipeline();
      for (const key of keys) {
        pipeline.del(key);
      }
      await pipeline.exec();
    }
  }

  /**
   * Clear all cached data with the prefix
   */
  async clear(): Promise<void> {
    await this.invalidatePattern("*");
  }

  /**
   * Check if a key exists in cache
   */
  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(this.getKey(key));
    return result === 1;
  }

  /**
   * Get multiple values from cache
   */
  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const result = new Map<string, T | null>();

    if (keys.length === 0) {
      return result;
    }

    const prefixedKeys = keys.map((key) => this.getKey(key));
    const values = await this.client.mget(...prefixedKeys);

    keys.forEach((key, index) => {
      const value = values[index];
      if (value) {
        try {
          result.set(key, JSON.parse(value) as T);
        } catch {
          result.set(key, null);
        }
      } else {
        result.set(key, null);
      }
    });

    return result;
  }

  /**
   * Set multiple values in cache
   * Uses pipeline for efficiency
   */
  async setMany<T>(
    entries: Array<{ key: string; value: T; ttlSeconds?: number }>,
  ): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    const pipeline = this.client.pipeline();

    for (const entry of entries) {
      const ttl = entry.ttlSeconds ?? this.defaultTTL;
      const serialized = JSON.stringify(entry.value);
      pipeline.setex(this.getKey(entry.key), ttl, serialized);
    }

    await pipeline.exec();
  }

  /**
   * Get TTL for a key in seconds
   * Returns -2 if key doesn't exist, -1 if no TTL set
   */
  async getTTL(key: string): Promise<number> {
    return this.client.ttl(this.getKey(key));
  }

  /**
   * Update TTL for an existing key
   */
  async updateTTL(key: string, ttlSeconds: number): Promise<boolean> {
    const result = await this.client.expire(this.getKey(key), ttlSeconds);
    return result === 1;
  }

  /**
   * Increment a numeric value
   */
  async increment(key: string, by = 1): Promise<number> {
    return this.client.incrby(this.getKey(key), by);
  }

  /**
   * Get Redis info for monitoring
   */
  async info(): Promise<string> {
    return this.client.info();
  }

  /**
   * Check Redis connection health
   */
  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === "PONG";
    } catch {
      return false;
    }
  }

  /**
   * Get the underlying Redis client
   * Useful for advanced operations
   */
  getClient(): Redis {
    return this.client;
  }

  /**
   * Get cache statistics
   */
  async stats(): Promise<{
    connected: boolean;
    keyCount: number;
    usedMemory: string;
  }> {
    const connected = await this.ping();

    if (!connected) {
      return {
        connected: false,
        keyCount: 0,
        usedMemory: "0",
      };
    }

    // Count keys with our prefix
    let keyCount = 0;
    let cursor = "0";
    do {
      const [nextCursor, keys] = await this.client.scan(
        cursor,
        "MATCH",
        `${this.prefix}:*`,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      keyCount += keys.length;
    } while (cursor !== "0");

    // Get memory usage
    const info = await this.client.info("memory");
    const usedMemoryMatch = info.match(/used_memory_human:(\S+)/);
    const usedMemory = usedMemoryMatch ? usedMemoryMatch[1] : "unknown";

    return {
      connected,
      keyCount,
      usedMemory,
    };
  }
}

/**
 * Create a new RedisAdapter instance
 * Factory function for convenience
 */
export function createRedisAdapter(
  redis: Redis,
  prefix = "flexauth",
  defaultTTL = 300,
): RedisAdapter {
  return new RedisAdapter(redis, prefix, defaultTTL);
}
