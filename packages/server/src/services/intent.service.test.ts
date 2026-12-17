import { test } from 'node:test';
import assert from 'node:assert/strict';

// The modules below read env at import time; no database is touched by these tests.
process.env.DATABASE_URL ??= 'postgresql://test@localhost:1/test';
const { fallbackExtraction, hasWord, inferRegionPreference, isUsefulIntent } = await import('./intent.service.js');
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

test('prices per day set the budget tier', () => {
  assert.equal(fallbackExtraction('warm beach under $100/day in july').budget, 'mid');
  assert.equal(fallbackExtraction('city break, $45 a day max').budget, 'budget');
  assert.equal(fallbackExtraction('spa resort up to 400 dollars per night').budget, 'luxury');
});

test('seasons set a month and trip lengths set a duration', () => {
  assert.equal(fallbackExtraction('cultural city break in autumn').month, 10);
  assert.equal(fallbackExtraction('beach holiday this summer').month, 7);
  assert.equal(fallbackExtraction('a week of hiking').duration_days, 7);
  assert.equal(fallbackExtraction('two weeks backpacking').duration_days, 14);
  assert.equal(fallbackExtraction('10 days in the mountains').duration_days, 10);
});

test('sub-regions and any listed country are detected', () => {
  assert.equal(inferRegionPreference('backpacking in southeast asia'), 'southeast asia');
  assert.equal(inferRegionPreference('caribbean beaches in winter'), 'caribbean');
  assert.equal(inferRegionPreference('scandinavia road trip'), 'scandinavia');
  assert.equal(inferRegionPreference('trekking in nepal'), 'nepal');
  assert.equal(inferRegionPreference('safari in kenya'), 'kenya');
});

test('plurals and new synonyms map to vibes', () => {
  const styles = fallbackExtraction('islands with beaches, snorkeling and wine').trip_styles;
  for (const tag of ['beach', 'foodie', 'nature']) assert.ok(styles.includes(tag), tag);
});

test('the example searches on the home page are all understood without AI', () => {
  for (const q of [
    'Warm beach vacation under $100/day in July',
    'Cultural European city break in autumn',
    'Romantic getaway with great food and history',
    'Adventure trip with hiking and nature on a budget',
    'Safe family-friendly destination with warm weather',
    'Off-the-beaten-path backpacking in Southeast Asia',
  ]) {
    assert.ok(isUsefulIntent(fallbackExtraction(q)), q);
  }
});
