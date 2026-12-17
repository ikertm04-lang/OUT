import React, { useMemo, useState } from 'react';
import { Plus, Search, Sparkles } from 'lucide-react';
import { CATEGORY_LABELS, Garment, GarmentCategory } from '../types';
import { GarmentCard } from './GarmentCard';

interface ClosetViewProps {
  garments: Garment[];
  onSelectGarment: (g: Garment) => void;
  onAddNew: () => void;
  onLoadSampleCloset: () => Promise<void>;
}

const FILTER_OPTIONS: Array<{ id: 'all' | GarmentCategory; label: string }> = [
  { id: 'all', label: 'Todo' },
  { id: 'top', label: 'Superior' },
  { id: 'bottom', label: 'Inferior' },
  { id: 'outerwear', label: 'Abrigos' },
  { id: 'footwear', label: 'Calzado' },
  { id: 'onepiece', label: 'Pieza única' },
  { id: 'accessory', label: 'Accesorios' },
];

export const ClosetView: React.FC<ClosetViewProps> = ({
  garments,
  onSelectGarment,
  onAddNew,
  onLoadSampleCloset,
}) => {
  const [filter, setFilter] = useState<'all' | GarmentCategory>('all');
  const [search, setSearch] = useState('');
  const [loadingSample, setLoadingSample] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return garments.filter((g) => {
      if (filter !== 'all' && g.category !== filter) return false;
      if (!q) return true;
      return (
        g.name.toLowerCase().includes(q) ||
        g.primaryColor.toLowerCase().includes(q) ||
        g.subCategory.toLowerCase().includes(q) ||
        g.styles.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [garments, filter, search]);

  const handleLoadSamples = async () => {
    setLoadingSample(true);
    try {
      await onLoadSampleCloset();
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F3EF]">
            Mi Clóset
          </h1>
          <p className="mt-1 text-sm text-[#9B9CA6] tabular-nums">
            {garments.length} {garments.length === 1 ? 'prenda archivada' : 'prendas archivadas'} · toca cualquier prenda para voltear o corregir
          </p>
        </div>
        <button
          type="button"
          onClick={onAddNew}
          className="tactile-btn min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Añadir prenda</span>
        </button>
      </div>

      {/* Search & Category Tabs */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#9B9CA6] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por prenda, color o estilo..."
            aria-label="Buscar en tu clóset"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-2xl bg-[#1A1C23] border border-white/12 text-sm text-[#F4F3EF] placeholder:text-[#9B9CA6] focus:outline-none focus:border-[#A855F7]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            const count =
              opt.id === 'all'
                ? garments.length
                : garments.filter((g) => g.category === opt.id).length;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`tactile-btn min-h-[40px] px-3.5 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#1A1C23] border border-white/10 text-[#9B9CA6] hover:text-white'
                }`}
              >
                {opt.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {garments.length === 0 ? (
        <div className="tactile-card texture-graphite rounded-3xl border border-white/10 p-8 text-center space-y-4">
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-lg font-semibold text-[#F4F3EF]">Tu clóset digital está vacío</h2>
            <p className="text-sm text-[#9B9CA6]">
              Toma fotos de frente y atrás de tus prendas reales o carga 5 básicos de estudio para probar el estilista ahora mismo.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onAddNew}
              className="tactile-btn min-h-[44px] px-5 inline-flex items-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA]"
            >
              <Plus className="w-4 h-4" />
              <span>Fotografiar primera prenda</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSamples}
              disabled={loadingSample}
              className="tactile-btn min-h-[44px] px-5 inline-flex items-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{loadingSample ? 'Cargando...' : 'Cargar 5 prendas de prueba'}</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-8 text-center text-sm text-[#9B9CA6]">
          No hay prendas en {filter === 'all' ? 'tu clóset' : CATEGORY_LABELS[filter]} que coincidan con "{search}".
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {filtered.map((garment, idx) => (
            <GarmentCard key={garment.id} garment={garment} index={idx} onSelect={onSelectGarment} />
          ))}
        </div>
      )}
    </div>
  );
};
