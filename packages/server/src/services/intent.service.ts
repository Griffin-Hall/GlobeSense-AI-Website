import { INTENT_EXTRACTION_PROMPT, GLOBAL_SYSTEM_PROMPT } from '../utils/prompt-templates.js';
import { intentSchema } from '../validators/search.validator.js';
import { logger } from '../utils/logger.js';
import { llmClient } from './llm.client.js';
import { ollamaClient } from './ollama.client.js';
import { consumeServerAICall } from '../utils/ai-budget.js';
import { BUDGET_THRESHOLDS, COUNTRY_NAMES, SUB_REGIONS } from '@voyage-matcher/shared';
import type { ExtractedIntent } from '@voyage-matcher/shared';

/**
 * Extract travel intent from natural language query.
 * 
 * Priority order for AI processing:
 * 1. Hosted LLM API (OpenAI-compatible) - if LLM_API_KEY is configured
 * 2. Local Ollama instance - if available
 * 3. Fallback to keyword-based extraction
 * 
 * This ensures the best available AI is used while maintaining
 * reliability through graceful degradation.
 */
export async function extractIntent(query: string): Promise<ExtractedIntent> {
  // Rules first: instant, free, and enough for most travel searches.
  // The AI is only consulted when the rules found nothing concrete.
  const ruleIntent = fallbackExtraction(query);
  if (isUsefulIntent(ruleIntent)) return ruleIntent;

  // Track which method was used for telemetry
  let methodUsed: 'hosted-llm' | 'ollama' | 'fallback' = 'fallback';

  // Try 1: Hosted LLM API (OpenAI-compatible)
  // Over the daily cap, skip the paid API and use the free fallbacks below.
  if (llmClient.isConfigured() && consumeServerAICall()) {
    try {
      const prompt = INTENT_EXTRACTION_PROMPT.replace('{query}', query);
      
      const response = await llmClient.chat([
        { role: 'system', content: 'You are a precise intent extraction engine. Return only valid JSON.' },
        { role: 'user', content: prompt }
      ], {
        temperature: 0.2,
        max_tokens: 500,
        response_format: { type: 'json_object' },
      });

      const parsed = JSON.parse(response);
      const validated = intentSchema.parse(parsed);

      methodUsed = 'hosted-llm';
      const normalized = { ...applyIntentHints(validated as ExtractedIntent, query), source: 'ai' as const };
      logger.info({ 
        msg: 'Intent extracted via hosted LLM API',
        method: methodUsed,
        query: query.slice(0, 50),
        budget: normalized.budget,
        temp_pref: normalized.temp_pref,
        month: normalized.month,
        trip_styles_count: normalized.trip_styles?.length || 0
      });

      return normalized;
    } catch (error) {
      logger.warn({ 
        error, 
        query 
      }, 'Hosted LLM intent extraction failed, trying Ollama');
    }
  }

  // Try 2: Local Ollama instance
  try {
    const isOllamaAvailable = await ollamaClient.isAvailable();
    
    if (isOllamaAvailable) {
      const prompt = INTENT_EXTRACTION_PROMPT.replace('{query}', query);
      
      const response = await ollamaClient.chat([
        { role: 'user', content: prompt }
      ], {
        temperature: 0.2,
        max_tokens: 500,
      });

      const parsed = JSON.parse(response);
      const validated = intentSchema.parse(parsed);

      methodUsed = 'ollama';
      const normalized = { ...applyIntentHints(validated as ExtractedIntent, query), source: 'ai' as const };
      logger.info({ 
        msg: 'Intent extracted via Ollama',
        method: methodUsed,
        query: query.slice(0, 50),
        budget: normalized.budget,
        temp_pref: normalized.temp_pref,
        month: normalized.month,
        trip_styles_count: normalized.trip_styles?.length || 0
      });

      return normalized;
    } else {
      logger.warn('Ollama not available, using fallback extraction');
    }
  } catch (error) {
    logger.warn({ 
      error, 
      query 
    }, 'Ollama intent extraction failed, using fallback');
  }

  // Nothing better available: the rule-based result stands.
  methodUsed = 'fallback';
  return ruleIntent;
}

/**
 * Generate AI-powered chat response for destination queries
 * 
 * Uses the global system prompt and hosted LLM API if available,
 * with fallback to keyword-based responses
 */
export async function generateChatResponse(
  userMessage: string,
  context?: {
    currentDestination?: string;
    previousDestinations?: string[];
  }
): Promise<{ response: string; usedAI: boolean }> {
  // Try hosted LLM first
  if (llmClient.isConfigured()) {
    try {
      let systemPrompt = GLOBAL_SYSTEM_PROMPT;
      
      if (context?.currentDestination) {
        systemPrompt += `\n\nThe user is asking about ${context.currentDestination}. Tailor your response specifically to this destination.`;
      }

      const response = await llmClient.chat([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ], {
        temperature: 0.7,
        max_tokens: 800,
      });

      logger.info({ 
        msg: 'Chat response generated via hosted LLM',
        destination: context?.currentDestination,
        messageLength: userMessage.length
      });

      return { response, usedAI: true };
    } catch (error) {
      logger.warn({ error }, 'Hosted LLM chat failed');
    }
  }

  // Fallback: Generate a simple response
  const fallbackResponse = generateFallbackChatResponse(userMessage, context);
  return { response: fallbackResponse, usedAI: false };
}

/**
 * Generate a simple fallback response when AI is unavailable
 */
function generateFallbackChatResponse(
  userMessage: string,
  context?: { currentDestination?: string }
): string {
  const destination = context?.currentDestination;
  
  if (destination) {
    return `I'd be happy to help you learn more about ${destination}! However, our AI assistant is currently offline. 

In the meantime, you can:
- Browse the destination details above for weather, cost, and safety information
- Check out similar destinations in our database
- Try your search again in a few minutes when AI services are restored

Is there something specific about ${destination} you'd like to know? I'll do my best to assist with the information available.`;
  }

  return `Thanks for your message! Our AI travel assistant is currently offline, but you can still:

- Use the search bar to find destinations by describing your ideal trip
- Browse destinations by continent in our explorer
- Check back soon when AI services are restored

How else can I help you plan your travels?`;
}

// Maps user-facing synonyms → canonical VIBE_TAGS
const SYNONYM_MAP: Record<string, string[]> = {
  ski: ['winter-sports', 'mountain', 'adventure'],
  skiing: ['winter-sports', 'mountain', 'adventure'],
  snowboard: ['winter-sports', 'mountain', 'adventure'],
  snowboarding: ['winter-sports', 'mountain', 'adventure'],
  snow: ['winter-sports', 'mountain'],
  winter: ['winter-sports'],
  wonderland: ['nature'],
  hike: ['adventure', 'mountain', 'nature'],
  hiking: ['adventure', 'mountain', 'nature'],
  trek: ['adventure', 'mountain', 'nature'],
  trekking: ['adventure', 'mountain', 'nature'],
  surf: ['beach', 'adventure'],
  surfing: ['beach', 'adventure'],
  scuba: ['beach', 'adventure', 'nature'],
  diving: ['beach', 'adventure', 'nature'],
  yoga: ['spiritual', 'relaxation'],
  meditation: ['spiritual', 'relaxation'],
  temple: ['historical', 'cultural', 'spiritual'],
  temples: ['historical', 'cultural', 'spiritual'],
  ruins: ['historical', 'cultural'],
  museum: ['historical', 'cultural'],
  museums: ['historical', 'cultural'],
  cuisine: ['foodie'],
  food: ['foodie'],
  dining: ['foodie'],
  restaurant: ['foodie'],
  club: ['nightlife', 'party'],
  clubbing: ['nightlife', 'party'],
  bars: ['nightlife', 'party'],
  dancing: ['nightlife', 'party'],
  wildlife: ['nature', 'eco-friendly'],
  safari: ['nature', 'adventure'],
  jungle: ['nature', 'adventure', 'eco-friendly'],
  rainforest: ['nature', 'eco-friendly'],
  city: ['urban'],
  metropolitan: ['urban'],
  cosmopolitan: ['urban'],
  kids: ['family-friendly'],
  children: ['family-friendly'],
  family: ['family-friendly'],
  romantic: ['romantic'],
  honeymoon: ['romantic', 'luxury'],
  adventure: ['adventure'],
  beach: ['beach'],
  mountain: ['mountain'],
  mountains: ['mountain'],
  alpine: ['mountain', 'winter-sports'],
  backpack: ['backpacker'],
  backpacking: ['backpacker'],
  art: ['artsy', 'cultural'],
  gallery: ['artsy', 'cultural'],
  luxury: ['luxury'],
  spa: ['luxury', 'relaxation'],
  relax: ['relaxation'],
  relaxing: ['relaxation'],
  peaceful: ['relaxation', 'nature'],
  offbeat: ['off-the-beaten-path'],
  hidden: ['off-the-beaten-path'],
  undiscovered: ['off-the-beaten-path'],
  eco: ['eco-friendly', 'nature'],
  sustainable: ['eco-friendly'],
  nature: ['nature'],
  nightlife: ['nightlife'],
  culture: ['cultural'],
  cultural: ['cultural'],
  historical: ['historical'],
  spiritual: ['spiritual'],
  party: ['party'],
  foodie: ['foodie'],
  artsy: ['artsy'],
  urban: ['urban'],
  island: ['beach', 'relaxation'],
  coast: ['beach'],
  coastal: ['beach'],
  seaside: ['beach'],
  snorkel: ['beach', 'nature', 'adventure'],
  snorkeling: ['beach', 'nature', 'adventure'],
  sun: ['beach', 'relaxation'],
  sunshine: ['beach', 'relaxation'],
  tropical: ['beach'],
  wine: ['foodie', 'romantic'],
  vineyard: ['foodie', 'romantic'],
  market: ['foodie', 'cultural'],
  shopping: ['urban'],
  architecture: ['historical', 'cultural', 'artsy'],
  castle: ['historical'],
  medieval: ['historical'],
  ancient: ['historical', 'cultural'],
  history: ['historical'],
  heritage: ['historical', 'cultural'],
  festival: ['party', 'cultural'],
  music: ['nightlife', 'cultural'],
  lake: ['nature', 'relaxation'],
  volcano: ['adventure', 'nature'],
  desert: ['adventure', 'off-the-beaten-path'],
  outdoors: ['adventure', 'nature'],
  outdoor: ['adventure', 'nature'],
  kayak: ['adventure', 'nature'],
  kayaking: ['adventure', 'nature'],
  camping: ['nature', 'adventure'],
  animal: ['nature', 'eco-friendly'],
  couple: ['romantic'],
  couples: ['romantic'],
  solo: ['backpacker', 'adventure'],
  quiet: ['relaxation'],
  chill: ['relaxation'],
  retreat: ['relaxation', 'spiritual'],
  wellness: ['relaxation', 'spiritual'],
  remote: ['off-the-beaten-path', 'nature'],
  authentic: ['cultural', 'off-the-beaten-path'],
  lively: ['nightlife', 'urban'],
  vibrant: ['nightlife', 'urban', 'cultural'],
};

// Region terms map to the continent names stored on destinations, so the
// region filter in matching.service can actually find them.
const REGION_TERMS: Array<[pattern: string, region: string]> = [
  ['europe|european', 'europe'],
  ['asia|asian', 'asia'],
  ['africa|african', 'africa'],
  ['north america|north american', 'north america'],
  ['south america|south american|latin america|latin american', 'south america'],
  ['oceania|australia|australian|new zealand', 'oceania'],
];

// "us" is deliberately excluded: it is far more often the pronoun ("take us somewhere warm").
const COUNTRY_ALIASES: Record<string, string> = {
  canada: 'canada',
  canadian: 'canada',
  usa: 'united states',
  'united states': 'united states',
  america: 'united states',
  american: 'united states',
  uk: 'united kingdom',
  'united kingdom': 'united kingdom',
  britain: 'united kingdom',
  british: 'united kingdom',
  england: 'united kingdom',
  japan: 'japan',
  japanese: 'japan',
  italy: 'italy',
  italian: 'italy',
  france: 'france',
  french: 'france',
  germany: 'germany',
  german: 'germany',
  spain: 'spain',
  spanish: 'spain',
  mexico: 'mexico',
  mexican: 'mexico',
  switzerland: 'switzerland',
  swiss: 'switzerland',
};

/**
 * True when `pattern` (a word or `a|b` alternation) appears as a whole word.
 * Prevents substring false positives such as "museums" → "us", "photo" → "hot",
 * "midnight" → "mid" or "skin" → "ski".
 */
export function hasWord(text: string, pattern: string): boolean {
  const alternatives = pattern
    .split('|')
    .map((term) => term.trim().replace(/[.*+?^${}()[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return new RegExp(`\\b(?:${alternatives.join('|')})\\b`, 'i').test(text);
}

// Longest names first so "southeast asia" wins over "asia".
const SUB_REGION_KEYS = Object.keys(SUB_REGIONS).sort((a, b) => b.length - a.length);

export function inferRegionPreference(queryLower: string): string | null {
  // Sub-regions first ("Southeast Asia" is narrower than "Asia"), then continents,
  // so "South American beaches" is not read as the United States.
  const subRegion = SUB_REGION_KEYS.find((key) => hasWord(queryLower, key));
  if (subRegion) return subRegion;

  const regionMatch = REGION_TERMS.find(([pattern]) => hasWord(queryLower, pattern));
  if (regionMatch) return regionMatch[1];

  const countryMatch = Object.entries(COUNTRY_ALIASES).find(([token]) =>
    hasWord(queryLower, token),
  );
  if (countryMatch) return countryMatch[1];

  const countryName = COUNTRY_NAMES.find((name) => hasWord(queryLower, name.toLowerCase()));
  return countryName ? countryName.toLowerCase() : null;
}

function applyIntentHints(intent: ExtractedIntent, query: string): ExtractedIntent {
  const lower = query.toLowerCase();
  const tripStyleSet = new Set(intent.trip_styles);

  if (hasWord(lower, 'culture|cultural')) {
    tripStyleSet.add('cultural');
  }

  if (hasWord(lower, 'ski|skiing|snowboard|snowboarding')) {
    tripStyleSet.add('winter-sports');
    tripStyleSet.add('mountain');
    tripStyleSet.add('adventure');
  }

  return {
    ...intent,
    trip_styles: Array.from(tripStyleSet),
    region_pref: intent.region_pref || inferRegionPreference(lower),
  };
}

const MONTH_PATTERNS = [
  'january|jan',
  'february|feb',
  'march',
  'april|apr',
  // "may" alone is usually the verb ("I may go"), so require a travel context.
  'in may|may trip|may vacation|may holiday|may break',
  'june',
  'july',
  'august|aug',
  'september|sept|sep',
  'october|oct',
  'november|nov',
  'december|dec',
];

// Northern-hemisphere seasons map to a representative month for weather scoring.
const SEASONS: Array<[pattern: string, month: number]> = [
  ['spring|springtime', 4],
  ['summer|summertime', 7],
  ['autumn|fall', 10],
  ['winter|wintertime|christmas', 1],
];

/** "under $100/day", "$80 a day", "max 150 per day", "below 60 dollars" → budget tier. */
export function budgetFromPrice(lower: string): ExtractedIntent['budget'] {
  const match =
    lower.match(/(?:under|below|less than|max(?:imum)?|up to|no more than|<)\s*\$?\s*(\d{2,5})/) ??
    lower.match(/\$\s*(\d{2,5})\s*(?:\/|a|per)\s*(?:day|night)/) ??
    lower.match(/(\d{2,5})\s*(?:\$|dollars|usd)\s*(?:\/|a|per)?\s*(?:day|night)?/);
  if (!match) return null;
  const perDay = Number(match[1]);
  if (perDay <= BUDGET_THRESHOLDS.budget + 10) return 'budget';
  if (perDay <= BUDGET_THRESHOLDS.mid + 10) return 'mid';
  return 'luxury';
}

const NUMBER_WORDS: Record<string, number> = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10 };

/** "a week" → 7, "two weeks" → 14, "10 days" → 10, "weekend" → 3. */
export function durationFromQuery(lower: string): number | null {
  const weeks = lower.match(/\b(\d+|a|one|two|three|four)\s+weeks?\b/);
  if (weeks) return (Number(weeks[1]) || NUMBER_WORDS[weeks[1]]) * 7;
  const days = lower.match(/\b(\d+|three|four|five|six|ten)\s*(?:-\s*)?days?\b/);
  if (days) return Number(days[1]) || NUMBER_WORDS[days[1]];
  if (hasWord(lower, 'weekend|long weekend')) return 3;
  return null;
}

/** True when the rule-based parser understood something concrete in the query. */
export function isUsefulIntent(intent: ExtractedIntent): boolean {
  return !!(
    intent.budget ||
    intent.temp_pref ||
    intent.month ||
    intent.region_pref ||
    intent.trip_styles.length > 0
  );
}

/**
 * Keyword-based fallback extraction when AI is unavailable.
 * Fast, reliable, and works offline.
 */
export function fallbackExtraction(query: string): ExtractedIntent {
  const lower = query.toLowerCase();

  const budget = budgetFromPrice(lower) ?? (hasWord(lower, 'cheap|budget|affordable|inexpensive')
    ? 'budget'
    : hasWord(lower, 'luxury|luxurious|expensive|upscale')
      ? 'luxury'
      : hasWord(lower, 'moderate|mid|mid-range|midrange')
        ? 'mid'
        : null);

  const temp_pref = hasWord(lower, 'hot|scorching')
    ? 'hot'
    : hasWord(lower, 'warm|tropical|sunny|sun|sunshine')
      ? 'warm'
      : hasWord(lower, 'cold|snow|snowy|winter|ski|skiing')
        ? 'cold'
        : hasWord(lower, 'mild|temperate')
          ? 'mild'
          : null;

  const monthIndex = MONTH_PATTERNS.findIndex((pattern) => hasWord(lower, pattern));
  const season = SEASONS.find(([pattern]) => hasWord(lower, pattern));
  const month = monthIndex >= 0 ? monthIndex + 1 : (season?.[1] ?? null);

  // Build trip_styles from synonym map
  const tagSet = new Set<string>();
  const words = lower.split(/\W+/);
  for (const word of words) {
    // Plurals map like singulars: "beaches" → "beach", "islands" → "island".
    const mapped =
      SYNONYM_MAP[word] ??
      SYNONYM_MAP[word.replace(/es$/, '')] ??
      SYNONYM_MAP[word.replace(/s$/, '')];
    if (mapped) {
      mapped.forEach((tag) => tagSet.add(tag));
    }
  }
  const trip_styles = Array.from(tagSet);

  const region_pref = inferRegionPreference(lower);

  logger.info({
    msg: 'Intent extracted via fallback',
    query: query.slice(0, 50),
    budget,
    temp_pref,
    month,
    trip_styles_count: trip_styles.length,
    region_pref
  });

  return applyIntentHints({
    budget,
    temp_pref,
    month,
    trip_styles,
    safety_priority: hasWord(lower, 'safe|safer|safest|safety|secure') ? 'high' : 'medium',
    duration_days: durationFromQuery(lower),
    region_pref,
    vibe_description: query,
    source: 'rules',
  }, query);
}
