import React, { useCallback, useEffect, useState } from 'react';
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, User } from 'firebase/auth';
import { Calendar, Plus, Shirt, Sparkles, Sun, WifiOff } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  createCloudOutfitLog,
  DEFAULT_USER_SETTINGS,
  deleteCloudGarment,
  ensureUserDocument,
  fetchCloudGarments,
  fetchCloudLogs,
  fetchCloudStyleProfile,
  loadLocalGarments,
  loadLocalLogs,
  loadLocalSettings,
  loadLocalStyleProfile,
  markCloudGarmentWorn,
  SAMPLE_GARMENTS,
  saveCloudGarment,
  saveCloudStyleProfile,
  saveLocalGarments,
  saveLocalLogs,
  saveLocalSettings,
  saveLocalStyleProfile,
  updateCloudGarment,
  updateCloudLocation,
  updateCloudReminder,
} from './services/closetStore';
import {
  Garment,
  GeneratedOutfit,
  OutfitLog,
  StyleProfile,
  TabId,
  TrendReport,
  UserSettings,
  WeatherData,
} from './types';
import { CaptureStudio } from './components/CaptureStudio';
import { ClosetView } from './components/ClosetView';
import { GarmentDetailSheet } from './components/GarmentDetailSheet';
import { OccasionsView } from './components/OccasionsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ActiveSeason, resolveActiveSeason, SeasonalEffects, SeasonMode } from './components/SeasonalEffects';
import { StyleAndHistoryView } from './components/StyleAndHistoryView';
import { TodayFeed } from './components/TodayFeed';

const TRENDS_CACHE_KEY = 'out_trends_cache_v1';
const OUTFITS_CACHE_KEY = 'out_daily_outfits_v1';
const SEASON_PREF_KEY = 'out_season_pref_v1';

const SEASON_ORDER: SeasonMode[] = ['auto', 'winter', 'rain', 'autumn', 'spring', 'summer'];

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'today', label: 'Hoy', icon: Sun },
  { id: 'closet', label: 'Clóset', icon: Shirt },
  { id: 'add', label: 'Añadir', icon: Plus },
  { id: 'occasions', label: 'Planes', icon: Calendar },
  { id: 'style', label: 'Estilo', icon: Sparkles },
];

export default function App() {
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<TabId>('today');

  const [seasonMode, setSeasonMode] = useState<SeasonMode>(() => {
    try {
      const saved = localStorage.getItem(SEASON_PREF_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { mode?: SeasonMode };
        if (parsed.mode && SEASON_ORDER.includes(parsed.mode)) return parsed.mode;
      }
    } catch {
      // ignore
    }
    return 'auto';
  });

  const [seasonalEnabled, setSeasonalEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SEASON_PREF_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { enabled?: boolean };
        if (typeof parsed.enabled === 'boolean') return parsed.enabled;
      }
    } catch {
      // ignore
    }
    return true;
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncingCloud, setSyncingCloud] = useState(false);

  const [settings, setSettings] = useState<UserSettings>(() => loadLocalSettings());
  const [garments, setGarments] = useState<Garment[]>(() => loadLocalGarments());
  const [logs, setLogs] = useState<OutfitLog[]>(() => loadLocalLogs());
  const [styleProfile, setStyleProfile] = useState<StyleProfile | null>(() => loadLocalStyleProfile());

  const [selectedGarment, setSelectedGarment] = useState<Garment | null>(null);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  const [trends, setTrends] = useState<TrendReport | null>(() => {
    try {
      const raw = localStorage.getItem(TRENDS_CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as TrendReport;
      if (parsed.date === new Date().toISOString().slice(0, 10)) return parsed;
      return null;
    } catch {
      return null;
    }
  });
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState('');

  const [dailyOutfits, setDailyOutfits] = useState<GeneratedOutfit[]>(() => {
    try {
      const raw = localStorage.getItem(OUTFITS_CACHE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as { date: string; outfits: GeneratedOutfit[] };
      if (parsed.date === new Date().toISOString().slice(0, 10)) return parsed.outfits;
      return [];
    } catch {
      return [];
    }
  });
  const [outfitsLoading, setOutfitsLoading] = useState(false);
  const [outfitError, setOutfitError] = useState('');

  const [analyzingStyle, setAnalyzingStyle] = useState(false);
  const [styleError, setStyleError] = useState('');

  const activeSeason: ActiveSeason = resolveActiveSeason(seasonMode, weather);

  const handleCycleSeason = () => {
    if (!seasonalEnabled) {
      setSeasonalEnabled(true);
      localStorage.setItem(SEASON_PREF_KEY, JSON.stringify({ mode: seasonMode, enabled: true }));
      return;
    }
    const idx = SEASON_ORDER.indexOf(seasonMode);
    const nextIdx = idx + 1;
    if (nextIdx >= SEASON_ORDER.length) {
      setSeasonalEnabled(false);
      setSeasonMode('auto');
      localStorage.setItem(SEASON_PREF_KEY, JSON.stringify({ mode: 'auto', enabled: false }));
    } else {
      const nextMode = SEASON_ORDER[nextIdx];
      setSeasonMode(nextMode);
      localStorage.setItem(SEASON_PREF_KEY, JSON.stringify({ mode: nextMode, enabled: true }));
    }
  };

  const syncWithCloud = useCallback(async (signedUser: User) => {
    if (!signedUser.emailVerified) return;
    setSyncingCloud(true);
    setAuthError('');
    try {
      const cloudSettings = await ensureUserDocument(
        signedUser.uid,
        signedUser.displayName || 'Mi Clóset'
      );
      setSettings(cloudSettings);
      saveLocalSettings(cloudSettings);

      let cloudGarments = await fetchCloudGarments(signedUser.uid);
      const cloudIds = new Set(cloudGarments.map((g) => g.id));
      const localUnsyncedGarments = loadLocalGarments().filter((g) => !cloudIds.has(g.id));
      if (localUnsyncedGarments.length > 0) {
        for (const item of localUnsyncedGarments) {
          await saveCloudGarment(signedUser.uid, { ...item, uid: signedUser.uid });
        }
        cloudGarments = await fetchCloudGarments(signedUser.uid);
      }
      setGarments(cloudGarments);
      saveLocalGarments(cloudGarments);

      let cloudLogs = await fetchCloudLogs(signedUser.uid);
      const cloudLogIds = new Set(cloudLogs.map((l) => l.id));
      const localUnsyncedLogs = loadLocalLogs().filter((l) => !cloudLogIds.has(l.id));
      if (localUnsyncedLogs.length > 0) {
        for (const logItem of localUnsyncedLogs) {
          await createCloudOutfitLog(signedUser.uid, { ...logItem, uid: signedUser.uid });
        }
        cloudLogs = await fetchCloudLogs(signedUser.uid);
      }
      setLogs(cloudLogs);
      saveLocalLogs(cloudLogs);

      const cloudStyle = await fetchCloudStyleProfile(signedUser.uid);
      const localStyle = loadLocalStyleProfile();
      if (cloudStyle) {
        setStyleProfile(cloudStyle);
        saveLocalStyleProfile(cloudStyle);
      } else if (localStyle) {
        await saveCloudStyleProfile(signedUser.uid, localStyle);
      }
    } catch (err) {
      console.error('Cloud sync failed:', err);
      setAuthError('No se pudo completar la sincronización con Firebase. Inténtalo de nuevo.');
    } finally {
      setSyncingCloud(false);
    }
  }, []);

  // 1. Auth & Cloud Sync
  useEffect(() => {
    getRedirectResult(auth).catch(() => {
      // Ignore empty redirect results
    });
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        await syncWithCloud(nextUser);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [syncWithCloud]);

  // 2. Fetch Live Weather (fast, free Open-Meteo API)
  const refreshWeather = useCallback(
    async (cityOverride?: string, useGps = false) => {
      setWeatherLoading(true);
      try {
        let queryUrl = `/api/weather?lat=${settings.lat}&lon=${settings.lon}&city=${encodeURIComponent(settings.city)}`;
        if (cityOverride) {
          queryUrl = `/api/weather?city=${encodeURIComponent(cityOverride)}&resolveCity=true`;
        } else if (useGps && 'geolocation' in navigator) {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 })
          );
          queryUrl = `/api/weather?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&city=${encodeURIComponent('Tu ubicación')}`;
        }

        const resp = await fetch(queryUrl);
        if (!resp.ok) throw new Error('Error de clima');
        const data = (await resp.json()) as WeatherData;
        setWeather(data);

        const nextSettings: UserSettings = {
          ...settings,
          city: data.city,
          lat: data.lat,
          lon: data.lon,
        };
        setSettings(nextSettings);
        saveLocalSettings(nextSettings);
        if (user?.emailVerified) {
          await updateCloudLocation(user.uid, nextSettings.displayName, data.city, data.lat, data.lon);
        }
      } catch (err) {
        console.error('Weather refresh failed:', err);
      } finally {
        setWeatherLoading(false);
      }
    },
    [settings, user]
  );

  // 3. Fetch Daily Trends on explicit user action (avoids unexpected background 429s on load)
  const refreshTrends = useCallback(async () => {
    setTrendsLoading(true);
    setTrendsError('');
    try {
      const resp = await fetch('/api/trends/daily', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weatherLabel: weather?.label,
          tempC: weather?.tempC,
          city: settings.city,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudieron consultar tendencias ahora.');
      }
      const report = data as TrendReport;
      setTrends(report);
      localStorage.setItem(TRENDS_CACHE_KEY, JSON.stringify(report));
    } catch (err) {
      setTrendsError(err instanceof Error ? err.message : 'Error consultando tendencias.');
    } finally {
      setTrendsLoading(false);
    }
  }, [weather, settings.city]);

  useEffect(() => {
    if (!authReady) return;
    refreshWeather();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady]);

  // 4. Morning Notification Schedule Check
  useEffect(() => {
    if (!settings.morningReminderEnabled || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const todayStr = new Date().toISOString().slice(0, 10);
    const lastNotif = localStorage.getItem('out_last_morning_notif');
    if (lastNotif === todayStr) return;

    const now = new Date();
    const [hh, mm] = (settings.morningReminderTime || '08:00').split(':').map(Number);
    if (now.getHours() > hh || (now.getHours() === hh && now.getMinutes() >= mm)) {
      localStorage.setItem('out_last_morning_notif', todayStr);
      new Notification('OUT · Tus outfits del día están listos', {
        body: weather
          ? `Hoy ${weather.tempC}°C (${weather.label}). Abre OUT para ver tus 3 combinaciones.`
          : 'Abre OUT para ver tus 3 combinaciones de hoy.',
        icon: '/pwa-192x192.png',
      });
    }
  }, [settings.morningReminderEnabled, settings.morningReminderTime, weather]);

  // 5. Generate 3 Daily Outfits
  const generateDailyOutfits = useCallback(async () => {
    if (garments.length < 2) return;
    setOutfitsLoading(true);
    setOutfitError('');
    try {
      const recentItemCombinations = logs.slice(0, 6).map((l) => l.itemIds);
      const resp = await fetch('/api/outfits/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closetItems: garments.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
            subCategory: g.subCategory,
            primaryColor: g.primaryColor,
            styles: g.styles,
            weatherSuitability: g.weatherSuitability,
            tempMinC: g.tempMinC,
            tempMaxC: g.tempMaxC,
            rainSafe: g.rainSafe,
            formality: g.formality,
            fabricFeel: g.fabricFeel,
            wearCount: g.wearCount,
            lastWornAt: g.lastWornAt,
          })),
          weather: weather ?? undefined,
          trends: trends?.trends ?? [],
          occasion: 'Día normal',
          recentItemCombinations,
          styleSummary: styleProfile?.summary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudieron armar los 3 outfits.');
      }
      const nextOutfits = data.outfits ?? [];
      setDailyOutfits(nextOutfits);
      localStorage.setItem(
        OUTFITS_CACHE_KEY,
        JSON.stringify({ date: new Date().toISOString().slice(0, 10), outfits: nextOutfits })
      );
    } catch (err) {
      setOutfitError(err instanceof Error ? err.message : 'Error generando outfits.');
    } finally {
      setOutfitsLoading(false);
    }
  }, [garments, logs, weather, trends, styleProfile]);

  // CRUD Handlers
  const handleSaveGarment = async (garment: Garment) => {
    const uid = user?.uid || 'local';
    const next = [{ ...garment, uid }, ...garments];
    setGarments(next);
    saveLocalGarments(next);
    if (user?.emailVerified) {
      await saveCloudGarment(user.uid, { ...garment, uid: user.uid });
    }
  };

  const handleUpdateGarment = async (updated: Garment) => {
    const next = garments.map((g) => (g.id === updated.id ? updated : g));
    setGarments(next);
    setSelectedGarment(updated);
    saveLocalGarments(next);
    if (user?.emailVerified) {
      await updateCloudGarment(user.uid, updated);
    }
  };

  const handleDeleteGarment = async (id: string) => {
    const next = garments.filter((g) => g.id !== id);
    setGarments(next);
    setSelectedGarment(null);
    saveLocalGarments(next);
    if (user?.emailVerified) {
      await deleteCloudGarment(user.uid, id);
    }
  };

  const handleLoadSampleCloset = async () => {
    const uid = user?.uid || 'local';
    const created: Garment[] = SAMPLE_GARMENTS.map((item, idx) => ({
      ...item,
      id: `sample_${Date.now()}_${idx}`,
      uid,
    }));
    const next = [...created, ...garments];
    setGarments(next);
    saveLocalGarments(next);
    if (user?.emailVerified) {
      for (const g of created) {
        await saveCloudGarment(user.uid, g);
      }
    }
  };

  const handleMarkOutfitWorn = async (outfit: GeneratedOutfit, occasion: string) => {
    const uid = user?.uid || 'local';
    const todayStr = new Date().toISOString().slice(0, 10);
    const log: OutfitLog = {
      id: `log_${Date.now()}`,
      uid,
      title: outfit.title,
      occasion,
      itemIds: outfit.itemIds,
      whyItWorks: outfit.whyItWorks,
      wornDate: todayStr,
      weatherTempC: weather?.tempC ?? 20,
    };

    const nextLogs = [log, ...logs];
    setLogs(nextLogs);
    saveLocalLogs(nextLogs);

    const wornSet = new Set(outfit.itemIds);
    const nextGarments = garments.map((g) =>
      wornSet.has(g.id)
        ? { ...g, wearCount: (g.wearCount || 0) + 1, lastWornAt: todayStr }
        : g
    );
    setGarments(nextGarments);
    saveLocalGarments(nextGarments);

    if (user?.emailVerified) {
      await createCloudOutfitLog(user.uid, log);
      for (const g of nextGarments) {
        if (wornSet.has(g.id)) {
          await markCloudGarmentWorn(user.uid, g.id, g.wearCount, todayStr);
        }
      }
    }
  };

  const handleAnalyzeStyle = async () => {
    if (garments.length === 0) return;
    setAnalyzingStyle(true);
    setStyleError('');
    try {
      const resp = await fetch('/api/style/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          closetItems: garments.map((g) => ({
            id: g.id,
            name: g.name,
            category: g.category,
            subCategory: g.subCategory,
            primaryColor: g.primaryColor,
            primaryColorHex: g.primaryColorHex,
            styles: g.styles,
            weatherSuitability: g.weatherSuitability,
            formality: g.formality,
            fabricFeel: g.fabricFeel,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Error analizando tu estilo.');
      }
      const profile: StyleProfile = {
        archetypeTitle: data.archetypeTitle,
        summary: data.summary,
        dominantPalette: data.dominantPalette ?? [],
        bestCombinations: data.bestCombinations ?? [],
        wardrobeGaps: data.wardrobeGaps ?? [],
        closetCountAtAnalysis: garments.length,
      };
      setStyleProfile(profile);
      saveLocalStyleProfile(profile);
      if (user?.emailVerified) {
        await saveCloudStyleProfile(user.uid, profile);
      }
    } catch (err) {
      setStyleError(err instanceof Error ? err.message : 'Error analizando estilo.');
    } finally {
      setAnalyzingStyle(false);
    }
  };

  const handleUpdateReminder = async (enabled: boolean, time: string) => {
    const next = { ...settings, morningReminderEnabled: enabled, morningReminderTime: time };
    setSettings(next);
    saveLocalSettings(next);
    if (user?.emailVerified) {
      await updateCloudReminder(user.uid, enabled, time);
    }
  };

  const handleSignInGoogle = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setAuthError('Safari bloqueó la ventana de Google. Abre el enlace en Safari y permite ventanas emergentes.');
        }
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `El dominio "${window.location.hostname}" aún no está autorizado en Firebase Authentication > Authorized domains.`
        );
      } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError('No se pudo conectar con Google. Inténtalo de nuevo.');
      }
      console.error('Google Sign-In failed:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleManualSync = async () => {
    if (user) {
      await syncWithCloud(user);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setAuthError('');
    setSettings(DEFAULT_USER_SETTINGS);
  };

  return (
    <div
      data-season={activeSeason}
      data-effects={seasonalEnabled ? 'on' : 'off'}
      className="min-h-screen texture-obsidian text-[#F4F3EF] flex flex-col relative"
    >
      {/* Seasonal Atmospheric Overlay & Typing Frost Crystals */}
      <SeasonalEffects season={activeSeason} enabled={seasonalEnabled} />

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="sticky top-0 z-30 h-[56px] bg-[#111216]/90 backdrop-blur-xl border-b border-white/10 pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="tactile-btn font-display text-2xl font-bold tracking-tight text-[#F4F3EF] whitespace-nowrap shrink-0"
          >
            OUT
          </button>

          {/* Zone 2: Desktop nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-[#F4F3EF] border-[#A855F7] font-semibold'
                      : 'text-[#9B9CA6] border-transparent hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden md:block">
              <button
                type="button"
                onClick={() => setActiveTab('add')}
                className="tactile-btn min-h-[40px] px-4 rounded-2xl bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
              >
                + Añadir prenda
              </button>
            </div>
            <div className="md:hidden">
              <PWAInstallButton variant="compact" />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-12">
        {activeTab === 'today' && (
          <TodayFeed
            garments={garments}
            weather={weather}
            weatherLoading={weatherLoading}
            trends={trends}
            trendsLoading={trendsLoading}
            trendsError={trendsError}
            outfits={dailyOutfits}
            outfitsLoading={outfitsLoading}
            outfitError={outfitError}
            logs={logs}
            styleProfile={styleProfile}
            activeSeason={activeSeason}
            seasonMode={seasonMode}
            seasonalEnabled={seasonalEnabled}
            onCycleSeason={handleCycleSeason}
            onRefreshWeather={refreshWeather}
            onRefreshTrends={refreshTrends}
            onGenerateOutfits={generateDailyOutfits}
            onMarkOutfitWorn={handleMarkOutfitWorn}
            onInspectGarment={setSelectedGarment}
            onAddNewGarment={() => setActiveTab('add')}
            onLoadSampleCloset={handleLoadSampleCloset}
          />
        )}

        {activeTab === 'closet' && (
          <ClosetView
            garments={garments}
            onSelectGarment={setSelectedGarment}
            onAddNew={() => setActiveTab('add')}
            onLoadSampleCloset={handleLoadSampleCloset}
          />
        )}

        {activeTab === 'add' && (
          <CaptureStudio
            uid={user?.uid || 'local'}
            onSaveGarment={handleSaveGarment}
            onDone={() => setActiveTab('closet')}
          />
        )}

        {activeTab === 'occasions' && (
          <OccasionsView
            garments={garments}
            weather={weather}
            trends={trends}
            logs={logs}
            styleSummary={styleProfile?.summary}
            onMarkOutfitWorn={handleMarkOutfitWorn}
            onInspectGarment={setSelectedGarment}
          />
        )}

        {activeTab === 'style' && (
          <StyleAndHistoryView
            garments={garments}
            logs={logs}
            styleProfile={styleProfile}
            analyzingStyle={analyzingStyle}
            styleError={styleError}
            settings={settings}
            userEmail={user?.email ?? null}
            authLoading={authLoading}
            authError={authError}
            syncingCloud={syncingCloud}
            onAnalyzeStyle={handleAnalyzeStyle}
            onUpdateReminder={handleUpdateReminder}
            onSignInGoogle={handleSignInGoogle}
            onSyncNow={handleManualSync}
            onSignOut={handleSignOut}
            onInspectGarment={setSelectedGarment}
          />
        )}
      </main>

      {/* iPhone Floating Obsidian Dock (<= 15% sticky height cap) */}
      <nav
        className="md:hidden fixed bottom-2.5 left-3 right-3 z-40 rounded-[26px] texture-denim/95 backdrop-blur-xl border border-white/14 shadow-2xl pb-safe"
        aria-label="Navegación móvil"
      >
        <div className="grid grid-cols-5 h-[62px] items-center px-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isAdd = item.id === 'add';
            if (isAdd) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-label="Añadir prenda"
                  className="tactile-btn flex flex-col items-center justify-center"
                >
                  <span
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center shadow-md transition-transform ${
                      active
                        ? 'bg-[#3B66FF] text-white scale-105'
                        : 'bg-[#8B5CF6] text-white'
                    }`}
                  >
                    <Icon className="w-5 h-5 stroke-[2.5]" />
                  </span>
                </button>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`tactile-btn min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-2xl ${
                  active ? 'text-[#B57BFF]' : 'text-white/65 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Garment Detail & Manual Edit Sheet */}
      {selectedGarment && (
        <GarmentDetailSheet
          garment={selectedGarment}
          onClose={() => setSelectedGarment(null)}
          onUpdate={handleUpdateGarment}
          onDelete={handleDeleteGarment}
        />
      )}

      {/* Offline Connectivity Indicator */}
      {!isOnline && (
        <div className="fixed bottom-24 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-2xl bg-[#1A1C23] border border-white/15 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          <WifiOff className="w-3.5 h-3.5 text-[#B57BFF]" />
          <span>Sin conexión · Mostrando tu clóset guardado</span>
        </div>
      )}
    </div>
  );
}
