export type Retailer = 'Checkers' | 'Pick n Pay' | 'Shoprite';
export type PromoType = 'general' | 'rewards' | 'multibuy';
export type Confidence = 'confirmed' | 'estimated' | 'unverified';
export type Freshness = 'fresh' | 'stale' | 'expired';

export type Category =
  | 'Maize meal'
  | 'Rice'
  | 'Sugar'
  | 'Margarine'
  | 'Washing powder'
  | 'Cleaning products'
  | 'Soft drinks'
  | 'Dairy products'
  | 'Instant coffee'
  | 'Coffee creamers'
  | 'Meat'
  | 'Veggies';

export interface Deal {
  dealId: string;
  retailer: Retailer;
  storeScope: string;
  productName: string;
  brand: string;
  category: Category;
  size: string;
  normalPriceZar: number | null;
  dealPriceZar: number;
  promoType: PromoType;
  rewardsProgram?: string;
  promoCode?: string;
  validFrom: string;
  validTo: string;
  sourceUrl: string;
  sourceType: 'catalogue' | 'product_page' | 'manual_check';
  lastCheckedAt: string;
  confidence: Confidence;
  image: string;
  unitNote?: string;
}

export interface BasketLine {
  dealId: string;
  quantity: number;
}

export const CATEGORIES: Category[] = [
  'Maize meal', 'Rice', 'Sugar', 'Margarine', 'Washing powder',
  'Cleaning products', 'Soft drinks', 'Dairy products', 'Instant coffee',
  'Coffee creamers', 'Meat', 'Veggies',
];
