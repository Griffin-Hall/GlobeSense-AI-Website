import { env } from '../config/env.js';
import { logger } from './logger.js';

/**
 * Daily cap on AI calls billed to the server's own API key, shared by all visitors.
 * In memory: it resets at UTC midnight and when the server restarts, which is enough
 * for a demo site and needs no extra infrastructure.
 */
let day = '';
let used = 0;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Reserves one server-key AI call. Returns false once today's limit is reached. */
export function consumeServerAICall(): boolean {
  const now = today();
  if (now !== day) {
    day = now;
    used = 0;
  }
  if (used >= env.AI_SERVER_KEY_DAILY_LIMIT) {
    if (used === env.AI_SERVER_KEY_DAILY_LIMIT) {
      logger.warn({ limit: env.AI_SERVER_KEY_DAILY_LIMIT }, 'Daily server AI limit reached');
      used++; // log once per day
    }
    return false;
  }
  used++;
  return true;
}

/** For tests: start a fresh day. */
export function resetServerAIBudget() {
  day = '';
  used = 0;
}
