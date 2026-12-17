import React, { useMemo, useState } from 'react';
import {
  Cloud,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  ExternalLink,
  LocateFixed,
  Plus,
  RefreshCw,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import {
  Garment,
  GeneratedOutfit,
  OutfitLog,
  StyleProfile,
  TrendReport,
  WeatherData,
} from '../types';
import { OutfitCard } from './OutfitCard';
import { ActiveSeason, SEASON_LABELS, SeasonMode } from './SeasonalEffects';

interface TodayFeedProps {
  garments: Garment[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  trends: TrendReport | null;
  trendsLoading: boolean;
  trendsError: string;
  outfits: GeneratedOutfit[];
  outfitsLoading: boolean;
  outfitError: string;
  logs: OutfitLog[];
  styleProfile: StyleProfile | null;
  activeSeason: ActiveSeason;
  seasonMode: SeasonMode;
  seasonalEnabled: boolean;
  onCycleSeason: () => void;
  onRefreshWeather: (city?: string, useGps?: boolean) => Promise<void>;
  onRefreshTrends: () => Promise<void>;
  onGenerateOutfits: () => Promise<void>;
  onMarkOutfitWorn: (outfit: GeneratedOutfit, occasion: string) => Promise<void>;
  onInspectGarment: (garment: Garment) => void;
  onAddNewGarment: () => void;
  onLoadSampleCloset: () => Promise<void>;
}

function WeatherIcon({ condition }: { condition: WeatherData['condition'] }) {
  switch (condition) {
    case 'clear':
      return <Sun className="w-6 h-6 text-[#FF6B42]" />;
    case 'rain':
      return <CloudRain className="w-6 h-6 text-[#6E8BFF]" />;
    case 'storm':
      return <CloudLightning className="w-6 h-6 text-[#B57BFF]" />;
    case 'snow':
      return <CloudSnow className="w-6 h-6 text-sky-300" />;
    default:
      return <Cloud className="w-6 h-6 text-white/85" />;
  }
}

export const TodayFeed: React.FC<TodayFeedProps> = ({
  garments,
  weather,
  weatherLoading,
  trends,
  trendsLoading,
  trendsError,
  outfits,
  outfitsLoading,
  outfitError,
  logs,
  activeSeason,
  seasonMode,
  seasonalEnabled,
  onCycleSeason,
  onRefreshWeather,
  onRefreshTrends,
  onGenerateOutfits,
  onMarkOutfitWorn,
  onInspectGarment,
  onAddNewGarment,
  onLoadSampleCloset,
}) => {
  const [cityInput, setCityInput] = useState('');
  const [editingCity, setEditingCity] = useState(false);
  const [loadingSamples, setLoadingSamples] = useState(false);

  const closetById = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const wornTodayTitles = useMemo(
    () => new Set(logs.filter((l) => l.wornDate === todayStr).map((l) => l.title)),
    [logs, todayStr]
  );

  const handleCitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityInput.trim()) return;
    await onRefreshWeather(cityInput.trim(), false);
    setEditingCity(false);
    setCityInput('');
  };

  const handleSampleLoad = async () => {
    setLoadingSamples(true);
    try {
      await onLoadSampleCloset();
    } finally {
      setLoadingSamples(false);
    }
  };

  const weatherAccentBg =
    activeSeason === 'winter' && seasonalEnabled
      ? 'from-[#141A29] via-[#1B2844] to-[#233B66]'
      : weather?.condition === 'clear'
      ? 'from-[#1B1E2A] via-[#222B4A] to-[#2F417A]'
      : weather?.condition === 'rain' || weather?.condition === 'storm'
      ? 'from-[#171B2A] via-[#1E2E5C] to-[#2950CC]'
      : 'from-[#1A1C23] via-[#222532] to-[#2B3042]';

  return (
    <div className="space-y-8">
      {/* Hero Header + Tactile Textured Weather Deck */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#F4F3EF] text-balance">
              Tus 3 outfits de hoy
            </h1>
            <p className="mt-1 text-sm text-[#9B9CA6]">
              Combinados con tu propia ropa, ajustados al clima y a lo que se está usando hoy.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateOutfits}
            disabled={outfitsLoading || garments.length < 2}
            className="tactile-btn min-h-[46px] px-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{outfitsLoading ? 'Armando 3 looks...' : outfits.length > 0 ? 'Nuevas opciones' : 'Armar 3 outfits'}</span>
          </button>
        </div>

        {/* Tactile Dark Denim Weather Card */}
        <div
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-br ${weatherAccentBg} ${
            activeSeason === 'winter' && seasonalEnabled
              ? 'border border-sky-300/30 frost-card-cap'
              : 'border border-white/12'
          } text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl`}
        >
          <div className="absolute inset-0 texture-denim opacity-60 pointer-events-none" />
          <div className="relative z-10">
            {weather ? (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 flex items-center justify-center">
                    <WeatherIcon condition={weather.condition} />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-3xl font-semibold font-mono tabular-nums text-white">
                        {weather.tempC}°C
                      </span>
                      <span className="text-sm font-medium text-white/85">{weather.label}</span>
                    </div>
                    <div className="text-xs text-white/65">{weather.city}</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-white/85 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Droplets className="w-3.5 h-3.5 text-[#B57BFF]" />
                    Lluvia {weather.rainProbability}%
                  </span>
                  <span>
                    Mín {weather.tempMinC}° / Máx {weather.tempMaxC}°
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Wind className="w-3.5 h-3.5 text-white/70" />
                    {weather.windKmh} km/h
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-white/75">
                {weatherLoading ? 'Consultando clima actual...' : 'Sin datos de clima aún'}
              </div>
            )}
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCycleSeason}
              title="Cambiar animación de temporada"
              className={`tactile-btn min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border text-xs font-medium whitespace-nowrap ${
                seasonalEnabled
                  ? activeSeason === 'winter'
                    ? 'bg-sky-400/15 border-sky-300/35 text-sky-100 hover:bg-sky-400/25'
                    : 'bg-white/12 border-white/18 text-white hover:bg-white/20'
                  : 'bg-white/6 border-white/10 text-white/55 hover:text-white'
              }`}
            >
              <CloudSnow className="w-3.5 h-3.5" />
              <span>
                {seasonalEnabled
                  ? seasonMode === 'auto'
                    ? `Clima: ${SEASON_LABELS[activeSeason]}`
                    : SEASON_LABELS[seasonMode]
                  : 'Efectos off'}
              </span>
            </button>

            {editingCity ? (
              <form onSubmit={handleCitySubmit} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="Tu ciudad (ej. Madrid)"
                  className="min-h-[40px] px-3 rounded-xl bg-[#111216] border border-white/20 text-xs text-white w-40 focus:outline-none focus:border-[#A855F7]"
                />
                <button
                  type="submit"
                  className="tactile-btn min-h-[40px] px-3 rounded-xl bg-[#8B5CF6] text-white text-xs font-semibold hover:bg-[#7C3AED]"
                >
                  Ir
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingCity(true)}
                className="tactile-btn min-h-[40px] px-3.5 rounded-xl bg-white/12 border border-white/15 text-xs font-medium text-white hover:bg-white/20 whitespace-nowrap"
              >
                Cambiar ciudad
              </button>
            )}
            <button
              type="button"
              onClick={() => onRefreshWeather(undefined, true)}
              disabled={weatherLoading}
              aria-label="Usar mi ubicación GPS para el clima"
              className="tactile-btn min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/12 border border-white/15 text-white hover:bg-white/20 disabled:opacity-50"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Primary Section: 3 Outfits del Día */}
      <section className="space-y-4">
        {outfitError && (
          <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/30 text-sm text-red-200">
            {outfitError}
          </div>
        )}

        {garments.length < 2 ? (
          <div className="tactile-card texture-graphite rounded-3xl border border-white/10 p-8 text-center space-y-5">
            <div className="max-w-lg mx-auto space-y-2">
              <h2 className="text-xl font-semibold text-[#F4F3EF]">
                Agrega al menos 2 prendas para armar tus 3 outfits
              </h2>
              <p className="text-sm text-[#9B9CA6]">
                Fotografía tu propia ropa (frente y atrás) o carga nuestro clóset de estudio con 5 básicos para probarlo al instante.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onAddNewGarment}
                className="tactile-btn min-h-[46px] px-5 inline-flex items-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA]"
              >
                <Plus className="w-4 h-4" />
                <span>Subir mi ropa</span>
              </button>
              <button
                type="button"
                onClick={handleSampleLoad}
                disabled={loadingSamples}
                className="tactile-btn min-h-[46px] px-5 inline-flex items-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{loadingSamples ? 'Cargando prendas...' : 'Cargar 5 prendas de estudio'}</span>
              </button>
            </div>
          </div>
        ) : outfitsLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((n) => (
              <div key={n} className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 space-y-4 animate-pulse">
                <div className="h-4 w-32 bg-white/10 rounded" />
                <div className="h-6 w-48 bg-white/15 rounded" />
                <div className="grid grid-cols-3 gap-2">
                  <div className="aspect-square bg-white/8 rounded-2xl" />
                  <div className="aspect-square bg-white/8 rounded-2xl" />
                  <div className="aspect-square bg-white/8 rounded-2xl" />
                </div>
                <div className="h-14 bg-white/8 rounded-2xl" />
              </div>
            ))}
          </div>
        ) : outfits.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {outfits.map((outfit, idx) => (
              <OutfitCard
                key={`${outfit.title}_${idx}`}
                index={idx}
                outfit={outfit}
                closetById={closetById}
                isWornToday={wornTodayTitles.has(outfit.title)}
                onMarkWorn={(o) => onMarkOutfitWorn(o, 'Día normal')}
                onInspectGarment={onInspectGarment}
              />
            ))}
          </div>
        ) : (
          <div className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-8 text-center space-y-4">
            <p className="text-sm text-[#9B9CA6]">
              Tienes <span className="font-semibold text-[#F4F3EF] tabular-nums">{garments.length}</span> prendas listas. Genera tus 3 combinaciones para el clima de hoy.
            </p>
            <button
              type="button"
              onClick={onGenerateOutfits}
              className="tactile-btn min-h-[46px] px-6 inline-flex items-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA]"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generar 3 outfits ahora</span>
            </button>
          </div>
        )}
      </section>

      {/* Daily Trends Strip (Pinterest & Fashion Editorial Search Grounding) */}
      <section className="space-y-4 pt-4 border-t border-white/10">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F3EF]">Tendencias de hoy</h2>
            <p className="text-xs text-[#9B9CA6]">
              Búsqueda en vivo en Pinterest y medios de moda para inspirar tus combinaciones.
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshTrends}
            disabled={trendsLoading}
            className="tactile-btn min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-[#1A1C23] text-xs font-semibold text-[#F4F3EF] hover:bg-[#22252E] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#B57BFF] ${trendsLoading ? 'animate-spin' : ''}`} />
            <span>{trendsLoading ? 'Buscando...' : trends ? 'Actualizar' : 'Explorar hoy'}</span>
          </button>
        </div>

        {trendsError && (
          <div className="p-3.5 rounded-2xl bg-amber-950/60 border border-amber-500/30 text-xs text-amber-200">
            {trendsError}
          </div>
        )}

        {trends ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {trends.trends.map((t, idx) => {
                const accentColors = ['text-[#6E8BFF]', 'text-[#B57BFF]', 'text-[#FF6B42]', 'text-[#38BDF8]'];
                return (
                  <div
                    key={idx}
                    className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-4 space-y-2"
                  >
                    <div className={`text-xs font-semibold ${accentColors[idx % accentColors.length]}`}>
                      {t.aesthetic}
                    </div>
                    <h3 className="text-sm font-semibold text-[#F4F3EF] leading-snug">{t.title}</h3>
                    <p className="text-xs text-[#9B9CA6] leading-relaxed">{t.whyNow}</p>
                    {t.keyPieces.length > 0 && (
                      <div className="pt-1 text-[11px] text-[#E5E4DF] font-medium">
                        Claves: {t.keyPieces.join(' · ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {trends.sources.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#9B9CA6]">
                <span>Fuentes consultadas:</span>
                {trends.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#F4F3EF] hover:text-[#B57BFF] underline underline-offset-2"
                  >
                    <span className="truncate max-w-[180px]">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-[#9B9CA6]">
              {trendsLoading
                ? 'Revisando tendencias actuales en Pinterest y sitios de moda...'
                : 'Consulta qué se está usando hoy en Pinterest y street style antes de armar tus looks.'}
            </p>
            {!trendsLoading && (
              <button
                type="button"
                onClick={onRefreshTrends}
                className="tactile-btn min-h-[42px] px-4 rounded-2xl bg-[#3B66FF] text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Buscar tendencias de hoy
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
