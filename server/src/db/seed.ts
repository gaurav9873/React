import bcrypt from 'bcryptjs';
import { pool, execute, query } from '../config/db.ts';
import type { RowDataPacket } from 'mysql2/promise';
import { slugify } from '../utils/slug.ts';

/**
 * Idempotent seed: truncate, then insert. Running it twice leaves the same database, which
 * is the property that makes `npm run db:reset` safe to lean on.
 *
 * Everything below is deterministic — fixed product data, a seeded PRNG for the reviews, and
 * picsum image URLs keyed on the SKU — so two developers who reset their databases get
 * byte-identical catalogues. Random seed data is a trap: "works on my machine" becomes
 * literally true, and a screenshot in a bug report cannot be reproduced.
 */

/* ------------------------------------------------------------------ */
/* Deterministic PRNG                                                  */
/* ------------------------------------------------------------------ */

/** A tiny LCG (Numerical Recipes constants). Not cryptographic — and never used as such. */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

const random = createRandom(20260713);

function pick<T>(items: readonly T[]): T {
  // `noUncheckedIndexedAccess` is on, so the compiler insists we handle the impossible
  // out-of-range case rather than trusting our own arithmetic. It is right to.
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('pick() from an empty array');
  return item;
}

function randomInt(min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

/* ------------------------------------------------------------------ */
/* Catalogue data                                                      */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  'Audio',
  'Laptops',
  'Smartphones',
  'Wearables',
  'Cameras',
  'Gaming',
  'Home Office',
  'Accessories',
] as const;

type CategoryName = (typeof CATEGORIES)[number];

interface SeedProduct {
  sku: string;
  title: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  category: CategoryName;
}

/**
 * 60 products, chosen so that every filter and sort in the API is actually *demonstrable*:
 *   - prices from 12.99 to 3499.00, so minPrice/maxPrice and both price sorts do something;
 *   - 11 products carry a compare_at_price, so the discount badge has something to render;
 *   - 6 products have stock 0, so `inStock=true` visibly removes rows;
 *   - stock levels of 1-3 on a few items, so the checkout race and the OUT_OF_STOCK path can
 *     be exercised by hand without editing the database.
 */
const PRODUCTS: SeedProduct[] = [
  // --- Audio ---------------------------------------------------------------
  { sku: 'AUD-1001', title: 'Aurora NC700 Wireless Headphones', description: 'Over-ear active noise cancelling headphones with 40-hour battery life, adaptive ambient mode and multipoint pairing to two devices at once. The memory-foam earcups are rotated 15 degrees to match the shape of the head, which is why they stay comfortable on a long-haul flight.', price: 299.0, compareAtPrice: 379.0, stock: 42, category: 'Audio' },
  { sku: 'AUD-1002', title: 'Aurora Pods Pro (2nd Gen)', description: 'True-wireless earbuds with hybrid ANC, spatial audio and a wireless charging case good for 30 hours total. IPX4 sweat resistance makes them fine for the gym, less fine for the pool.', price: 189.99, compareAtPrice: null, stock: 128, category: 'Audio' },
  { sku: 'AUD-1003', title: 'Basswave Studio Monitor 5"', description: 'A pair of near-field studio monitors with 5-inch Kevlar woofers and a silk-dome tweeter. Flat response from 48Hz to 20kHz, so what you mix is what everyone else hears.', price: 449.0, compareAtPrice: null, stock: 17, category: 'Audio' },
  { sku: 'AUD-1004', title: 'Nomad Go Bluetooth Speaker', description: 'A pocketable 12W speaker with a rubberised shell, IP67 dust and water rating and 18 hours of playback. It floats, which you will eventually be glad about.', price: 59.99, compareAtPrice: 79.99, stock: 210, category: 'Audio' },
  { sku: 'AUD-1005', title: 'Cadence Vinyl Turntable', description: 'Belt-driven turntable with a pre-mounted moving-magnet cartridge, built-in phono preamp and a USB output for digitising a record collection you have been meaning to get to since 2014.', price: 349.0, compareAtPrice: null, stock: 8, category: 'Audio' },
  { sku: 'AUD-1006', title: 'Studio Condenser Mic XLR', description: 'A large-diaphragm cardioid condenser with a shock mount and pop filter in the box. Needs an interface with 48V phantom power — it is a proper XLR mic, not a USB toy.', price: 129.0, compareAtPrice: null, stock: 0, category: 'Audio' },
  { sku: 'AUD-1007', title: 'Sonic Soundbar 3.1 with Subwoofer', description: 'A 3.1-channel soundbar with a wireless subwoofer, Dolby Atmos height virtualisation and HDMI eARC so one cable carries both picture and lossless sound.', price: 399.0, compareAtPrice: 499.0, stock: 24, category: 'Audio' },
  { sku: 'AUD-1008', title: 'Retro FM/DAB+ Radio', description: 'A walnut-veneer digital radio with DAB+, FM and Bluetooth. The two physical knobs do exactly what you expect them to, which is increasingly a feature.', price: 89.5, compareAtPrice: null, stock: 61, category: 'Audio' },

  // --- Laptops -------------------------------------------------------------
  { sku: 'LAP-2001', title: 'Meridian 14 Ultrabook (16GB / 512GB)', description: 'A 1.2kg magnesium-alloy ultrabook with a 14-inch 2.8K OLED display, 16GB of LPDDR5 and a 512GB NVMe drive. Fanless under light load, so it is genuinely silent in a quiet room.', price: 1299.0, compareAtPrice: 1499.0, stock: 19, category: 'Laptops' },
  { sku: 'LAP-2002', title: 'Meridian 16 Pro (32GB / 1TB)', description: 'The 16-inch workstation version: 32GB of RAM, a 1TB NVMe drive and a discrete GPU with 8GB of VRAM. Compiles, renders, and handles a 40-tab browser session without complaint.', price: 2199.0, compareAtPrice: null, stock: 11, category: 'Laptops' },
  { sku: 'LAP-2003', title: 'Meridian 16 Max (64GB / 2TB)', description: 'The one you buy when the build times are costing you more than the laptop. 64GB unified memory, 2TB of storage and a 140W charger in the box.', price: 3499.0, compareAtPrice: null, stock: 3, category: 'Laptops' },
  { sku: 'LAP-2004', title: 'Vector Gaming Laptop RTX-4070', description: 'A 15.6-inch 165Hz gaming laptop with an RTX 4070, 16GB DDR5 and a vapour-chamber cooler. It is loud under load, and it is honest about that.', price: 1749.0, compareAtPrice: 1899.0, stock: 14, category: 'Laptops' },
  { sku: 'LAP-2005', title: 'Everyday 13 Chromebook', description: 'A 13-inch Chromebook with 8GB of RAM, a 12-hour battery and a screen that is bright enough to use outdoors. For email, docs, and a browser with a reasonable number of tabs.', price: 379.0, compareAtPrice: 429.0, stock: 87, category: 'Laptops' },
  { sku: 'LAP-2006', title: 'Meridian 14 Refurbished (8GB / 256GB)', description: 'Factory-refurbished, one-year warranty, cosmetically Grade A. Same chassis as the current model, half the price, and the battery has been replaced.', price: 749.0, compareAtPrice: 1099.0, stock: 6, category: 'Laptops' },
  { sku: 'LAP-2007', title: 'Canvas 2-in-1 Convertible', description: 'A 360-degree hinge, a pressure-sensitive pen in the box and a 13.3-inch touchscreen. Works as a tablet for sketching and as a laptop for everything else.', price: 899.0, compareAtPrice: null, stock: 0, category: 'Laptops' },

  // --- Smartphones ---------------------------------------------------------
  { sku: 'PHN-3001', title: 'Nova X6 Pro 5G (256GB)', description: 'A 6.7-inch 120Hz LTPO display, a triple 50MP camera system and 5000mAh of battery that will genuinely see out a long day. Seven years of OS updates, which is the specification that actually matters.', price: 999.0, compareAtPrice: 1099.0, stock: 33, category: 'Smartphones' },
  { sku: 'PHN-3002', title: 'Nova X6 5G (128GB)', description: 'The standard X6: the same chip and main camera as the Pro in a smaller 6.1-inch body, with a flat screen that is easier to film on.', price: 799.0, compareAtPrice: null, stock: 54, category: 'Smartphones' },
  { sku: 'PHN-3003', title: 'Nova Lite 5G', description: 'The budget one that does not feel like the budget one: 5G, a 90Hz screen, a headphone jack, and a battery that lasts two days if you are careful.', price: 349.0, compareAtPrice: 399.0, stock: 140, category: 'Smartphones' },
  { sku: 'PHN-3004', title: 'Fold Flex 5G', description: 'A book-style folding phone with a 7.6-inch inner display and a crease you stop noticing after a week. IPX8, so a folding phone that survives rain.', price: 1799.0, compareAtPrice: null, stock: 4, category: 'Smartphones' },
  { sku: 'PHN-3005', title: 'Rugged Field Phone IP68', description: 'A 1.8m drop rating, a 10,000mAh battery, glove-friendly touch and a programmable side key. Built for a building site rather than a coffee shop.', price: 449.0, compareAtPrice: null, stock: 27, category: 'Smartphones' },
  { sku: 'PHN-3006', title: 'Nova X5 (Previous Gen, 128GB)', description: 'Last year\'s flagship at this year\'s price. Still gets security updates until 2029, and still takes a better photo than most phones sold today.', price: 549.0, compareAtPrice: 899.0, stock: 22, category: 'Smartphones' },
  { sku: 'PHN-3007', title: 'Compact Mini 5G', description: 'A genuinely small 5.4-inch phone for people who are tired of being told they want a bigger one. One-handed, pocketable, and fast.', price: 649.0, compareAtPrice: null, stock: 0, category: 'Smartphones' },

  // --- Wearables -----------------------------------------------------------
  { sku: 'WER-4001', title: 'Pulse Watch 3 (45mm, GPS)', description: 'A smartwatch with dual-band GPS, an ECG sensor and an 18-hour battery that stretches to 36 in low-power mode. Sapphire crystal, so it survives a doorframe.', price: 429.0, compareAtPrice: 479.0, stock: 38, category: 'Wearables' },
  { sku: 'WER-4002', title: 'Pulse Watch 3 (41mm, GPS)', description: 'The smaller Pulse. Identical sensors, a slightly shorter battery life, and a strap that fits a wrist under 160mm.', price: 399.0, compareAtPrice: null, stock: 45, category: 'Wearables' },
  { sku: 'WER-4003', title: 'Trail Runner GPS Watch', description: 'A multi-band GPS running watch with route breadcrumbs, a barometric altimeter and a 21-day battery in smartwatch mode. Buttons, not a touchscreen — because gloves and rain.', price: 549.0, compareAtPrice: null, stock: 12, category: 'Wearables' },
  { sku: 'WER-4004', title: 'Fitness Band 8', description: 'A featherweight tracker with continuous heart rate, sleep staging and a 14-day battery. It does five things and does them well.', price: 79.99, compareAtPrice: 99.99, stock: 190, category: 'Wearables' },
  { sku: 'WER-4005', title: 'Smart Ring Titanium', description: 'Sleep and recovery tracking from your finger instead of your wrist. Seven-day battery, titanium shell, and no screen to distract you at 3am.', price: 329.0, compareAtPrice: null, stock: 16, category: 'Wearables' },
  { sku: 'WER-4006', title: 'Kids Tracker Watch 4G', description: 'A 4G watch with a two-way call whitelist, a school-hours mode and geofencing. Deliberately cannot install apps.', price: 129.0, compareAtPrice: 159.0, stock: 51, category: 'Wearables' },
  { sku: 'WER-4007', title: 'Pulse Watch Woven Strap', description: 'A recycled-nylon woven strap that fits every 45mm Pulse. Machine washable, which matters more than it sounds.', price: 49.0, compareAtPrice: null, stock: 230, category: 'Wearables' },

  // --- Cameras -------------------------------------------------------------
  { sku: 'CAM-5001', title: 'Lumen A7 Mirrorless Body', description: 'A 33MP full-frame mirrorless body with in-body stabilisation and 10-bit 4K/60 video. Dual card slots, which is the difference between a hobby and a job.', price: 2099.0, compareAtPrice: 2299.0, stock: 9, category: 'Cameras' },
  { sku: 'CAM-5002', title: 'Lumen A7 + 28-70mm Kit', description: 'The A7 body with a 28-70mm f/3.5-5.6 zoom. The lens you will replace first, and the one that teaches you what to replace it with.', price: 2399.0, compareAtPrice: null, stock: 7, category: 'Cameras' },
  { sku: 'CAM-5003', title: 'Lumen 50mm f/1.8 Prime', description: 'The lens that makes people think you got better at photography overnight. Fast, light, sharp, and cheap enough to be a first upgrade.', price: 249.0, compareAtPrice: 299.0, stock: 34, category: 'Cameras' },
  { sku: 'CAM-5004', title: 'Lumen 70-200mm f/2.8 Telephoto', description: 'A constant f/2.8 telephoto zoom with weather sealing and optical stabilisation. Heavy, expensive, and the reason your sports shots look like that.', price: 1899.0, compareAtPrice: null, stock: 2, category: 'Cameras' },
  { sku: 'CAM-5005', title: 'Action Cam 5K HyperSteady', description: 'A 5K action camera with electronic stabilisation, waterproof to 10m without a case, and a front screen so you can see yourself framing badly.', price: 379.0, compareAtPrice: 429.0, stock: 41, category: 'Cameras' },
  { sku: 'CAM-5006', title: 'Carbon Travel Tripod', description: 'A carbon-fibre tripod that folds to 38cm and holds 8kg. It weighs 1.1kg, which is the entire argument for carbon fibre.', price: 219.0, compareAtPrice: null, stock: 23, category: 'Cameras' },
  { sku: 'CAM-5007', title: 'Instant Print Camera', description: 'Point, shoot, and hold a physical photograph 90 seconds later. Film is not included and is the real cost of ownership.', price: 99.0, compareAtPrice: null, stock: 76, category: 'Cameras' },
  { sku: 'CAM-5008', title: 'Drone Mini 4K', description: 'A sub-250g drone with a 3-axis gimbal, 4K/30 video and 31 minutes of flight. Under the weight limit that would otherwise require registration in most countries.', price: 759.0, compareAtPrice: 829.0, stock: 0, category: 'Cameras' },

  // --- Gaming --------------------------------------------------------------
  { sku: 'GAM-6001', title: 'Console X Series (1TB)', description: 'A 1TB current-gen console with a proper disc drive, 120fps output and a quick-resume feature that holds several games suspended at once.', price: 499.0, compareAtPrice: null, stock: 26, category: 'Gaming' },
  { sku: 'GAM-6002', title: 'Console X Digital (512GB)', description: 'The same console without the disc drive. Cheaper up front; you pay it back in full-price digital games, so do the arithmetic first.', price: 399.0, compareAtPrice: 449.0, stock: 31, category: 'Gaming' },
  { sku: 'GAM-6003', title: 'Handheld Deck 512GB OLED', description: 'A 7.4-inch OLED handheld PC that runs a real desktop OS, plays most of your existing library, and has a battery that lasts between two and eight hours depending entirely on what you run.', price: 649.0, compareAtPrice: null, stock: 5, category: 'Gaming' },
  { sku: 'GAM-6004', title: 'Pro Controller Wireless', description: 'Hall-effect sticks (so: no drift), back paddles, and a 40-hour battery. The drift-free sticks are the whole reason this exists.', price: 79.99, compareAtPrice: 99.99, stock: 118, category: 'Gaming' },
  { sku: 'GAM-6005', title: 'Mechanical Keyboard TKL (Hot-Swap)', description: 'A tenkeyless hot-swap board with pre-lubed linear switches, a gasket mount and PBT keycaps. Swap the switches without a soldering iron.', price: 149.0, compareAtPrice: null, stock: 64, category: 'Gaming' },
  { sku: 'GAM-6006', title: 'Lightweight Gaming Mouse 58g', description: 'A 58-gram wireless mouse with an 8kHz polling rate and no holes drilled in it. The sensor is the same one in mice twice the price.', price: 119.0, compareAtPrice: 139.0, stock: 82, category: 'Gaming' },
  { sku: 'GAM-6007', title: 'VR Headset Pro', description: 'A standalone headset with pancake lenses, inside-out tracking and hand tracking that works well enough that you stop reaching for the controllers.', price: 999.0, compareAtPrice: null, stock: 13, category: 'Gaming' },
  { sku: 'GAM-6008', title: 'Racing Wheel + Pedals', description: 'A direct-drive wheel base with 8Nm of torque and a load-cell brake pedal. Bolt it to a real desk — a folding table will not survive.', price: 549.0, compareAtPrice: 649.0, stock: 6, category: 'Gaming' },

  // --- Home Office ---------------------------------------------------------
  { sku: 'HOF-7001', title: 'Ascend Standing Desk 160x80', description: 'A dual-motor sit-stand desk with four memory presets and an 80kg lift. It moves from 62cm to 128cm, which covers everyone from a short sitter to a tall stander.', price: 649.0, compareAtPrice: 799.0, stock: 15, category: 'Home Office' },
  { sku: 'HOF-7002', title: 'Ergo Mesh Chair', description: 'A mesh task chair with adjustable lumbar support, 4D armrests and a seat pan that slides. Twelve-year warranty on the gas lift.', price: 529.0, compareAtPrice: null, stock: 21, category: 'Home Office' },
  { sku: 'HOF-7003', title: 'UltraWide 34" Curved Monitor', description: 'A 3440x1440 curved ultrawide at 144Hz with USB-C power delivery, so one cable carries video, data and 90W of charge to a laptop.', price: 749.0, compareAtPrice: 899.0, stock: 18, category: 'Home Office' },
  { sku: 'HOF-7004', title: '27" 4K Monitor (USB-C)', description: 'A 27-inch 4K IPS panel with 98% DCI-P3 coverage and a factory calibration report in the box. For anyone whose work is judged on colour.', price: 599.0, compareAtPrice: null, stock: 29, category: 'Home Office' },
  { sku: 'HOF-7005', title: 'Thunderbolt Dock 12-in-1', description: 'One cable to the laptop; twelve ports on the other side, including dual 4K/60 display outputs and 96W of charging.', price: 279.0, compareAtPrice: 329.0, stock: 44, category: 'Home Office' },
  { sku: 'HOF-7006', title: 'Monitor Light Bar', description: 'An asymmetric light that puts light on your desk and none on your screen. It solves a problem you did not know you had until you turn it off again.', price: 89.0, compareAtPrice: null, stock: 96, category: 'Home Office' },
  { sku: 'HOF-7007', title: '1080p Webcam with Privacy Shutter', description: 'A 1080p/60 webcam with autofocus, a genuinely useful noise-cancelling mic array and a mechanical shutter you can see is closed.', price: 99.0, compareAtPrice: 119.0, stock: 73, category: 'Home Office' },
  { sku: 'HOF-7008', title: 'Cable Management Tray (Set of 2)', description: 'Two under-desk trays, a roll of hook-and-loop tape and eight clips. Unglamorous, and the single cheapest upgrade to a desk that exists.', price: 34.99, compareAtPrice: null, stock: 160, category: 'Home Office' },

  // --- Accessories ---------------------------------------------------------
  { sku: 'ACC-8001', title: '20,000mAh USB-C Power Bank (100W)', description: 'A 100W power bank that will charge a laptop, not just a phone, and a small display that tells you the truth about how much is left.', price: 89.99, compareAtPrice: 109.99, stock: 112, category: 'Accessories' },
  { sku: 'ACC-8002', title: 'GaN Charger 65W (3-Port)', description: 'A gallium-nitride charger the size of a matchbox that runs a laptop and two phones at once. GaN is why it is not the size of a brick.', price: 49.99, compareAtPrice: null, stock: 205, category: 'Accessories' },
  { sku: 'ACC-8003', title: 'Braided USB-C Cable 2m (240W)', description: 'A 240W-rated USB-C cable with an e-marker chip, so it actually negotiates full power instead of quietly falling back to 60W.', price: 19.99, compareAtPrice: 24.99, stock: 340, category: 'Accessories' },
  { sku: 'ACC-8004', title: 'Laptop Sleeve 14" Recycled Felt', description: 'A 14-inch sleeve in recycled wool felt with a magnetic closure and a slim pocket for a charger. No zip to scratch the lid.', price: 39.0, compareAtPrice: null, stock: 88, category: 'Accessories' },
  { sku: 'ACC-8005', title: 'Bluetooth Tracker Tile (4-Pack)', description: 'Four trackers for keys, bag, luggage and the remote. Replaceable battery, community-network finding, and an unwanted-tracking alert on both major phone platforms.', price: 79.0, compareAtPrice: 99.0, stock: 67, category: 'Accessories' },
  { sku: 'ACC-8006', title: 'Desk Mat XL (Vegan Leather)', description: 'A 90x40cm desk mat with a stitched edge that will not fray. Wipes clean, which coffee will eventually require it to.', price: 44.0, compareAtPrice: null, stock: 130, category: 'Accessories' },
  { sku: 'ACC-8007', title: 'Aluminium Laptop Stand', description: 'A folding aluminium stand that raises a 16-inch laptop to eye level and holds 10kg. It also fixes the thermal throttling that a flat desk causes.', price: 54.99, compareAtPrice: 69.99, stock: 94, category: 'Accessories' },
  { sku: 'ACC-8008', title: 'Screen Cleaning Kit', description: 'A microfibre cloth, an alcohol-free spray and a brush for the keyboard. The spray is alcohol-free because alcohol strips a laptop screen\'s coating.', price: 12.99, compareAtPrice: null, stock: 400, category: 'Accessories' },
  { sku: 'ACC-8009', title: 'Wireless Charging Pad 15W', description: 'A 15W Qi2 pad with magnetic alignment, so the phone lands in the right place instead of resting 3mm off and charging at 2W all night.', price: 34.99, compareAtPrice: 44.99, stock: 0, category: 'Accessories' },
  { sku: 'ACC-8010', title: 'Travel Adapter (World, 4 Ports)', description: 'A universal adapter with four USB ports, a fuse you can actually replace, and the plug shapes for 150+ countries.', price: 29.99, compareAtPrice: null, stock: 156, category: 'Accessories' },
  { sku: 'ACC-8011', title: 'Ergonomic Vertical Mouse', description: 'A vertical mouse that puts the wrist in a handshake position. It feels wrong for a week and right forever after that.', price: 42.0, compareAtPrice: null, stock: 0, category: 'Accessories' },
  { sku: 'ACC-8012', title: 'Blue Light Reading Glasses', description: 'Lightweight TR90 frames with a light filter coating. The science on blue light is contested; the science on people liking these is not.', price: 24.99, compareAtPrice: 34.99, stock: 175, category: 'Accessories' },
];

/**
 * Deterministic image URL. picsum serves a stable image for a given `seed`, so a product's
 * photo never changes between resets — screenshots and visual diffs stay meaningful.
 */
function imageUrl(sku: string, index: number): string {
  return `https://picsum.photos/seed/${sku}-${index}/600/600`;
}

/* ------------------------------------------------------------------ */
/* Review corpus                                                       */
/* ------------------------------------------------------------------ */

const REVIEW_TEMPLATES: ReadonlyArray<{ rating: number; comment: string }> = [
  { rating: 5, comment: 'Exactly what I was hoping for. Two weeks in and I have no complaints — build quality is a step above what I expected at this price.' },
  { rating: 5, comment: 'Genuinely excellent. I bought a second one for the office because I got tired of moving the first one back and forth.' },
  { rating: 5, comment: 'Shipped fast, packaged well, and it does everything the description says. Rare to be able to say all three.' },
  { rating: 4, comment: 'Very good overall. Docked a star because the manual is useless, but the product itself is solid and I would buy it again.' },
  { rating: 4, comment: 'Does the job well. Slightly heavier than I expected from the photos, though that is on me for not reading the spec.' },
  { rating: 4, comment: 'Happy with it. Battery life is close to what is advertised, which is more than I can say for the last one I owned.' },
  { rating: 4, comment: 'Solid buy. Not a revolution, but a clear upgrade on the model it replaces and the price is fair.' },
  { rating: 3, comment: 'It is fine. Works as described, but nothing about it stood out and I think there is better value elsewhere.' },
  { rating: 3, comment: 'Mixed feelings. Great in daily use, but mine arrived with a scuff on the underside and returning it was more hassle than it was worth.' },
  { rating: 3, comment: 'Average. Does what it claims, but the software is clearly an afterthought and that drags the whole thing down.' },
  { rating: 2, comment: 'Disappointed. It works, but it started making a noise after a fortnight and support has been slow to respond.' },
  { rating: 2, comment: 'Not for me. Quality feels below the price and I have already ordered a replacement from another brand.' },
  { rating: 1, comment: 'Stopped working after eleven days. To be fair the refund was processed quickly, but I would not order it again.' },
];

/**
 * Extra reviewer accounts exist purely so the review corpus can be realistic. The schema
 * enforces one review per user per product, so with only the two demo accounts the ceiling
 * would be 120 reviews across 60 products — and every product would look like it had been
 * reviewed by the same two people, which is exactly the sort of seed data that hides bugs.
 */
const REVIEWERS = [
  'Priya Raghavan', 'Marcus Bell', 'Elena Kowalski', 'Tomás Ferreira', 'Aisha Osei',
  'Daniel Whitfield', 'Yuki Tanaka', 'Nadia Haddad', 'Oliver Grant', 'Sofia Ricci',
  'Ravi Menon', 'Hannah Lindqvist',
] as const;

/* ------------------------------------------------------------------ */
/* Seeding                                                             */
/* ------------------------------------------------------------------ */

interface IdRow extends RowDataPacket {
  id: number;
  slug?: string;
  sku?: string;
}

async function seed(): Promise<void> {
  /**
   * TRUNCATE, not DELETE: it resets the AUTO_INCREMENT counters, so a fresh seed always
   * produces product id 1..60 rather than 61..120 on the second run. Deterministic ids make
   * hand-written test requests (and the frontend's mock fixtures) survive a reset.
   *
   * FK checks have to be toggled off around it, because TRUNCATE is not allowed on a table
   * that a foreign key points at — and there is no ordering of these eight tables that
   * satisfies every constraint. This is safe *here*, in a single-purpose script against a
   * database we are about to rebuild from scratch; disabling FK checks in application code
   * would be a serious mistake, because it lets you write rows that reference nothing.
   */
  await execute('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of [
    'refresh_tokens', 'order_items', 'orders', 'reviews',
    'product_images', 'products', 'categories', 'users',
  ]) {
    await execute(`TRUNCATE TABLE ${table}`);
  }
  await execute('SET FOREIGN_KEY_CHECKS = 1');
  console.log('✓ truncated all tables');

  /* --- Users --------------------------------------------------------- */

  // Cost 12 is deliberately slow (~250ms), so hashing 14 users one at a time would take four
  // seconds of wall clock. Hashing the shared demo password ONCE and reusing the digest is
  // fine here because these are throwaway accounts — note this is only acceptable because
  // bcrypt embeds a random salt per call, so in a real system every user would get their own
  // hash regardless. Do not copy this shortcut into registration.
  const demoHash = await bcrypt.hash('Demo@123', 12);
  const adminHash = await bcrypt.hash('Admin@123', 12);
  const userHash = await bcrypt.hash('User@123', 12);

  const userRows: Array<[string, string, string, string, string | null]> = [
    ['Avery Sinclair', 'admin@shopsphere.dev', adminHash, 'admin', 'https://picsum.photos/seed/admin-avatar/128/128'],
    ['Jordan Reyes', 'user@shopsphere.dev', userHash, 'customer', 'https://picsum.photos/seed/user-avatar/128/128'],
    ...REVIEWERS.map(
      (name): [string, string, string, string, string | null] => [
        name,
        `${slugify(name)}@example.com`,
        demoHash,
        'customer',
        `https://picsum.photos/seed/${slugify(name)}/128/128`,
      ],
    ),
  ];

  // ONE multi-row INSERT, not 14 round trips. Each round trip is a full network + parse +
  // execute cycle; batching turns 14 of them into one. At this size it is a nicety, at
  // 10,000 rows it is the difference between a second and a minute.
  await execute('INSERT INTO users (name, email, password_hash, role, avatar_url) VALUES ?', [
    userRows,
  ]);
  console.log(`✓ seeded ${userRows.length} users (admin@shopsphere.dev / user@shopsphere.dev)`);

  /* --- Categories ---------------------------------------------------- */

  await execute('INSERT INTO categories (name, slug) VALUES ?', [
    CATEGORIES.map((name) => [name, slugify(name)]),
  ]);

  const categoryRows = await query<IdRow>('SELECT id, slug FROM categories');
  const categoryIdBySlug = new Map(categoryRows.map((row) => [row.slug as string, row.id]));
  console.log(`✓ seeded ${CATEGORIES.length} categories`);

  /* --- Products ------------------------------------------------------ */

  const productRows = PRODUCTS.map((product) => {
    const categoryId = categoryIdBySlug.get(slugify(product.category));
    if (categoryId === undefined) {
      throw new Error(`Unknown category "${product.category}" on ${product.sku}`);
    }
    return [
      product.sku,
      product.title,
      slugify(product.title),
      product.description,
      product.price,
      product.compareAtPrice,
      product.stock,
      imageUrl(product.sku, 1),
      categoryId,
      1,
    ];
  });

  await execute(
    `INSERT INTO products
       (sku, title, slug, description, price, compare_at_price, stock, image_url, category_id, is_active)
     VALUES ?`,
    [productRows],
  );

  const seededProducts = await query<IdRow>('SELECT id, sku FROM products');
  console.log(`✓ seeded ${seededProducts.length} products`);

  /* --- Product images (gallery) -------------------------------------- */

  const imageValues: Array<[number, string, number]> = [];
  for (const product of seededProducts) {
    for (let position = 1; position <= 3; position += 1) {
      imageValues.push([product.id, imageUrl(product.sku as string, position), position]);
    }
  }
  await execute('INSERT INTO product_images (product_id, url, position) VALUES ?', [imageValues]);
  console.log(`✓ seeded ${imageValues.length} gallery images`);

  /* --- Reviews ------------------------------------------------------- */

  const customers = await query<IdRow>(`SELECT id FROM users WHERE role = 'customer' ORDER BY id`);

  const reviewValues: Array<[number, number, number, string, Date]> = [];
  const seen = new Set<string>();

  for (const product of seededProducts) {
    // 0-5 reviews per product, so some products are unrated (rating_avg 0) and the
    // `minRating` filter and `rating_desc` sort have a real spread to work with.
    const count = randomInt(0, Math.min(5, customers.length));

    for (let i = 0; i < count; i += 1) {
      const customer = pick(customers);
      const key = `${product.id}:${customer.id}`;
      // The UNIQUE(user_id, product_id) index would reject a repeat — and abort the whole
      // batch insert. Deduplicating here keeps the seed from being flaky.
      if (seen.has(key)) continue;
      seen.add(key);

      const template = pick(REVIEW_TEMPLATES);
      // Spread creation over the last ~120 days so the "newest first" ordering is meaningful.
      const createdAt = new Date(Date.now() - randomInt(1, 120) * 86_400_000);
      reviewValues.push([product.id, customer.id, template.rating, template.comment, createdAt]);
    }
  }

  await execute('INSERT INTO reviews (product_id, user_id, rating, comment, created_at) VALUES ?', [
    reviewValues,
  ]);

  /**
   * Recompute the denormalised aggregates from the source of truth, in ONE statement.
   *
   * This is the same invariant the review service maintains inside its transaction: the
   * cached values on `products` must always be derivable from `reviews`. Doing it as a single
   * correlated UPDATE also means the seed cannot leave the two out of step, which a
   * per-product loop absolutely would if it crashed halfway.
   */
  await execute(`
    UPDATE products p
       SET p.rating_count = (SELECT COUNT(*)                FROM reviews r WHERE r.product_id = p.id),
           p.rating_avg   = (SELECT COALESCE(AVG(r.rating), 0) FROM reviews r WHERE r.product_id = p.id)
  `);

  console.log(`✓ seeded ${reviewValues.length} reviews and recomputed product ratings`);
  console.log('\nDemo accounts:');
  console.log('  admin@shopsphere.dev / Admin@123  (role: admin)');
  console.log('  user@shopsphere.dev  / User@123   (role: customer)');
}

seed()
  .then(async () => {
    // The pool holds open sockets, and an open socket keeps Node's event loop alive — without
    // this the script would print "done" and then hang forever.
    await pool.end();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    console.error('✗ seed failed:', error);
    await pool.end().catch(() => undefined);
    process.exit(1);
  });
