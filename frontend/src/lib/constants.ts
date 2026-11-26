export const NICHE_CATEGORIES = [
  'Beauty/ Fashion',
  'Lifestyle',
  'Entertainment (Comedy, Dance, Music, Acting)',
  'Technology',
  'Food & Drink',
  'Travel',
  'Fitness and health',
  'Sports',
  'Finance / Career',
  'Family',
  'Education',
  'Gaming',
  'Politics',
] as const;

export type NicheCategory = typeof NICHE_CATEGORIES[number];
