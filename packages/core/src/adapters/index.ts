/**
 * FlexAuth Cache Adapters
 * Export all cache adapter implementations
 */

// Cache adapter interface and utilities
export { type CacheAdapter, CACHE_TTL, hashContext } from "./types";

// Memory adapter (development/testing)
export { MemoryAdapter, createMemoryAdapter } from "./memory-adapter";

// Redis adapter (production)
export { RedisAdapter, createRedisAdapter } from "./redis-adapter";
