import { findAndRankDestinations } from './matching.service.js';
import { prisma } from '../config/database.js';
import { logger } from '../utils/logger.js';
import type { User, UserPreferences } from '@prisma/client';
import type { ExtractedIntent, SearchResponse } from '@voyage-matcher/shared';

/**
 * Fills gaps in the extracted intent with the user's saved preferences.
 * Anything the query states explicitly always wins.
 */
export function applyUserPreferences(
  intent: ExtractedIntent,
  prefs: Pick<UserPreferences, 'budgetLevel' | 'tempPreference' | 'safetyPriority' | 'preferredVibes'> | null,
): ExtractedIntent {
  if (!prefs) return intent;
  return {
    ...intent,
    budget: intent.budget ?? (prefs.budgetLevel as ExtractedIntent['budget']),
    temp_pref: intent.temp_pref ?? (prefs.tempPreference as ExtractedIntent['temp_pref']),
    // 'medium' is the default when the query says nothing about safety.
    safety_priority:
      intent.safety_priority === 'medium' && prefs.safetyPriority
        ? (prefs.safetyPriority as ExtractedIntent['safety_priority'])
        : intent.safety_priority,
    trip_styles: intent.trip_styles.length > 0 ? intent.trip_styles : prefs.preferredVibes,
  };
}

/** Ranks destinations for an extracted intent; for signed-in users, applies and records history. */
export async function searchWithIntent(
  query: string,
  extracted: ExtractedIntent,
  user?: User | null,
): Promise<SearchResponse> {
  const prefs = user
    ? await prisma.userPreferences.findUnique({ where: { userId: user.id } })
    : null;
  const intent = applyUserPreferences(extracted, prefs);
  logger.info({ intent, personalised: !!prefs }, 'Ranking destinations');

  const { results, totalCandidates } = await findAndRankDestinations(intent);

  if (user) {
    try {
      await prisma.searchHistory.create({
        data: {
          userId: user.id,
          query,
          extractedIntent: intent as any,
          resultsCount: results.length,
        },
      });
    } catch (error) {
      logger.warn({ error }, 'Failed to save search history');
    }
  }

  return { query, intent, results, totalCandidates };
}
