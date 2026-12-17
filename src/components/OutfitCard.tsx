import React, { useState } from 'react';
import { Check, RotateCw, Shirt } from 'lucide-react';
import { CATEGORY_LABELS, Garment, GeneratedOutfit } from '../types';

interface OutfitCardProps {
  index: number;
  outfit: GeneratedOutfit;
  closetById: Map<string, Garment>;
  isWornToday?: boolean;
  onMarkWorn: (outfit: GeneratedOutfit) => Promise<void>;
  onInspectGarment: (garment: Garment) => void;
}

const LOOK_ACCENTS = [
  { num: 'text-[#6E8BFF]', stage: 'bg-[#DCE3F8]' },
  { num: 'text-[#FF7A59]', stage: 'bg-[#F5DFD6]' },
  { num: 'text-[#B57BFF]', stage: 'bg-[#E8DDF8]' },
];

export const OutfitCard: React.FC<OutfitCardProps> = ({
  index,
  outfit,
  closetById,
  isWornToday = false,
  onMarkWorn,
  onInspectGarment,
}) => {
  const [logging, setLogging] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const accent = LOOK_ACCENTS[index % LOOK_ACCENTS.length];

  const garments = outfit.itemIds
    .map((id) => closetById.get(id))
    .filter((g): g is Garment => Boolean(g));

  const handleWear = async () => {
    setLogging(true);
    try {
      await onMarkWorn(outfit);
    } finally {
      setLogging(false);
    }
  };

  return (
    <article
      style={{ animationDelay: `${index * 65}ms` }}
      className="tactile-card animate-spring-in bg-[#1A1C23] rounded-3xl border border-white/10 p-5 flex flex-col justify-between gap-4"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums">
              <span className={`font-semibold ${accent.num}`}>0{index + 1}</span>
              <span aria-hidden="true" className="text-[#9B9CA6]">·</span>
              <span className="text-[#9B9CA6] truncate">{outfit.vibe}</span>
            </div>
            <h3 className="mt-1 text-lg font-semibold text-[#F4F3EF] leading-snug tracking-[0.005em]">
              {outfit.title}
            </h3>
          </div>
        </div>

        {/* Garments Collage Sticker Board */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {garments.map((item) => {
            const hasBack = Boolean(item.backImage && item.backImage.trim().length > 0);
            const showBack = Boolean(flippedIds[item.id] && hasBack);
            const src = showBack ? item.backImage : item.frontImage;

            return (
              <div
                key={item.id}
                className={`relative ${accent.stage} texture-mat rounded-2xl p-2.5 flex flex-col items-center justify-between gap-1.5`}
              >
                <button
                  type="button"
                  onClick={() => onInspectGarment(item)}
                  className="w-full aspect-square flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#3B66FF] rounded-xl"
                  aria-label={`Ver ${item.name}`}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain garment-sticker transition-transform duration-200 hover:scale-105"
                    />
                  ) : (
                    <Shirt className="w-6 h-6 text-[#4B4C54]" />
                  )}
                </button>
                <div className="w-full text-center">
                  <div className="text-[11px] font-semibold text-[#141418] truncate">{item.name}</div>
                  <div className="text-[10px] text-[#55565E] truncate">{CATEGORY_LABELS[item.category]}</div>
                </div>
                {hasBack && (
                  <button
                    type="button"
                    onClick={() =>
                      setFlippedIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    aria-label="Voltear prenda"
                    className="tactile-btn absolute top-1.5 right-1.5 w-7 h-7 rounded-xl bg-[#111216]/85 border border-white/15 flex items-center justify-center text-white shadow-sm"
                  >
                    <RotateCw className={`w-3 h-3 transition-transform duration-300 ${showBack ? 'rotate-180 text-[#B57BFF]' : ''}`} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Stylist Rationale */}
        <div className="space-y-2.5 text-sm">
          <div className="p-3.5 rounded-2xl bg-[#22252E] border border-white/8">
            <div className="text-xs font-medium text-[#9B9CA6]">Por qué funciona</div>
            <p className="mt-0.5 text-[#E5E4DF] leading-relaxed">{outfit.whyItWorks}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
            <div>
              <span className="text-[#9B9CA6]">Cómo llevarlo: </span>
              <span className="text-[#F4F3EF] font-semibold">{outfit.stylingTip}</span>
            </div>
            <div>
              <span className="text-[#9B9CA6]">Clima: </span>
              <span className="text-[#F4F3EF] font-semibold">{outfit.weatherMatchNote}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tactile Action */}
      <button
        type="button"
        onClick={handleWear}
        disabled={logging || isWornToday}
        className={`tactile-btn w-full min-h-[46px] rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 ${
          isWornToday
            ? 'bg-[#8B5CF6] text-white cursor-default'
            : 'bg-[#3B66FF] text-white hover:bg-[#2F58EA] disabled:opacity-50'
        }`}
      >
        <Check className="w-4 h-4" />
        <span>
          {isWornToday
            ? 'Puesto hoy'
            : logging
            ? 'Registrando uso...'
            : 'Me pongo este hoy'}
        </span>
      </button>
    </article>
  );
};
