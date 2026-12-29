import type { ProviderHealthSnapshot, ProviderOperationalStatus } from '../contracts/types.js';

interface CacheEntry<T> {
  readonly value: T;
  readonly storedAtMs: number;
  readonly expiresAtMs: number;
  readonly staleUntilMs: number;
}

interface ProviderMetrics {
  consecutiveFailures: number;
  circuitOpenedAtMs: number | null;
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  staleFallbacks: number;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  lastErrorCode: string | null;
}

export interface CacheFetchOptions {
  readonly providerId: string;
  readonly key: string;
  readonly ttlMs: number;
  /** How long a last-known-good entry may be served with an explicit stale flag. */
  readonly maxStaleMs: number;
}

export interface CacheFetchResult<T> {
  readonly value: T;
  readonly cacheHit: boolean;
  readonly stale: boolean;
}

/**
 * Bounded in-memory market-data cache with:
 * - Stampede prevention (in-flight request deduplication by cache key)
 * - Last-known-good stale fallback on upstream outage (never fabricates values)
 * - Per-provider circuit breaker
 * - Provider health metrics
 */
export class MarketDataCache {
  private readonly maxEntries: number;
  private readonly failureThreshold: number;
  private readonly circuitCooldownMs: number;
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly metrics = new Map<string, ProviderMetrics>();

  constructor(options?: {
    readonly maxEntries?: number;
    readonly failureThreshold?: number;
    readonly circuitCooldownMs?: number;
  }) {
    this.maxEntries = options?.maxEntries ?? 500;
    this.failureThreshold = options?.failureThreshold ?? 4;
    this.circuitCooldownMs = options?.circuitCooldownMs ?? 60_000;
  }

  private getOrCreateMetrics(providerId: string): ProviderMetrics {
    let m = this.metrics.get(providerId);
    if (!m) {
      m = {
        consecutiveFailures: 0,
        circuitOpenedAtMs: null,
        totalRequests: 0,
        cacheHits: 0,
        cacheMisses: 0,
        staleFallbacks: 0,
        lastSuccessAt: null,
        lastFailureAt: null,
        lastErrorCode: null,
      };
      this.metrics.set(providerId, m);
    }
    return m;
  }

  private evictOldestIfFull(): void {
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey === undefined) break;
      this.store.delete(oldestKey);
    }
  }

  private isCircuitOpen(m: ProviderMetrics, nowMs: number): boolean {
    if (m.circuitOpenedAtMs === null) return false;
    return nowMs - m.circuitOpenedAtMs < this.circuitCooldownMs;
  }

  async getOrFetch<T>(
    options: CacheFetchOptions,
    fetcher: () => Promise<T>,
    nowMs: number = Date.now(),
  ): Promise<CacheFetchResult<T>> {
    const m = this.getOrCreateMetrics(options.providerId);
    m.totalRequests += 1;

    const existing = this.store.get(options.key) as CacheEntry<T> | undefined;
    if (existing && nowMs < existing.expiresAtMs) {
      m.cacheHits += 1;
      // Refresh LRU position
      this.store.delete(options.key);
      this.store.set(options.key, existing);
      return { value: existing.value, cacheHit: true, stale: false };
    }

    // If circuit is open, serve stale last-known-good if still within maxStaleMs; otherwise fail fast
    if (this.isCircuitOpen(m, nowMs)) {
      if (existing && nowMs < existing.staleUntilMs) {
        m.staleFallbacks += 1;
        return { value: existing.value, cacheHit: true, stale: true };
      }
      const err = new Error(`Provider circuit breaker is open for ${options.providerId}`);
      (err as Error & { code?: string }).code = 'PROVIDER_OUTAGE';
      throw err;
    }

    // Deduplicate concurrent identical requests (stampede prevention)
    const pending = this.inFlight.get(options.key) as Promise<T> | undefined;
    if (pending) {
      const value = await pending;
      return { value, cacheHit: true, stale: false };
    }

    m.cacheMisses += 1;
    const promise = fetcher()
      .then((value) => {
        const storedAt = Date.now();
        this.evictOldestIfFull();
        this.store.set(options.key, {
          value,
          storedAtMs: storedAt,
          expiresAtMs: storedAt + options.ttlMs,
          staleUntilMs: storedAt + options.ttlMs + options.maxStaleMs,
        });
        m.consecutiveFailures = 0;
        m.circuitOpenedAtMs = null;
        m.lastSuccessAt = new Date(storedAt).toISOString();
        m.lastErrorCode = null;
        return value;
      })
      .finally(() => {
        this.inFlight.delete(options.key);
      });

    this.inFlight.set(options.key, promise);

    try {
      const value = await promise;
      return { value, cacheHit: false, stale: false };
    } catch (error) {
      const failTime = Date.now();
      m.consecutiveFailures += 1;
      m.lastFailureAt = new Date(failTime).toISOString();
      m.lastErrorCode =
        typeof (error as { code?: unknown })?.code === 'string'
          ? (error as { code: string }).code
          : 'PROVIDER_OUTAGE';

      if (m.consecutiveFailures >= this.failureThreshold) {
        m.circuitOpenedAtMs = failTime;
      }

      if (existing && failTime < existing.staleUntilMs) {
        m.staleFallbacks += 1;
        return { value: existing.value, cacheHit: true, stale: true };
      }
      throw error;
    }
  }

  getHealthSnapshot(
    providerId: string,
    baseStatus: ProviderOperationalStatus,
    nowMs: number = Date.now(),
  ): ProviderHealthSnapshot {
    const m = this.getOrCreateMetrics(providerId);
    const circuitOpen = this.isCircuitOpen(m, nowMs);
    const circuitState: ProviderHealthSnapshot['circuitState'] = circuitOpen
      ? 'open'
      : m.circuitOpenedAtMs !== null
        ? 'half_open'
        : 'closed';
    const effectiveStatus: ProviderOperationalStatus =
      baseStatus === 'blocked_by_external_dependency'
        ? 'blocked_by_external_dependency'
        : circuitOpen
          ? 'unavailable'
          : m.consecutiveFailures > 0
            ? 'degraded'
            : baseStatus;

    return Object.freeze({
      providerId,
      status: effectiveStatus,
      circuitState,
      consecutiveFailures: m.consecutiveFailures,
      totalRequests: m.totalRequests,
      cacheHits: m.cacheHits,
      cacheMisses: m.cacheMisses,
      staleFallbacks: m.staleFallbacks,
      lastSuccessAt: m.lastSuccessAt,
      lastFailureAt: m.lastFailureAt,
      lastErrorCode: m.lastErrorCode,
    });
  }

  clear(): void {
    this.store.clear();
    this.inFlight.clear();
    this.metrics.clear();
  }
}

export const sharedMarketCache = new MarketDataCache({
  maxEntries: 500,
  failureThreshold: 4,
  circuitCooldownMs: 60_000,
});
