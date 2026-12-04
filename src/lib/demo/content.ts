/**
 * DEMONSTRATION DATA ONLY.
 * These accounts, posts and Reels are invented for the proof of concept. They are labelled
 * "Demo" wherever they appear and are never mixed with live integration data.
 * No real person, brand or public post is represented here.
 */

export const CATEGORIES = ["news", "health", "finance", "science", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export interface DemoAccount {
  handle: string;
  name: string;
  hue: number;
  bio: string;
}

export interface DemoPost {
  id: string;
  author: DemoAccount;
  category: Category;
  caption: string;
  likes: number;
  comments: number;
  postedAgo: string;
  /** Two CSS hues for the placeholder artwork (no third-party images). */
  art: [number, number];
}

export interface DemoReel {
  id: string;
  author: DemoAccount;
  category: Category;
  caption: string;
  durationSec: number;
  /** Transcript segments with start times, used for timestamped claims. */
  segments: Array<{ startSec: number; text: string }>;
  art: [number, number];
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { handle: "lakeside.notes", name: "Lakeside Notes", hue: 200, bio: "Demo account. Neighbourhood news and local photos." },
  { handle: "trail.journal", name: "Trail Journal", hue: 140, bio: "Demo account. Hiking routes and trip notes." },
  { handle: "daily.brew", name: "Daily Brew", hue: 25, bio: "Demo account. Coffee reviews and café finds." },
  { handle: "street.bikes", name: "Street Bikes", hue: 280, bio: "Demo account. Cycling infrastructure, city by city." },
  { handle: "kitchen.lab", name: "Kitchen Lab", hue: 350, bio: "Demo account. Recipes and small experiments." },
];

const [lakeside, trail, brew, bikes, kitchen] = DEMO_ACCOUNTS;

export const DEMO_POSTS: DemoPost[] = [
  {
    id: "p1",
    author: lakeside,
    category: "news",
    caption: "Our neighbourhood library recorded 48,000 visits in 2024, up 12% on the year before. The new reading room opened in March.",
    likes: 214,
    comments: 18,
    postedAgo: "2h",
    art: [200, 230],
  },
  {
    id: "p2",
    author: brew,
    category: "other",
    caption: "Honestly the new café on Mill Street is the best place to work in the city.",
    likes: 96,
    comments: 7,
    postedAgo: "5h",
    art: [25, 45],
  },
  {
    id: "p3",
    author: trail,
    category: "finance",
    caption: "Our hiking club will run 3 new trails next spring. Coffee consumption in the UK rose by 40% in the last year alone.",
    likes: 152,
    comments: 11,
    postedAgo: "1d",
    art: [140, 170],
  },
  {
    id: "p4",
    author: bikes,
    category: "news",
    caption: "Cycle lanes in the capital grew from 40 km to 120 km between 2015 and 2023. Everyone should cycle to work.",
    likes: 388,
    comments: 42,
    postedAgo: "2d",
    art: [280, 310],
  },
  {
    id: "p5",
    author: kitchen,
    category: "health",
    caption: "A cup of tea contains no caffeine at all. Sourdough starters are always older than they look.",
    likes: 73,
    comments: 4,
    postedAgo: "3d",
    art: [350, 20],
  },
];

export const DEMO_REELS: DemoReel[] = [
  {
    id: "r1",
    author: bikes,
    category: "news",
    caption: "Bike lanes, one city at a time.",
    durationSec: 24,
    segments: [
      { startSec: 2, text: "Welcome back to the street." },
      { startSec: 8, text: "The city's bike lanes grew from 40 km to 120 km between 2015 and 2023." },
      { startSec: 17, text: "Everyone should cycle to work." },
    ],
    art: [280, 320],
  },
  {
    id: "r2",
    author: kitchen,
    category: "health",
    caption: "Testing a sourdough starter.",
    durationSec: 18,
    segments: [
      { startSec: 1, text: "Day nine of the starter." },
      { startSec: 6, text: "Bread flour contains about 12 grams of protein per 100 grams." },
    ],
    art: [350, 15],
  },
];

export const DEMO_STORIES = DEMO_ACCOUNTS.map((a) => ({ id: `s-${a.handle}`, author: a }));
