import { useEffect, useState } from 'react';
import { checkExchange, type ExchangeHealth } from './exchangeApi';

/**
 * Whether this deployment has working storage behind The Exchange.
 *
 * `unknown` until the probe settles, then `available` or `unavailable`.
 * Forms read this before they decide whether to accept input at all: if the
 * endpoint is missing they say so plainly and refuse to pretend.
 */

export type ExchangeStatus = 'unknown' | 'available' | 'unavailable';

let cachedStatus: ExchangeStatus = 'unknown';
let cachedHealth: ExchangeHealth | null = null;
let inFlight: Promise<ExchangeStatus> | null = null;

export function probeExchange(force = false): Promise<ExchangeStatus> {
  if (!force && cachedStatus !== 'unknown') return Promise.resolve(cachedStatus);
  if (inFlight && !force) return inFlight;

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 4000);

  inFlight = checkExchange(controller.signal)
    .then((health) => {
      cachedStatus = health.ok ? 'available' : 'unavailable';
      cachedHealth = health;
      return cachedStatus;
    })
    .catch(() => {
      cachedStatus = 'unavailable';
      cachedHealth = null;
      return cachedStatus;
    })
    .finally(() => {
      window.clearTimeout(timer);
      inFlight = null;
    });

  return inFlight;
}

export function useExchangeStatus(): ExchangeStatus {
  const [status, setStatus] = useState<ExchangeStatus>(cachedStatus);

  useEffect(() => {
    let alive = true;
    void probeExchange().then((next) => {
      if (alive) setStatus(next);
    });
    return () => {
      alive = false;
    };
  }, []);

  return status;
}

export function useExchangeHealth(): ExchangeHealth | null {
  const [health, setHealth] = useState<ExchangeHealth | null>(cachedHealth);

  useEffect(() => {
    let alive = true;
    void probeExchange().then(() => {
      if (alive) setHealth(cachedHealth);
    });
    return () => {
      alive = false;
    };
  }, []);

  return health;
}
