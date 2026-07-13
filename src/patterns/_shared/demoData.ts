/**
 * Deterministic fake catalogue for the pattern demos.
 *
 * DETERMINISTIC, not `Math.random()`: a demo whose data changes on every render is a demo you
 * cannot reason about, and — worse — random data generated during render is an impure render,
 * which is exactly the thing StrictMode's double-invoke exists to catch. A seeded PRNG gives
 * the same 10,000 products every time, so "did that re-render?" has an answer.
 */

export interface DemoProduct {
  id: number;
  title: string;
  category: string;
  price: number;
  rating: number;
  stock: number;
}

const CATEGORIES = ['Audio', 'Laptops', 'Phones', 'Wearables', 'Cameras', 'Gaming'] as const;

const NOUNS = [
  'Headphones', 'Earbuds', 'Speaker', 'Soundbar', 'Laptop', 'Ultrabook', 'Keyboard',
  'Mouse', 'Monitor', 'Webcam', 'Smartphone', 'Tablet', 'Charger', 'Power Bank',
  'Smartwatch', 'Fitness Band', 'Camera', 'Tripod', 'Lens', 'Controller', 'Headset',
];

const ADJECTIVES = [
  'Aero', 'Nimbus', 'Quantum', 'Vector', 'Lumen', 'Orbit', 'Pulse', 'Nova', 'Atlas',
  'Zenith', 'Halo', 'Forge', 'Drift', 'Echo', 'Ember',
];

/** mulberry32 — a tiny, fast, seeded PRNG. Same seed ⇒ same sequence, forever. */
function seededRandom(seed: number) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeProducts(count: number, seed = 42): DemoProduct[] {
  const random = seededRandom(seed);

  return Array.from({ length: count }, (_, index) => {
    const adjective = ADJECTIVES[Math.floor(random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(random() * NOUNS.length)];

    return {
      id: index + 1,
      title: `${adjective} ${noun} ${Math.floor(random() * 900) + 100}`,
      category: CATEGORIES[Math.floor(random() * CATEGORIES.length)],
      price: Math.round((random() * 900 + 20) * 100) / 100,
      rating: Math.round(random() * 40 + 10) / 10,
      stock: Math.floor(random() * 40),
    };
  });
}

/** Small, stable catalogue used by most demos. */
export const SMALL_CATALOGUE: DemoProduct[] = makeProducts(8, 7);

/** The big one, for the performance lab. Built once at module scope, NOT per render. */
export const LARGE_CATALOGUE: DemoProduct[] = makeProducts(10_000, 42);

export const CATEGORY_OPTIONS = ['All', ...CATEGORIES] as const;

export const formatPrice = (value: number) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value);
