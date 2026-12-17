import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Garment, OutfitLog, StyleProfile, UserSettings } from '../types';

const LOCAL_GARMENTS_KEY = 'out_closet_garments_v1';
const LOCAL_LOGS_KEY = 'out_outfit_logs_v1';
const LOCAL_STYLE_KEY = 'out_style_profile_v1';
const LOCAL_SETTINGS_KEY = 'out_user_settings_v1';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  displayName: 'Mi Clóset',
  city: 'Ciudad de México',
  lat: 19.4326,
  lon: -99.1332,
  morningReminderEnabled: false,
  morningReminderTime: '08:00',
};

export const SAMPLE_GARMENTS: Array<Omit<Garment, 'id' | 'uid'>> = [
  {
    name: 'Blazer oversized gris carbón',
    category: 'outerwear',
    subCategory: 'Blazer',
    primaryColor: 'Gris carbón',
    primaryColorHex: '#3A3B3E',
    styles: ['Minimalista', 'Sastrería relajada', 'Urbano'],
    weatherSuitability: 'mild',
    tempMinC: 10,
    tempMaxC: 22,
    rainSafe: false,
    formality: 'smart-casual',
    fabricFeel: 'Lana ligera estructurada',
    notes: 'Aporta estructura inmediata sobre camisetas básicas o denim recto.',
    frontImage: '/src/assets/images/garment_oversized_blazer_1797539618258.jpg',
    backImage: '',
    wearCount: 0,
    lastWornAt: '',
  },
  {
    name: 'Camiseta boxy algodón blanco',
    category: 'top',
    subCategory: 'Camiseta',
    primaryColor: 'Blanco óptico',
    primaryColorHex: '#F4F4F2',
    styles: ['Básico', 'Minimalista', 'Casual'],
    weatherSuitability: 'all-season',
    tempMinC: 14,
    tempMaxC: 34,
    rainSafe: false,
    formality: 'casual',
    fabricFeel: 'Algodón heavyweight 260gsm',
    notes: 'Cuello alto firme; ideal para capas bajo blazer o gabardina.',
    frontImage: '/src/assets/images/garment_white_tee_1797539618765.jpg',
    backImage: '',
    wearCount: 0,
    lastWornAt: '',
  },
  {
    name: 'Jeans selvedge corte recto',
    category: 'bottom',
    subCategory: 'Jeans',
    primaryColor: 'Índigo lavado',
    primaryColorHex: '#2B4466',
    styles: ['Clásico', 'Streetwear', 'Diario'],
    weatherSuitability: 'all-season',
    tempMinC: 4,
    tempMaxC: 27,
    rainSafe: false,
    formality: 'casual',
    fabricFeel: 'Denim selvedge 13oz',
    notes: 'Lavado medio versátil que equilibra calzado formal y deportivo.',
    frontImage: '/src/assets/images/garment_selvedge_denim_1797539619602.jpg',
    backImage: '',
    wearCount: 0,
    lastWornAt: '',
  },
  {
    name: 'Mocasines de piel negra',
    category: 'footwear',
    subCategory: 'Mocasines',
    primaryColor: 'Negro',
    primaryColorHex: '#18181B',
    styles: ['Clásico', 'Minimalista', 'Smart casual'],
    weatherSuitability: 'all-season',
    tempMinC: 5,
    tempMaxC: 30,
    rainSafe: true,
    formality: 'smart-casual',
    fabricFeel: 'Piel lisa con suela cosida',
    notes: 'Elevan al instante unos jeans rectos sin perder comodidad diaria.',
    frontImage: '/src/assets/images/garment_leather_loafers_1797539620453.jpg',
    backImage: '',
    wearCount: 0,
    lastWornAt: '',
  },
  {
    name: 'Gabardina clásica piedra',
    category: 'outerwear',
    subCategory: 'Gabardina',
    primaryColor: 'Beige piedra',
    primaryColorHex: '#C7B8A1',
    styles: ['Editorial', 'Atemporal', 'Capas'],
    weatherSuitability: 'mild',
    tempMinC: 7,
    tempMaxC: 20,
    rainSafe: true,
    formality: 'smart-casual',
    fabricFeel: 'Gabardina de algodón repelente al agua',
    notes: 'Pieza clave para días nublados, viento o probabilidad de lluvia.',
    frontImage: '/src/assets/images/garment_trench_coat_1797539619755.jpg',
    backImage: '',
    wearCount: 0,
    lastWornAt: '',
  },
];

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `id_${Date.now()}`;
}

function sanitizeHex(hex: string): string {
  return /^#[0-9A-Fa-f]{6}$/.test(hex) ? hex : '#18181B';
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function normalizeGarmentForFirestore(garment: Omit<Garment, 'createdAt' | 'updatedAt'>, uid: string) {
  const safeStyles = (garment.styles || [])
    .map((s) => String(s).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 8);
  if (safeStyles.length === 0) safeStyles.push('Casual');

  return {
    uid,
    name: String(garment.name || 'Prenda sin nombre').trim().slice(0, 120),
    category: garment.category,
    subCategory: String(garment.subCategory || 'Prenda').trim().slice(0, 60),
    primaryColor: String(garment.primaryColor || 'Neutro').trim().slice(0, 40),
    primaryColorHex: sanitizeHex(garment.primaryColorHex),
    styles: safeStyles,
    weatherSuitability: garment.weatherSuitability,
    tempMinC: clamp(Number(garment.tempMinC ?? 10), -40, 50),
    tempMaxC: clamp(Number(garment.tempMaxC ?? 28), -30, 60),
    rainSafe: Boolean(garment.rainSafe),
    formality: garment.formality,
    fabricFeel: String(garment.fabricFeel || 'Algodón').trim().slice(0, 80),
    notes: String(garment.notes || '').trim().slice(0, 400),
    frontImage: String(garment.frontImage || '').slice(0, 200000),
    backImage: String(garment.backImage || '').slice(0, 200000),
    wearCount: clamp(Number(garment.wearCount ?? 0), 0, 10000),
    lastWornAt: String(garment.lastWornAt || '').slice(0, 40),
  };
}

// Local storage helpers
export function loadLocalGarments(): Garment[] {
  try {
    const raw = localStorage.getItem(LOCAL_GARMENTS_KEY);
    return raw ? (JSON.parse(raw) as Garment[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalGarments(items: Garment[]) {
  localStorage.setItem(LOCAL_GARMENTS_KEY, JSON.stringify(items));
}

export function loadLocalLogs(): OutfitLog[] {
  try {
    const raw = localStorage.getItem(LOCAL_LOGS_KEY);
    return raw ? (JSON.parse(raw) as OutfitLog[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalLogs(logs: OutfitLog[]) {
  localStorage.setItem(LOCAL_LOGS_KEY, JSON.stringify(logs));
}

export function loadLocalStyleProfile(): StyleProfile | null {
  try {
    const raw = localStorage.getItem(LOCAL_STYLE_KEY);
    return raw ? (JSON.parse(raw) as StyleProfile) : null;
  } catch {
    return null;
  }
}

export function saveLocalStyleProfile(profile: StyleProfile | null) {
  if (!profile) localStorage.removeItem(LOCAL_STYLE_KEY);
  else localStorage.setItem(LOCAL_STYLE_KEY, JSON.stringify(profile));
}

export function loadLocalSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
    return raw ? { ...DEFAULT_USER_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) } : DEFAULT_USER_SETTINGS;
  } catch {
    return DEFAULT_USER_SETTINGS;
  }
}

export function saveLocalSettings(settings: UserSettings) {
  localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(settings));
}

// Firestore operations
export async function ensureUserDocument(uid: string, displayName: string): Promise<UserSettings> {
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName: String(data.displayName || displayName),
        city: String(data.city || DEFAULT_USER_SETTINGS.city),
        lat: Number(data.lat ?? DEFAULT_USER_SETTINGS.lat),
        lon: Number(data.lon ?? DEFAULT_USER_SETTINGS.lon),
        morningReminderEnabled: Boolean(data.morningReminderEnabled),
        morningReminderTime: String(data.morningReminderTime || '08:00'),
      };
    }
    const local = loadLocalSettings();
    const payload = {
      uid,
      displayName: (displayName || local.displayName || 'Usuario OUT').slice(0, 120),
      city: (local.city || DEFAULT_USER_SETTINGS.city).slice(0, 100),
      lat: clamp(local.lat, -90, 90),
      lon: clamp(local.lon, -180, 180),
      morningReminderEnabled: Boolean(local.morningReminderEnabled),
      morningReminderTime: /^[0-2][0-9]:[0-5][0-9]$/.test(local.morningReminderTime)
        ? local.morningReminderTime
        : '08:00',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      displayName: payload.displayName,
      city: payload.city,
      lat: payload.lat,
      lon: payload.lon,
      morningReminderEnabled: payload.morningReminderEnabled,
      morningReminderTime: payload.morningReminderTime,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function updateCloudLocation(uid: string, displayName: string, city: string, lat: number, lon: number) {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.slice(0, 120),
      city: city.slice(0, 100),
      lat: clamp(lat, -90, 90),
      lon: clamp(lon, -180, 180),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function updateCloudReminder(uid: string, enabled: boolean, time: string) {
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      morningReminderEnabled: Boolean(enabled),
      morningReminderTime: /^[0-2][0-9]:[0-5][0-9]$/.test(time) ? time : '08:00',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchCloudGarments(uid: string): Promise<Garment[]> {
  const path = `users/${uid}/garments`;
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid),
        name: String(data.name),
        category: data.category,
        subCategory: String(data.subCategory),
        primaryColor: String(data.primaryColor),
        primaryColorHex: String(data.primaryColorHex),
        styles: Array.isArray(data.styles) ? data.styles.map(String) : ['Casual'],
        weatherSuitability: data.weatherSuitability,
        tempMinC: Number(data.tempMinC),
        tempMaxC: Number(data.tempMaxC),
        rainSafe: Boolean(data.rainSafe),
        formality: data.formality,
        fabricFeel: String(data.fabricFeel),
        notes: String(data.notes || ''),
        frontImage: String(data.frontImage),
        backImage: String(data.backImage || ''),
        wearCount: Number(data.wearCount ?? 0),
        lastWornAt: String(data.lastWornAt || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudGarment(uid: string, garment: Garment): Promise<void> {
  const id = sanitizeId(garment.id);
  const path = `users/${uid}/garments/${id}`;
  try {
    const normalized = normalizeGarmentForFirestore(garment, uid);
    await setDoc(doc(db, 'users', uid, 'garments', id), {
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudGarment(uid: string, garment: Garment): Promise<void> {
  const id = sanitizeId(garment.id);
  const path = `users/${uid}/garments/${id}`;
  try {
    const normalized = normalizeGarmentForFirestore(garment, uid);
    await updateDoc(doc(db, 'users', uid, 'garments', id), {
      name: normalized.name,
      category: normalized.category,
      subCategory: normalized.subCategory,
      primaryColor: normalized.primaryColor,
      primaryColorHex: normalized.primaryColorHex,
      styles: normalized.styles,
      weatherSuitability: normalized.weatherSuitability,
      tempMinC: normalized.tempMinC,
      tempMaxC: normalized.tempMaxC,
      rainSafe: normalized.rainSafe,
      formality: normalized.formality,
      fabricFeel: normalized.fabricFeel,
      notes: normalized.notes,
      frontImage: normalized.frontImage,
      backImage: normalized.backImage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markCloudGarmentWorn(uid: string, garmentId: string, newWearCount: number, dateStr: string): Promise<void> {
  const id = sanitizeId(garmentId);
  const path = `users/${uid}/garments/${id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'garments', id), {
      wearCount: clamp(newWearCount, 0, 10000),
      lastWornAt: dateStr.slice(0, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudGarment(uid: string, garmentId: string): Promise<void> {
  const id = sanitizeId(garmentId);
  const path = `users/${uid}/garments/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'garments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudLogs(uid: string): Promise<OutfitLog[]> {
  const path = `users/${uid}/outfitLogs`;
  try {
    const q = query(
      collection(db, path),
      where('uid', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid),
        title: String(data.title),
        occasion: String(data.occasion),
        itemIds: Array.isArray(data.itemIds) ? data.itemIds.map(String) : [],
        whyItWorks: String(data.whyItWorks || ''),
        wornDate: String(data.wornDate),
        weatherTempC: Number(data.weatherTempC ?? 20),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudOutfitLog(uid: string, log: OutfitLog): Promise<void> {
  const id = sanitizeId(log.id);
  const path = `users/${uid}/outfitLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'outfitLogs', id), {
      uid,
      title: log.title.slice(0, 120),
      occasion: log.occasion.slice(0, 80),
      itemIds: log.itemIds.slice(0, 10).map((s) => sanitizeId(s)),
      whyItWorks: log.whyItWorks.slice(0, 600),
      wornDate: log.wornDate.slice(0, 20),
      weatherTempC: clamp(Number(log.weatherTempC ?? 20), -50, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCloudStyleProfile(uid: string): Promise<StyleProfile | null> {
  const path = `users/${uid}/styleProfiles/current`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'styleProfiles', 'current'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      archetypeTitle: String(data.archetypeTitle),
      summary: String(data.summary),
      dominantPalette: Array.isArray(data.dominantPalette) ? data.dominantPalette : [],
      bestCombinations: Array.isArray(data.bestCombinations) ? data.bestCombinations : [],
      wardrobeGaps: Array.isArray(data.wardrobeGaps) ? data.wardrobeGaps : [],
      closetCountAtAnalysis: Number(data.closetCountAtAnalysis ?? 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveCloudStyleProfile(uid: string, profile: StyleProfile): Promise<void> {
  const path = `users/${uid}/styleProfiles/current`;
  try {
    const docRef = doc(db, 'users', uid, 'styleProfiles', 'current');
    const existingSnap = await getDoc(docRef);
    const sanitized = {
      archetypeTitle: profile.archetypeTitle.slice(0, 120),
      summary: profile.summary.slice(0, 1200),
      dominantPalette: profile.dominantPalette.slice(0, 8),
      bestCombinations: profile.bestCombinations.slice(0, 6),
      wardrobeGaps: profile.wardrobeGaps.slice(0, 6),
      closetCountAtAnalysis: clamp(Number(profile.closetCountAtAnalysis ?? 0), 0, 10000),
    };
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
