import { prisma } from '../config/database.js';
import { NotFoundError } from '../utils/errors.js';
import type { Prisma } from '@prisma/client';
import { monthComfortScore } from '@voyage-matcher/shared';

const DESTINATION_INCLUDE = {
  weather: true,
  costs: true,
  safety: true,
  tags: true,
} as const;

/** Lightweight include for list/card views — skips weather (12 rows per destination) */
const DESTINATION_LIST_INCLUDE = {
  costs: { select: { dailyBudgetMid: true } },
  safety: { select: { safetyScore: true } },
  tags: { select: { tag: true } },
} as const;

export async function getDestinations(options: {
  page: number;
  limit: number;
  continent?: string;
  budget?: 'budget' | 'mid' | 'luxury';
  search?: string;
}) {
  const { page, limit, continent, budget, search } = options;
  const skip = (page - 1) * limit;

  const where: Prisma.DestinationWhereInput = {};

  if (continent) {
    where.continent = { equals: continent, mode: 'insensitive' };
  }

  if (search) {
    where.OR = [
      { city: { contains: search, mode: 'insensitive' } },
      { country: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (budget) {
    const thresholds = { budget: 50, mid: 150, luxury: 99999 };
    where.costs = { dailyBudgetMid: { lte: thresholds[budget] } };
  }

  const [destinations, total] = await Promise.all([
    prisma.destination.findMany({
      where,
      include: DESTINATION_LIST_INCLUDE,
      omit: { guide: true },
      skip,
      take: limit,
      orderBy: { city: 'asc' },
    }),
    prisma.destination.count({ where }),
  ]);

  return {
    data: destinations,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getDestinationById(id: string) {
  const destination = await prisma.destination.findUnique({
    where: { id },
    include: DESTINATION_INCLUDE,
  });

  if (!destination) {
    throw new NotFoundError('Destination');
  }

  return destination;
}

export async function getFeaturedDestinations(limit = 6) {
  return prisma.destination.findMany({
    include: DESTINATION_LIST_INCLUDE,
    omit: { guide: true },
    take: limit,
    orderBy: { safety: { safetyScore: 'desc' } },
  });
}

/** Average absolute difference in monthly temperature, in °C. */
function climateDistance(a: { month: number; avgTempC: number }[], b: { month: number; avgTempC: number }[]) {
  let total = 0;
  let n = 0;
  for (const wa of a) {
    const wb = b.find((w) => w.month === wa.month);
    if (wb) {
      total += Math.abs(wa.avgTempC - wb.avgTempC);
      n++;
    }
  }
  return n ? total / n : 15;
}

/** Destinations most like this one: shared vibes first, then similar climate and cost. */
export async function getSimilarDestinations(id: string, limit = 4) {
  const all = await prisma.destination.findMany({
    include: { tags: true, weather: true, costs: true, safety: { select: { safetyScore: true } } },
    omit: { guide: true },
  });
  const target = all.find((d) => d.id === id);
  if (!target) throw new NotFoundError('Destination');

  const targetTags = new Set(target.tags.map((t) => t.tag));
  const targetCost = target.costs?.dailyBudgetMid ?? 100;

  const scored = all
    .filter((d) => d.id !== id)
    .map((d) => {
      const tags = new Set(d.tags.map((t) => t.tag));
      const shared = [...tags].filter((t) => targetTags.has(t)).length;
      const vibe = shared / (new Set([...tags, ...targetTags]).size || 1);
      const climate = Math.max(0, 1 - climateDistance(target.weather, d.weather) / 15);
      const cost = Math.max(0, 1 - Math.abs(Math.log((d.costs?.dailyBudgetMid ?? 100) / targetCost)));
      return { d, score: 0.6 * vibe + 0.25 * climate + 0.15 * cost };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map(({ d }) => ({
    ...d,
    weather: undefined,
    costs: d.costs ? { dailyBudgetMid: d.costs.dailyBudgetMid } : null,
    tags: d.tags.map((t) => ({ tag: t.tag })),
  }));
}

/** Most comfortable destinations for a month, optionally limited to one vibe tag. */
export async function getBestInMonth(month: number, tag?: string, limit = 24) {
  const all = await prisma.destination.findMany({
    where: tag ? { tags: { some: { tag } } } : undefined,
    include: {
      weather: { where: { month } },
      costs: { select: { dailyBudgetMid: true } },
      safety: { select: { safetyScore: true } },
      tags: { select: { tag: true } },
    },
    omit: { guide: true },
  });

  return all
    .filter((d) => d.weather.length === 1)
    .map((d) => {
      const w = d.weather[0];
      return { d, w, score: monthComfortScore(w) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ d, w, score }) => ({
      ...d,
      weather: undefined,
      monthWeather: { avgTempC: w.avgTempC, avgRainfallMm: w.avgRainfallMm, sunshineHours: w.sunshineHours },
      comfortScore: score,
    }));
}
