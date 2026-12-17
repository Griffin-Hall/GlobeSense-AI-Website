#!/usr/bin/env node
/**
 * generate-city-guides.mjs
 *
 * One-off: writes short guides (top attractions, local food, hidden gems) for every
 * destination into packages/server/prisma/seed-data/city-guides.json, so the site can
 * answer the city assistant's quick questions without calling an AI at runtime.
 *
 * Usage: OPENAI_API_KEY=... node scripts/generate-city-guides.mjs [--model gpt-4.1-mini] [--force] [--limit N]
 * Resumable: cities already in the output file are skipped unless --force is given.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const seedDir = join(root, 'packages/server/prisma/seed-data');
const outPath = join(seedDir, 'city-guides.json');

const args = process.argv.slice(2);
const model = args.includes('--model') ? args[args.indexOf('--model') + 1] : 'gpt-4.1-mini';
const force = args.includes('--force');
const limit = args.includes('--limit') ? Number(args[args.indexOf('--limit') + 1]) : Infinity;
const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
  console.error('Set OPENAI_API_KEY');
  process.exit(1);
}

const destinations = JSON.parse(readFileSync(join(seedDir, 'destinations.json'), 'utf8'));
const guides = existsSync(outPath) && !force ? JSON.parse(readFileSync(outPath, 'utf8')) : {};

const SYSTEM = `You write short, accurate travel guide snippets. Only include real, well-known places and dishes that you are confident exist in the given city or its immediate surroundings. Never invent names. Return JSON only.`;

function prompt(d) {
  return `City: ${d.city}, ${d.country} (${d.continent}). Tags: ${d.tags.join(', ')}.
Return JSON exactly in this shape:
{
  "attractions": [{"name": "...", "why": "one sentence"}],   // 5 must-see sights
  "food": [{"name": "...", "why": "one sentence"}],          // 5 local dishes or drinks to try
  "hiddenGems": [{"name": "...", "why": "one sentence"}]     // 3 lesser-known spots or experiences
}
Keep each "why" under 25 words.`;
}

function valid(g) {
  const list = (a, n) =>
    Array.isArray(a) && a.length >= n && a.every((x) => typeof x?.name === 'string' && typeof x?.why === 'string');
  return g && list(g.attractions, 3) && list(g.food, 3) && list(g.hiddenGems, 2);
}

async function generate(d) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 900,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: prompt(d) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const guide = JSON.parse(data.choices[0].message.content);
  if (!valid(guide)) throw new Error('Response did not match the expected shape');
  return { guide, usage: data.usage };
}

let tokensIn = 0;
let tokensOut = 0;
const todo = destinations
  .filter((d) => force || !guides[`${d.city}|${d.country}`])
  .slice(0, limit);
console.log(`${todo.length} of ${destinations.length} cities to generate with ${model}`);

const CONCURRENCY = 6;
let next = 0;
let failed = 0;
async function worker() {
  while (next < todo.length) {
    const d = todo[next++];
    const key = `${d.city}|${d.country}`;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { guide, usage } = await generate(d);
        guides[key] = { ...guide, model, generatedAt: new Date().toISOString().slice(0, 10) };
        tokensIn += usage?.prompt_tokens ?? 0;
        tokensOut += usage?.completion_tokens ?? 0;
        break;
      } catch (err) {
        if (attempt === 3) {
          failed++;
          console.error(`✗ ${key}: ${err.message}`);
        } else {
          await new Promise((r) => setTimeout(r, 2000 * attempt));
        }
      }
    }
    if (Object.keys(guides).length % 25 === 0) writeFileSync(outPath, JSON.stringify(guides, null, 2) + '\n');
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
const sorted = Object.fromEntries(Object.entries(guides).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(outPath, JSON.stringify(sorted, null, 2) + '\n');
console.log(
  `Done: ${Object.keys(sorted).length} guides, ${failed} failed. Tokens: ${tokensIn} in / ${tokensOut} out`,
);
