export const CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Oceania',
] as const;

export type Continent = (typeof CONTINENTS)[number];

/**
 * Sub-regions people search for, mapped to the countries in our destination data.
 * Keys are lowercase search phrases; region_pref may hold one of these keys.
 */
export const SUB_REGIONS: Record<string, string[]> = {
  'southeast asia': ['Cambodia', 'Indonesia', 'Laos', 'Malaysia', 'Myanmar', 'Philippines', 'Singapore', 'Thailand', 'Vietnam'],
  'east asia': ['China', 'Japan', 'Mongolia', 'South Korea', 'Taiwan'],
  'south asia': ['Bhutan', 'India', 'Maldives', 'Nepal', 'Sri Lanka'],
  'central asia': ['Kazakhstan', 'Kyrgyzstan', 'Uzbekistan'],
  'middle east': ['Israel', 'Jordan', 'Oman', 'UAE', 'Turkey', 'Egypt'],
  caucasus: ['Azerbaijan', 'Georgia'],
  scandinavia: ['Denmark', 'Norway', 'Sweden', 'Finland', 'Iceland'],
  nordic: ['Denmark', 'Norway', 'Sweden', 'Finland', 'Iceland'],
  mediterranean: ['Spain', 'France', 'Italy', 'Greece', 'Croatia', 'Turkey', 'Portugal', 'Morocco', 'Tunisia', 'Egypt', 'Israel'],
  'western europe': ['Belgium', 'France', 'Germany', 'Ireland', 'Netherlands', 'Switzerland', 'Austria', 'United Kingdom', 'Portugal', 'Spain'],
  'eastern europe': ['Czech Republic', 'Hungary', 'Poland'],
  balkans: ['Croatia', 'Greece'],
  caribbean: ['Bahamas', 'Bermuda', 'Cuba', 'Jamaica', 'Puerto Rico'],
  'central america': ['Belize', 'Costa Rica', 'Guatemala', 'Honduras'],
  'latin america': ['Mexico', 'Belize', 'Costa Rica', 'Guatemala', 'Honduras', 'Cuba', 'Argentina', 'Bolivia', 'Brazil', 'Chile', 'Colombia', 'Ecuador', 'Peru', 'Uruguay'],
  patagonia: ['Argentina', 'Chile'],
  'north africa': ['Egypt', 'Morocco', 'Tunisia'],
  'east africa': ['Ethiopia', 'Kenya', 'Rwanda', 'Tanzania', 'Uganda'],
  'west africa': ['Burkina Faso', 'Ghana', 'Senegal'],
  'southern africa': ['Angola', 'Mozambique', 'Namibia', 'South Africa', 'Zambia', 'Zimbabwe'],
  'indian ocean': ['Madagascar', 'Maldives', 'Mauritius', 'Seychelles'],
  'south pacific': ['Fiji', 'French Polynesia'],
  pacific: ['Fiji', 'French Polynesia', 'New Zealand', 'Australia'],
};

/** Every country in the destination data, for whole-word country detection in searches. */
export const COUNTRY_NAMES = [
  'Angola', 'Argentina', 'Australia', 'Austria', 'Azerbaijan', 'Bahamas', 'Belgium', 'Belize',
  'Bermuda', 'Bhutan', 'Bolivia', 'Brazil', 'Burkina Faso', 'Cambodia', 'Canada', 'Chile', 'China',
  'Colombia', 'Costa Rica', 'Croatia', 'Cuba', 'Czech Republic', 'Denmark', 'Ecuador', 'Egypt',
  'Ethiopia', 'Fiji', 'Finland', 'France', 'French Polynesia', 'Georgia', 'Germany', 'Ghana',
  'Greece', 'Guatemala', 'Honduras', 'Hungary', 'Iceland', 'India', 'Indonesia', 'Ireland',
  'Israel', 'Italy', 'Jamaica', 'Japan', 'Jordan', 'Kazakhstan', 'Kenya', 'Kyrgyzstan', 'Laos',
  'Madagascar', 'Malaysia', 'Maldives', 'Mauritius', 'Mexico', 'Mongolia', 'Morocco',
  'Mozambique', 'Myanmar', 'Namibia', 'Nepal', 'Netherlands', 'New Zealand', 'Norway', 'Oman',
  'Peru', 'Philippines', 'Poland', 'Portugal', 'Puerto Rico', 'Rwanda', 'Senegal', 'Seychelles',
  'Singapore', 'South Africa', 'South Korea', 'Spain', 'Sri Lanka', 'Sweden', 'Switzerland',
  'Taiwan', 'Tanzania', 'Thailand', 'Tunisia', 'Turkey', 'UAE', 'Uganda', 'United Kingdom',
  'United States', 'Uruguay', 'Uzbekistan', 'Vietnam', 'Zambia', 'Zimbabwe',
] as const;
