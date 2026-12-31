const NAMES = [
  "Action", "Adventure", "Apocalypse", "Comedy", "Cooking", "Crime", "Cultivation", "Demons",
  "Drama", "Dungeon", "Fantasy", "Game", "Gore", "Harem", "Historical", "Horror",
  "Isekai", "Josei", "Magic", "Martial Arts", "Mecha", "Medical", "Military", "Monsters",
  "Murim", "Music", "Mystery", "Police", "Psychological", "Regression", "Reincarnation", "Revenge",
  "Romance", "School", "School Life", "Sci-Fi", "Seinen", "Shoujo", "Shounen", "Slice of Life",
  "Sports", "Super Power", "Supernatural", "Survival", "System", "Thriller", "Time Travel", "Tragedy",
  "Vampire", "Villainess", "Virtual Reality", "Wuxia", "Xianxia", "Zombies",
  "Delinquents", "Gourmet", "Mafia", "Office Workers", "Returner", "Tower",
];

export const genreSlug = (name: string) =>
  name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const GENRES = NAMES.map((name) => ({ name, slug: genreSlug(name) }));

/** Konten dewasa tidak ditampilkan. */
const BLOCKED = new Set(["adult", "smut", "hentai", "ecchi", "mature", "18", "yaoi", "yuri", "boys-love", "girls-love", "shounen-ai"]);
export const isBlocked = (genres?: string[]) => !!genres?.some((g) => BLOCKED.has(genreSlug(g)));
