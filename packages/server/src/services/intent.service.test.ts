import { test } from 'node:test';
import assert from 'node:assert/strict';

// The modules below read env at import time; no database is touched by these tests.
process.env.DATABASE_URL ??= 'postgresql://test@localhost:1/test';
const { fallbackExtraction, hasWord, inferRegionPreference } = await import('./intent.service.js');
const { computeCompositeScore } = await import('../utils/scoring.js');

test('words inside other words do not trigger a region', () => {
  for (const query of [
    'museums and art galleries',
    'beach trip in august',
    'luxurious spa weekend',
    'take us somewhere warm',
  ]) {
    assert.equal(inferRegionPreference(query), null, query);
  }
});

test('real regions and countries are still detected', () => {
  assert.equal(inferRegionPreference('cultural european city break'), 'europe');
  assert.equal(inferRegionPreference('south american beaches'), 'south america');
  assert.equal(inferRegionPreference('road trip across the usa'), 'united states');
  assert.equal(inferRegionPreference('skiing in japan'), 'japan');
});

test('keyword substrings do not set weather, budget or month', () => {
  const intent = fallbackExtraction('photography tour with midnight views, I may go');
  assert.equal(intent.temp_pref, null);
  assert.equal(intent.budget, null);
  assert.equal(intent.month, null);
  assert.equal(intent.region_pref, null);
});

test('whole keywords are still detected', () => {
  const intent = fallbackExtraction('cheap hot beach trip in May, somewhere safe');
  assert.equal(intent.budget, 'budget');
  assert.equal(intent.temp_pref, 'hot');
  assert.equal(intent.month, 5);
  assert.equal(intent.safety_priority, 'high');
  assert.ok(intent.trip_styles.includes('beach'));
});

test('skin care does not become a ski trip', () => {
  assert.equal(hasWord('skin care retreat', 'ski'), false);
  assert.ok(!fallbackExtraction('skin care retreat').trip_styles.includes('winter-sports'));
});

test('safety priority changes how much safety counts', () => {
  const unsafeButPerfect = { weather: 1, budget: 1, safety: 0.2, vibe: 1 };
  const safeButAverage = { weather: 0.6, budget: 0.6, safety: 1, vibe: 0.6 };

  // With normal priority the perfect-but-unsafe place wins...
  assert.ok(
    computeCompositeScore(unsafeButPerfect, 'medium') > computeCompositeScore(safeButAverage, 'medium'),
  );
  // ...but when the user asks for safety, the safe place ranks higher.
  assert.ok(
    computeCompositeScore(safeButAverage, 'high') > computeCompositeScore(unsafeButPerfect, 'high'),
  );
});

test('composite score stays between 0 and 1', () => {
  for (const priority of ['low', 'medium', 'high'] as const) {
    assert.equal(computeCompositeScore({ weather: 1, budget: 1, safety: 1, vibe: 1 }, priority), 1);
    assert.equal(computeCompositeScore({ weather: 0, budget: 0, safety: 0, vibe: 0 }, priority), 0);
  }
});
