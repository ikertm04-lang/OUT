import React, { useState } from 'react';
import { RotateCw, Shirt } from 'lucide-react';
import { CATEGORY_LABELS, Garment, WEATHER_LABELS } from '../types';

interface GarmentCardProps {
  garment: Garment;
  onSelect: (garment: Garment) => void;
  index?: number;
}

const CATEGORY_MAT_TINTS: Record<Garment['category'], string> = {
  top: 'bg-[#DCE3F8]',
  bottom: 'bg-[#E8DDF8]',
  outerwear: 'bg-[#EAE5DC]',
  footwear: 'bg-[#F5DFD6]',
  onepiece: 'bg-[#E3DCF7]',
  accessory: 'bg-[#D7ECE6]',
};

export const GarmentCard: React.FC<GarmentCardProps> = ({ garment, onSelect, index = 0 }) => {
  const [showBack, setShowBack] = useState(false);
  const [frontError, setFrontError] = useState(false);
  const [backError, setBackError] = useState(false);

  const hasBack = Boolean(garment.backImage && garment.backImage.trim().length > 0);
  const matTint = CATEGORY_MAT_TINTS[garment.category] || 'bg-[#E7E4DC]';

  return (
    <article
      style={{ animationDelay: `${Math.min(index * 35, 240)}ms` }}
      className="group tactile-card animate-spring-in bg-[#1A1C23] rounded-3xl border border-white/10 p-2.5 flex flex-col gap-2"
    >
      <div className={`relative aspect-square ${matTint} texture-mat rounded-2xl p-3.5 overflow-hidden`}>
        <button
          type="button"
          onClick={() => onSelect(garment)}
          className="w-full h-full flip-scene focus-visible:outline-2 focus-visible:outline-[#A855F7] rounded-xl"
          aria-label={`Ver detalles de ${garment.name}`}
        >
          <div className={`flip-inner ${showBack && hasBack ? 'is-flipped' : ''}`}>
            <div className="flip-face flex items-center justify-center p-1">
              {!frontError && garment.frontImage ? (
                <img
                  src={garment.frontImage}
                  alt={`${garment.name} (frente)`}
                  referrerPolicy="no-referrer"
                  onError={() => setFrontError(true)}
                  className="w-full h-full object-contain garment-sticker transition-transform duration-200 group-hover:scale-[1.04]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#4B4C54]">
                  <Shirt className="w-8 h-8 opacity-60" />
                  <span className="text-xs font-medium text-center px-2 truncate max-w-full">{garment.name}</span>
                </div>
              )}
            </div>

            {hasBack && (
              <div className="flip-face flip-face-back flex items-center justify-center p-1">
                {!backError ? (
                  <img
                    src={garment.backImage}
                    alt={`${garment.name} (espalda)`}
                    referrerPolicy="no-referrer"
                    onError={() => setBackError(true)}
                    className="w-full h-full object-contain garment-sticker transition-transform duration-200 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#4B4C54]">
                    <Shirt className="w-8 h-8 opacity-60" />
                    <span className="text-xs font-medium">Atrás</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </button>

        {hasBack && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowBack((prev) => !prev);
            }}
            aria-label={showBack ? 'Ver frente de la prenda' : 'Ver espalda de la prenda'}
            className="tactile-btn absolute top-2 right-2 min-w-[40px] min-h-[36px] px-2.5 flex items-center gap-1 rounded-xl bg-[#111216]/85 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-[#F4F3EF]"
          >
            <RotateCw className={`w-3.5 h-3.5 transition-transform duration-300 ${showBack ? 'rotate-180 text-[#B57BFF]' : ''}`} />
            <span>{showBack ? 'Atrás' : 'Frente'}</span>
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelect(garment)}
        className="px-1.5 pb-1.5 text-left flex-1 flex flex-col justify-between gap-2 focus-visible:outline-2 focus-visible:outline-[#A855F7] rounded-xl"
      >
        <div>
          <h3 className="text-sm font-semibold text-[#F4F3EF] line-clamp-1 tracking-[0.005em]">
            {garment.name}
          </h3>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#9B9CA6] truncate">
            <span>{CATEGORY_LABELS[garment.category]}</span>
            <span aria-hidden="true">·</span>
            <span>{WEATHER_LABELS[garment.weatherSuitability]}</span>
          </div>
        </div>

        <div className="pt-2 border-t border-white/8 flex items-center justify-between text-xs text-[#9B9CA6]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
              style={{ backgroundColor: garment.primaryColorHex }}
              aria-hidden="true"
            />
            <span className="truncate font-medium text-[#E5E4DF]">{garment.primaryColor}</span>
          </div>
          <span className="font-mono text-[11px] tabular-nums shrink-0 text-[#B57BFF]">
            {garment.wearCount} {garment.wearCount === 1 ? 'uso' : 'usos'}
          </span>
        </div>
      </button>
    </article>
  );
};
