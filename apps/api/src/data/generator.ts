import type { Product, ProductDetail } from "../types/index";

class SeededRandom {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  //implementiert nach: https://github.com/bryc/code/blob/master/jshash/PRNGs.md
  next(): number {
    let t = (this.seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

const adjectives = [
  "Premium",
  "Compact",
  "Durable",
  "Sleek",
  "Advanced",
  "Classic",
  "Modern",
  "Ultra",
  "Eco",
  "Smart",
  "Sturdy",
  "Elegant",
  "Reliable",
  "Portable",
  "Power",
  "Precision",
];

const nouns = [
  "Widget",
  "Gadget",
  "Device",
  "Tool",
  "Kit",
  "Module",
  "System",
  "Unit",
  "Instrument",
  "Gear",
  "Accessory",
  "Bundle",
  "Pack",
  "Sensor",
  "Console",
  "Station",
];

const categoryNames = [
  "Essentials",
  "Outdoor",
  "Office",
  "Home",
  "Travel",
  "Fitness",
  "Kitchen",
  "Tech",
  "Studio",
  "Workspace",
];

const features = [
  "quiet operation",
  "modular design",
  "low energy use",
  "balanced weight",
  "quick setup",
  "precision tuning",
  "adaptive controls",
  "solid grip",
  "clean finish",
  "steady output",
  "smart layout",
  "premium feel",
];

const materials = [
  "anodized aluminum",
  "reinforced polymer",
  "tempered steel",
  "composite fiber",
  "impact-ready resin",
  "brushed metal",
  "matte alloy",
  "high-grade laminate",
];

const descriptionTemplates = [
  "{name} brings {feature} to the {category} category, balancing durability with everyday comfort.",
  "Built for long sessions, it keeps performance steady while staying easy to handle and store.",
  "Customers appreciate the thoughtful details, from the clean finish to the dependable feel in daily use.",
  "Whether you're upgrading or replacing an older model, it delivers consistent results without the fuss.",
  "Engineered with {material} and a compact form, it fits neatly into modern spaces.",
  "The design focuses on efficiency, so you get premium output without unnecessary extras.",
  "A practical choice for users who want reliability, it stands up well to regular use.",
  "Its {feature} and balanced profile make it a simple recommendation for the price.",
];

function pick<T>(rand: SeededRandom, list: T[]): T {
  return list[Math.floor(rand.next() * list.length)];
}

function randomRange(rand: SeededRandom, min: number, max: number): number {
  return rand.next() * (max - min) + min;
}

function buildDescription(rand: SeededRandom, name: string, category: string): string {
  const sentences: string[] = [];
  while (sentences.length < 2) {
    sentences.push(renderSentence(rand, name, category));
  }

  let description = sentences.join(" ");
  if (description.length < 150) {
    sentences.push(renderSentence(rand, name, category));
    description = sentences.join(" ");
  }

  if (description.length > 300 && sentences.length > 2) {
    sentences.pop();
    description = sentences.join(" ");
  }

  return description;
}

function renderSentence(rand: SeededRandom, name: string, category: string): string {
  const template = pick(rand, descriptionTemplates);
  const feature = pick(rand, features);
  const material = pick(rand, materials);

  return template
    .replace("{name}", name)
    .replace("{category}", category)
    .replace("{feature}", feature)
    .replace("{material}", material);
}

const products: ProductDetail[] = (() => {
  const rand = new SeededRandom(42);
  const items: ProductDetail[] = [];

  for (let id = 1; id <= 200; id += 1) {
    const name = `${pick(rand, adjectives)} ${pick(rand, nouns)} ${id}`;
    const categoryId = Math.floor(randomRange(rand, 1, 11));
    const categoryName = categoryNames[categoryId - 1] ?? "Essentials";
    const price = Number(randomRange(rand, 9.99, 999.99).toFixed(2));
    const rating = Number(randomRange(rand, 3, 5).toFixed(1));
    const thumbnailUrl = `/assets/products/product-${((id - 1) % 20) + 1}.jpg`;
    const description = buildDescription(rand, name, categoryName);

    items.push({
      id,
      name,
      price,
      rating,
      thumbnailUrl,
      description,
      categoryId,
    });
  }

  return items;
})();

export function getAllProducts(): ProductDetail[] {
  return products.slice();
}

export function getProductById(id: number): ProductDetail | null {
  const product = products.find((item) => item.id === id);
  return product ?? null;
}

export function getRelatedProducts(id: number, limit: number): Product[] {
  const baseProduct = getProductById(id);
  if (!baseProduct) {
    return [];
  }

  const rand = new SeededRandom(id * 100);
  const candidates = products.filter((product) => product.id !== id);

  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand.next() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  return candidates.slice(0, limit).map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price,
    rating: product.rating,
    thumbnailUrl: product.thumbnailUrl,
  }));
}
