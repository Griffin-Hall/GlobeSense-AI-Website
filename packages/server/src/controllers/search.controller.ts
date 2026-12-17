import { Request, Response, NextFunction } from 'express';
import { searchWithIntent } from '../services/search.service.js';
import { extractIntent } from '../services/intent.service.js';
import { findOrCreateUser, getClerkUserId } from '../middleware/auth.js';
import type { ExtractedIntent } from '@voyage-matcher/shared';
import { searchRequestSchema } from '../validators/search.validator.js';
import { logger } from '../utils/logger.js';

export async function handleSearch(req: Request, res: Response, next: NextFunction) {
  try {
    const { query } = searchRequestSchema.parse(req.body);

    // Signed-in users get personalised ranking and search history; signed-out search still works.
    const clerkId = getClerkUserId(req);
    const user = clerkId
      ? await findOrCreateUser(clerkId).catch((error) => {
          logger.warn({ error }, 'Could not load signed-in user for search');
          return null;
        })
      : null;

    // Check if client sent a user-provided AI key
    const userApiKey = req.headers['x-ai-api-key'] as string | undefined;
    const userProvider = req.headers['x-ai-provider'] as string | undefined;
    const userModel = req.headers['x-ai-model'] as string | undefined;

    let intent: ExtractedIntent;

    if (userApiKey) {
      logger.info({
        msg: 'Search with user-provided AI key',
        provider: userProvider,
        model: userModel,
        query: query.slice(0, 50),
      });

      try {
        intent = await extractIntentWithUserKey(
          query,
          userApiKey,
          userProvider || 'openai',
          userModel || 'gpt-4.1-nano',
        );
      } catch (aiError) {
        logger.warn({ aiError }, 'User API key intent extraction failed, falling back to standard search');
        intent = await extractIntent(query);
      }
    } else {
      intent = await extractIntent(query);
    }

    const results = await searchWithIntent(query, intent, user);
    res.json({ success: true, data: results });
  } catch (error) {
    next(error);
  }
}

/**
 * Extract intent using a user-provided API key
 */
async function extractIntentWithUserKey(
  query: string,
  apiKey: string,
  provider: string,
  model: string,
) {
  const { INTENT_EXTRACTION_PROMPT } = await import('../utils/prompt-templates.js');
  const { intentSchema } = await import('../validators/search.validator.js');
  
  const prompt = INTENT_EXTRACTION_PROMPT.replace('{query}', query);

  const baseUrls: Record<string, string> = {
    openai: 'https://api.openai.com/v1',
    anthropic: 'https://api.anthropic.com/v1',
    openrouter: 'https://openrouter.ai/api/v1',
    gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
    kimi: 'https://api.moonshot.ai/v1',
  };
  const baseUrl = baseUrls[provider] || baseUrls.openai;

  let responseText: string;

  if (provider === 'anthropic') {
    const res = await fetch(`${baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 500,
        system: 'You are a precise intent extraction engine. Return only valid JSON.',
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const data = await res.json();
    responseText = data.content?.[0]?.text || '';
  } else {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    };
    if (provider === 'openrouter') {
      headers['HTTP-Referer'] = 'https://griffin-hall.github.io/GlobeSense-AI-Website/';
      headers['X-Title'] = 'GlobeSense Travel AI';
    }

    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are a precise intent extraction engine. Return only valid JSON.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 500,
        ...(provider !== 'openrouter' ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
    if (!res.ok) throw new Error(`LLM API ${res.status}`);
    const data = await res.json();
    responseText = data.choices?.[0]?.message?.content || '';
  }

  const parsed = JSON.parse(responseText);
  return { ...intentSchema.parse(parsed), source: 'ai' as const };
}
