import React, { useMemo, useState } from 'react';
import { Calendar, Sparkles } from 'lucide-react';
import { Garment, GeneratedOutfit, OutfitLog, TrendReport, WeatherData } from '../types';
import { OutfitCard } from './OutfitCard';

interface OccasionsViewProps {
  garments: Garment[];
  weather: WeatherData | null;
  trends: TrendReport | null;
  logs: OutfitLog[];
  styleSummary?: string;
  onMarkOutfitWorn: (outfit: GeneratedOutfit, occasion: string) => Promise<void>;
  onInspectGarment: (garment: Garment) => void;
}

const PRESET_OCCASIONS = [
  'Concierto de noche',
  'Cena especial',
  'Primera cita',
  'Fiesta o bar',
  'Junta creativa',
  'Viaje de fin de semana',
];

export const OccasionsView: React.FC<OccasionsViewProps> = ({
  garments,
  weather,
  trends,
  logs,
  styleSummary,
  onMarkOutfitWorn,
  onInspectGarment,
}) => {
  const [selectedPlan, setSelectedPlan] = useState(PRESET_OCCASIONS[0]);
  const [customPlan, setCustomPlan] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [outfits, setOutfits] = useState<GeneratedOutfit[]>([]);

  const closetById = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);
  const todayStr = new Date().toISOString().slice(0, 10);
  const wornTodayTitles = useMemo(
    () => new Set(logs.filter((l) => l.wornDate === todayStr).map((l) => l.title)),
    [logs, todayStr]
  );

  const activeOccasion = customPlan.trim() || selectedPlan;

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (garments.length < 2) {
      setError('Agrega al menos 2 prendas a tu clóset para armar looks de ocasión.');
      return;
    }
    setLoading(true);
    setError('');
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
          occasion: activeOccasion,
          recentItemCombinations,
          styleSummary,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudieron generar opciones para el plan.');
      }
      setOutfits(data.outfits ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error generando looks.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F3EF]">
          Ocasiones especiales
        </h1>
        <p className="mt-1 text-sm text-[#9B9CA6]">
          Elige tu plan y OUT arma 3 opciones exactas con tu clóset para ese contexto y el clima actual.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {PRESET_OCCASIONS.map((preset) => {
            const active = !customPlan.trim() && selectedPlan === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCustomPlan('');
                  setSelectedPlan(preset);
                }}
                className={`tactile-btn min-h-[40px] px-3.5 rounded-2xl text-xs font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#22252E] text-[#F4F3EF] border border-white/10 hover:bg-white/10'
                }`}
              >
                {preset}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Calendar className="w-4 h-4 text-[#9B9CA6] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={customPlan}
              onChange={(e) => setCustomPlan(e.target.value)}
              placeholder="O escribe tu plan (ej. Cena en terraza con frío ligero)"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] placeholder:text-[#9B9CA6] focus:outline-none focus:border-[#A855F7]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || garments.length < 2}
            className="tactile-btn min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{loading ? 'Armando looks...' : `Proponer para "${activeOccasion}"`}</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {outfits.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {outfits.map((outfit, idx) => (
            <OutfitCard
              key={`${outfit.title}_${idx}`}
              index={idx}
              outfit={outfit}
              closetById={closetById}
              isWornToday={wornTodayTitles.has(outfit.title)}
              onMarkWorn={(o) => onMarkOutfitWorn(o, activeOccasion)}
              onInspectGarment={onInspectGarment}
            />
          ))}
        </div>
      )}
    </div>
  );
};
