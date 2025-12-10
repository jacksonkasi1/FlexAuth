/**
 * RedisAdapter - Redis cache implementation
 * Ideal for production and multi-instance deployments
 * Uses ioredis for connection management
 */

import type { CacheAdapter } from "./cache-adapter";

/**
 * Redis client interface
 * Compatible with ioredis
 */
export interface RedisClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ...args: unknown[]): Promise<unknown>;
  del(...keys: string[]): Promise<number>;
  keys(pattern: string): Promise<string[]>;
  exists(...keys: string[]): Promise<number>;
  mget(...keys: string[]): Promise<(string | null)[]>;
  pipeline(): RedisPipeline;
  scan(
    cursor: string | number,
    ...args: unknown[]
  ): Promise<[string, string[]]>;
  flushdb(): Promise<string>;
}

/**
 * Redis pipeline interface
 */
export interface RedisPipeline {
  set(key: string, value: string, ...args: unknown[]): RedisPipeline;
  exec(): Promise<unknown>;
}

/**
 * Redis adapter options
 */
export interface RedisAdapterOptions {
  /** Redis client instance */
  client: RedisClient;

  /** Key prefix for all FlexAuth keys (default: 'flexauth:') */
  keyPrefix?: string;

  /** Default TTL in seconds if not specified (default: 300) */
  defaultTTL?: number;

  /** Use SCAN instead of KEYS for pattern matching (safer for production) */
  useScan?: boolean;

  /** Batch size for SCAN operations */
  scanBatchSize?: number;
}

/**
 * Redis cache adapter implementation
 * Production-ready with support for clustering and pattern matching
 */
export class RedisAdapter implements CacheAdapter {
  private client: RedisClient;
  private keyPrefix: string;
  private defaultTTL: number;
  private useScan: boolean;
  private scanBatchSize: number;

  /**
   * Create a new Redis adapter
   * @param options - Configuration options
   */
  constructor(options: RedisAdapterOptions) {
    this.client = options.client;
    this.keyPrefix = options.keyPrefix ?? "";
    this.defaultTTL = options.defaultTTL ?? 300;
    this.useScan = options.useScan ?? true;
    this.scanBatchSize = options.scanBatchSize ?? 100;
  }

  /**
   * Get the full key with prefix
   */
  private getKey(key: string): string {
    return this.keyPrefix ? `${this.keyPrefix}${key}` : key;
  }

  /**
   * Get a value from cache
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const fullKey = this.getKey(key);
      const value = await this.client.get(fullKey);

      if (value === null) {
        return null;
      }

      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  /**
   * Set a value in cache
   */
  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    const fullKey = this.getKey(key);
    const serialized = JSON.stringify(value);
    const ttl = ttlSeconds ?? this.defaultTTL;

    if (ttl > 0) {
      await this.client.set(fullKey, serialized, "EX", ttl);
    } else {
      await this.client.set(fullKey, serialized);
    }
  }

  /**
   * Delete a specific key from cache
   */
  async delete(key: string): Promise<void> {
    const fullKey = this.getKey(key);
    await this.client.del(fullKey);
  }

  /**
   * Invalidate all keys matching a pattern
   * Uses SCAN for production safety (non-blocking)
   */
  async invalidatePattern(pattern: string): Promise<void> {
    const fullPattern = this.getKey(pattern);

    if (this.useScan) {
      await this.invalidateWithScan(fullPattern);
    } else {
      await this.invalidateWithKeys(fullPattern);
    }
  }

  /**
   * Invalidate using SCAN (production-safe)
   */
  private async invalidateWithScan(pattern: string): Promise<void> {
    let cursor = "0";

    do {
      const [nextCursor, keys] = await this.client.scan(
        cursor,
        "MATCH",
        pattern,
        "COUNT",
        this.scanBatchSize
      );

      cursor = nextCursor;

      if (keys.length > 0) {
        await this.client.del(...keys);
      }
    } while (cursor !== "0");
  }

  /**
   * Invalidate using KEYS (simpler but can block Redis)
   */
  private async invalidateWithKeys(pattern: string): Promise<void> {
    const keys = await this.client.keys(pattern);

    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  /**
   * Clear all cached data (with prefix)
   */
  async clear(): Promise<void> {
    if (this.keyPrefix) {
      // Clear only keys with our prefix
      await this.invalidatePattern("*");
    } else {
      // Clear entire database (use with caution!)
      await this.client.flushdb();
    }
  }

  /**
   * Check if a key exists in cache
   */
  async exists(key: string): Promise<boolean> {
    const fullKey = this.getKey(key);
    const result = await this.client.exists(fullKey);
    return result > 0;
  }

  /**
   * Get multiple values from cache
   */
  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    if (keys.length === 0) {
      return new Map();
    }

    const fullKeys = keys.map((k) => this.getKey(k));
    const values = await this.client.mget(...fullKeys);

    const result = new Map<string, T | null>();

    for (let i = 0; i < keys.length; i++) {
      const value = values[i];
      if (value === null) {
        result.set(keys[i], null);
      } else {
        try {
          result.set(keys[i], JSON.parse(value) as T);
        } catch {
          result.set(keys[i], null);
        }
      }
    }

    return result;
  }

  /**
   * Set multiple values in cache
   */
  async setMany<T>(
    entries: Array<{ key: string; value: T; ttlSeconds?: number }>
  ): Promise<void> {
    if (entries.length === 0) {
      return;
    }

    const pipeline = this.client.pipeline();

    for (const entry of entries) {
      const fullKey = this.getKey(entry.key);
      const serialized = JSON.stringify(entry.value);
      const ttl = entry.ttlSeconds ?? this.defaultTTL;

      if (ttl > 0) {
        pipeline.set(fullKey, serialized, "EX", ttl);
      } else {
        pipeline.set(fullKey, serialized);
      }
    }

    await pipeline.exec();
  }
}

/**
 * Create a new Redis adapter instance
 * @param options - Configuration options
 */
export function createRedisAdapter(options: RedisAdapterOptions): RedisAdapter {
  return new RedisAdapter(options);
}
