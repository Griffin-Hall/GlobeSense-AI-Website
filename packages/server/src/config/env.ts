import { z } from 'zod';

/**
 * Environment Configuration
 * 
 * All configuration is loaded from environment variables.
 * No hardcoded secrets or hostnames.
 */

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1),
  
  // Server
  PORT: z.coerce.number().default(3001),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Ollama (Local LLM - kept for backward compatibility)
  // For local: http://127.0.0.1:11434
  OLLAMA_BASE_URL: z.string().url().default('http://127.0.0.1:11434'),
  OLLAMA_MODEL: z.string().min(1).default('qwen3-coder:30b'),
  OLLAMA_API_KEY: z.string().min(1).optional(),
  OLLAMA_TIMEOUT_MS: z.coerce.number().default(30000),
  OLLAMA_MAX_RETRIES: z.coerce.number().default(2),
  
  // Hosted LLM (OpenAI-compatible API)
  // This takes priority over Ollama if configured
  LLM_API_KEY: z.string().min(1).optional(),
  LLM_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  LLM_MODEL: z.string().min(1).default('gpt-4.1-nano'),
  LLM_TIMEOUT_MS: z.coerce.number().default(30000),
  
  // Client
  CLIENT_URL: z.string().url().default('http://localhost:5173'),
  
  // Optional: External LLM providers (for future use)
  OPENAI_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_API_KEY: z.string().min(1).optional(),

  // Accounts (Clerk). Leave unset to run without sign-in; account routes then return 503.
  CLERK_SECRET_KEY: z.string().min(1).optional(),
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().min(1).optional(),

  // Rate limits (per IP)
  RATE_LIMIT_GENERAL_PER_MIN: z.coerce.number().default(100),
  RATE_LIMIT_SEARCH_PER_MIN: z.coerce.number().default(10),
  RATE_LIMIT_AI_PER_MIN: z.coerce.number().default(20),
  RATE_LIMIT_AI_TEST_PER_MIN: z.coerce.number().default(6),

  // Hard daily cap on AI calls billed to the server's own key (all visitors combined).
  // Calls made with a visitor's own key do not count.
  AI_SERVER_KEY_DAILY_LIMIT: z.coerce.number().int().nonnegative().default(300),

  // Longest chat / compare message accepted, in characters.
  AI_MAX_MESSAGE_CHARS: z.coerce.number().int().positive().default(1000),
});

export type Env = z.infer<typeof envSchema>;

let env: Env;

try {
  env = envSchema.parse(process.env);
  
  // Log configuration (without sensitive values)
  console.log('Environment loaded:', {
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    LLM_CONFIGURED: !!(env.LLM_API_KEY || env.OPENAI_API_KEY),
    LLM_MODEL: env.LLM_MODEL,
    OLLAMA_CONFIGURED: !(env.LLM_API_KEY || env.OPENAI_API_KEY), // Will use Ollama as fallback
    CLIENT_URL: env.CLIENT_URL,
    ACCOUNTS_ENABLED: !!(env.CLERK_SECRET_KEY && env.CLERK_PUBLISHABLE_KEY),
  });
} catch (error) {
  if (error instanceof z.ZodError) {
    const details = error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    console.error(`Missing or invalid environment variables: ${details}`);
    process.exit(1);
  }
  throw error;
}

export { env };

/** Sign-in is available only when both Clerk keys are configured. */
export const accountsEnabled = !!(env.CLERK_SECRET_KEY && env.CLERK_PUBLISHABLE_KEY);
