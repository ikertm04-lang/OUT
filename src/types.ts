export type GarmentCategory =
  | 'top'
  | 'bottom'
  | 'outerwear'
  | 'footwear'
  | 'onepiece'
  | 'accessory';

export type WeatherSuitability = 'cold' | 'mild' | 'warm' | 'all-season';
export type GarmentFormality = 'casual' | 'smart-casual' | 'formal' | 'sport';
export type TabId = 'today' | 'closet' | 'add' | 'occasions' | 'style';

export interface Garment {
  id: string;
  uid: string;
  name: string;
  category: GarmentCategory;
  subCategory: string;
  primaryColor: string;
  primaryColorHex: string;
  styles: string[];
  weatherSuitability: WeatherSuitability;
  tempMinC: number;
  tempMaxC: number;
  rainSafe: boolean;
  formality: GarmentFormality;
  fabricFeel: string;
  notes: string;
  frontImage: string;
  backImage: string;
  wearCount: number;
  lastWornAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface WeatherData {
  city: string;
  lat: number;
  lon: number;
  tempC: number;
  feelsLikeC: number;
  tempMinC: number;
  tempMaxC: number;
  rainProbability: number;
  windKmh: number;
  label: string;
  condition: 'clear' | 'cloudy' | 'rain' | 'storm' | 'snow';
  updatedAt: string;
}

export interface TrendCard {
  title: string;
  aesthetic: string;
  keyPieces: string[];
  whyNow: string;
}

export interface TrendSource {
  url: string;
  title: string;
}

export interface TrendReport {
  date: string;
  headline: string;
  trends: TrendCard[];
  sources: TrendSource[];
}

export interface GeneratedOutfit {
  title: string;
  vibe: string;
  itemIds: string[];
  whyItWorks: string;
  stylingTip: string;
  weatherMatchNote: string;
}

export interface OutfitLog {
  id: string;
  uid: string;
  title: string;
  occasion: string;
  itemIds: string[];
  whyItWorks: string;
  wornDate: string;
  weatherTempC: number;
}

export interface StyleProfile {
  archetypeTitle: string;
  summary: string;
  dominantPalette: Array<{ name: string; hex: string }>;
  bestCombinations: Array<{ title: string; formula: string }>;
  wardrobeGaps: Array<{
    item: string;
    reason: string;
    priority: 'alta' | 'media';
    unlocksCount: number;
  }>;
  closetCountAtAnalysis: number;
}

export interface UserSettings {
  displayName: string;
  city: string;
  lat: number;
  lon: number;
  morningReminderEnabled: boolean;
  morningReminderTime: string;
}

export const CATEGORY_LABELS: Record<GarmentCategory, string> = {
  top: 'Parte superior',
  bottom: 'Parte inferior',
  outerwear: 'Abrigo / Capa',
  footwear: 'Calzado',
  onepiece: 'Pieza única',
  accessory: 'Accesorio',
};

export const WEATHER_LABELS: Record<WeatherSuitability, string> = {
  cold: 'Frío',
  mild: 'Templado',
  warm: 'Calor',
  'all-season': 'Todo el año',
};

export const FORMALITY_LABELS: Record<GarmentFormality, string> = {
  casual: 'Casual',
  'smart-casual': 'Smart casual',
  formal: 'Formal',
  sport: 'Deportivo',
};
