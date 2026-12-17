export interface MonthWeather {
  month: number; // 1-12
  avgTempC: number;
  avgRainfallMm: number;
  sunshineHours: number; // average hours per day
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 0-1 sightseeing comfort for one month: mild warmth, little rain, plenty of sun. */
export function monthComfortScore(w: MonthWeather): number {
  const t = w.avgTempC;
  const temp = t >= 18 && t <= 27 ? 1 : Math.max(0, 1 - (t < 18 ? 18 - t : t - 27) * 0.07);
  const rain = w.avgRainfallMm <= 50 ? 1 : Math.max(0, 1 - (w.avgRainfallMm - 50) / 250);
  const sun = Math.min(1, w.sunshineHours / 8);
  // Heavy rain (e.g. monsoon) spoils a month however warm it is, so it scales the rest.
  return (0.65 * temp + 0.35 * sun) * (0.4 + 0.6 * rain);
}

export interface BestTime {
  /** Months to aim for, in calendar order. */
  bestMonths: number[];
  /** Months to avoid (clearly the worst), in calendar order. May be empty. */
  avoidMonths: number[];
  /** Comfort score per month, index 0 = January. */
  scores: number[];
}

/** Picks the most comfortable months from monthly weather. */
export function bestTimeToVisit(weather: MonthWeather[]): BestTime {
  const scores = Array.from({ length: 12 }, (_, i) => {
    const w = weather.find((m) => m.month === i + 1);
    return w ? monthComfortScore(w) : 0;
  });
  const ranked = scores.map((score, i) => ({ month: i + 1, score })).sort((a, b) => b.score - a.score);
  const top = ranked[0].score;

  const bestMonths = ranked
    .filter((m, i) => i < 3 || (i < 5 && m.score >= top - 0.03))
    .filter((m) => m.score >= top - 0.12)
    .map((m) => m.month)
    .sort((a, b) => a - b);

  const avoidMonths = ranked
    .slice(-3)
    .filter((m) => m.score < 0.65 && m.score < top - 0.25)
    .map((m) => m.month)
    .sort((a, b) => a - b);

  return { bestMonths, avoidMonths, scores };
}

/** [4,5,6,9] → "Apr–Jun, Sep"; wraps over the year end ([11,12,1] → "Nov–Jan"). */
export function formatMonthRanges(months: number[]): string {
  if (months.length === 0) return '';
  const set = new Set(months);
  if (set.size === 12) return 'all year';
  // Start each run at a month whose previous month is not included.
  const starts = [...set].filter((m) => !set.has(m === 1 ? 12 : m - 1)).sort((a, b) => a - b);
  return starts
    .map((start) => {
      let end = start;
      while (set.has(end === 12 ? 1 : end + 1) && (end === 12 ? 1 : end + 1) !== start) end = end === 12 ? 1 : end + 1;
      return end === start ? MONTH_SHORT[start - 1] : `${MONTH_SHORT[start - 1]}–${MONTH_SHORT[end - 1]}`;
    })
    .join(', ');
}
