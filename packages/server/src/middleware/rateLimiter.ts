import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const generalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.RATE_LIMIT_GENERAL_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests, please try again later.' },
});

export const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.RATE_LIMIT_SEARCH_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many search requests, please try again later.' },
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.RATE_LIMIT_AI_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'AI rate limit reached. Please wait a minute and try again.' },
});

export const aiTestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.RATE_LIMIT_AI_TEST_PER_MIN,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many AI key test attempts. Please wait and try again.' },
});
