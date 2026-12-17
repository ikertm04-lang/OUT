import React, { useState } from 'react';
import { Check, Pencil, RotateCw, Trash2, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  FORMALITY_LABELS,
  Garment,
  GarmentCategory,
  GarmentFormality,
  WEATHER_LABELS,
  WeatherSuitability,
} from '../types';

interface GarmentDetailSheetProps {
  garment: Garment;
  onClose: () => void;
  onUpdate: (updated: Garment) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export const GarmentDetailSheet: React.FC<GarmentDetailSheetProps> = ({
  garment,
  onClose,
  onUpdate,
  onDelete,
}) => {
  const [showBack, setShowBack] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [name, setName] = useState(garment.name);
  const [category, setCategory] = useState<GarmentCategory>(garment.category);
  const [subCategory, setSubCategory] = useState(garment.subCategory);
  const [primaryColor, setPrimaryColor] = useState(garment.primaryColor);
  const [primaryColorHex, setPrimaryColorHex] = useState(garment.primaryColorHex);
  const [stylesText, setStylesText] = useState(garment.styles.join(', '));
  const [weatherSuitability, setWeatherSuitability] = useState<WeatherSuitability>(garment.weatherSuitability);
  const [tempMinC, setTempMinC] = useState(garment.tempMinC);
  const [tempMaxC, setTempMaxC] = useState(garment.tempMaxC);
  const [rainSafe, setRainSafe] = useState(garment.rainSafe);
  const [formality, setFormality] = useState<GarmentFormality>(garment.formality);
  const [fabricFeel, setFabricFeel] = useState(garment.fabricFeel);
  const [notes, setNotes] = useState(garment.notes);

  const hasBack = Boolean(garment.backImage && garment.backImage.trim().length > 0);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const styles = stylesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      await onUpdate({
        ...garment,
        name: name.trim() || garment.name,
        category,
        subCategory: subCategory.trim() || garment.subCategory,
        primaryColor: primaryColor.trim() || garment.primaryColor,
        primaryColorHex: /^#[0-9A-Fa-f]{6}$/.test(primaryColorHex) ? primaryColorHex : garment.primaryColorHex,
        styles: styles.length > 0 ? styles : ['Casual'],
        weatherSuitability,
        tempMinC: Number(tempMinC),
        tempMaxC: Number(tempMaxC),
        rainSafe,
        formality,
        fabricFeel: fabricFeel.trim() || garment.fabricFeel,
        notes: notes.trim(),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garment-sheet-title"
    >
      <div className="animate-spring-in w-full sm:max-w-2xl max-h-[92vh] bg-[#1A1C23] text-[#F4F3EF] rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col border border-white/12 shadow-2xl">
        <div className="pt-3 pb-2.5 px-5 border-b border-white/10 flex items-center justify-between texture-ribbed">
          <div className="min-w-0">
            <h2 id="garment-sheet-title" className="text-base font-semibold text-[#F4F3EF] truncate">
              {garment.name}
            </h2>
            <p className="text-xs text-[#9B9CA6]">
              {CATEGORY_LABELS[garment.category]} · {garment.subCategory}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              className="tactile-btn min-w-[44px] min-h-[44px] px-3 flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-[#F4F3EF] hover:bg-white/10"
            >
              <Pencil className="w-4 h-4 text-[#B57BFF]" />
              <span>{editing ? 'Ver ficha' : 'Corregir'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar prenda"
              className="tactile-btn min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl text-[#9B9CA6] hover:text-white hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {/* 3D Dual Face Studio Preview on Warm Mat */}
          <div className="relative bg-[#E6E2D8] texture-mat rounded-3xl border border-white/10 p-6 flex items-center justify-center min-h-[260px]">
            <div className="w-full h-60 flip-scene">
              <div className={`flip-inner ${showBack && hasBack ? 'is-flipped' : ''}`}>
                <div className="flip-face flex items-center justify-center">
                  <img
                    src={garment.frontImage}
                    alt={`${garment.name} - frente`}
                    referrerPolicy="no-referrer"
                    className="max-h-56 w-auto object-contain garment-sticker"
                  />
                </div>
                {hasBack && (
                  <div className="flip-face flip-face-back flex items-center justify-center">
                    <img
                      src={garment.backImage}
                      alt={`${garment.name} - espalda`}
                      referrerPolicy="no-referrer"
                      className="max-h-56 w-auto object-contain garment-sticker"
                    />
                  </div>
                )}
              </div>
            </div>

            {hasBack && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 bg-[#111216]/90 backdrop-blur-md rounded-2xl shadow-lg border border-white/12">
                <button
                  type="button"
                  onClick={() => setShowBack(false)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                    !showBack ? 'bg-[#8B5CF6] text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  Frente
                </button>
                <button
                  type="button"
                  onClick={() => setShowBack(true)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                    showBack ? 'bg-[#8B5CF6] text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Atrás</span>
                </button>
              </div>
            )}
          </div>

          {!editing ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-3.5 border-y border-white/10 text-sm">
                <div>
                  <div className="text-xs text-[#9B9CA6]">Color</div>
                  <div className="mt-1 flex items-center gap-2 font-semibold text-[#F4F3EF]">
                    <span
                      className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                      style={{ backgroundColor: garment.primaryColorHex }}
                    />
                    <span>{garment.primaryColor}</span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9B9CA6]">Clima ideal</div>
                  <div className="mt-1 font-semibold tabular-nums text-[#F4F3EF]">
                    {WEATHER_LABELS[garment.weatherSuitability]} · {garment.tempMinC}°–{garment.tempMaxC}°C
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#9B9CA6]">Formalidad</div>
                  <div className="mt-1 font-semibold text-[#F4F3EF]">{FORMALITY_LABELS[garment.formality]}</div>
                </div>
                <div>
                  <div className="text-xs text-[#9B9CA6]">Textura / tela</div>
                  <div className="mt-1 font-semibold text-[#F4F3EF]">{garment.fabricFeel}</div>
                </div>
                <div>
                  <div className="text-xs text-[#9B9CA6]">Lluvia ligera</div>
                  <div className="mt-1 font-semibold text-[#F4F3EF]">{garment.rainSafe ? 'Apta' : 'Evitar'}</div>
                </div>
                <div>
                  <div className="text-xs text-[#9B9CA6]">Registro de uso</div>
                  <div className="mt-1 font-semibold tabular-nums text-[#B57BFF]">
                    {garment.wearCount} {garment.wearCount === 1 ? 'vez' : 'veces'}
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs text-[#9B9CA6]">Estilos reconocidos</div>
                <p className="mt-1 text-sm font-semibold text-[#F4F3EF]">{garment.styles.join(' · ')}</p>
              </div>

              {garment.notes && (
                <div className="p-3.5 rounded-2xl bg-[#22252E] border border-white/10">
                  <div className="text-xs font-medium text-[#9B9CA6]">Nota de estilista</div>
                  <p className="mt-1 text-sm text-[#E5E4DF] leading-relaxed">{garment.notes}</p>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="tactile-btn min-h-[44px] px-4 flex items-center gap-2 rounded-2xl text-sm font-medium text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Eliminar prenda</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDelete(garment.id)}
                      className="tactile-btn min-h-[44px] px-4 rounded-2xl bg-red-600 text-white text-sm font-medium hover:bg-red-700"
                    >
                      Confirmar eliminación
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[44px] px-3 rounded-2xl text-sm text-[#9B9CA6] hover:bg-white/10"
                    >
                      Cancelar
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="tactile-btn min-h-[44px] px-5 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED]"
                >
                  Corregir datos
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Nombre de la prenda
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    maxLength={120}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                  />
                </label>

                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Categoría
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as GarmentCategory)}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Subcategoría
                  <input
                    type="text"
                    value={subCategory}
                    onChange={(e) => setSubCategory(e.target.value)}
                    maxLength={60}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                  />
                </label>

                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <label className="block text-xs font-medium text-[#9B9CA6]">
                    Color principal
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      maxLength={40}
                      className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#9B9CA6]">
                    Tono
                    <input
                      type="color"
                      value={primaryColorHex}
                      onChange={(e) => setPrimaryColorHex(e.target.value)}
                      className="mt-1 w-12 h-[44px] rounded-xl border border-white/15 p-1 bg-[#22252E] cursor-pointer"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Clima ideal
                  <select
                    value={weatherSuitability}
                    onChange={(e) => setWeatherSuitability(e.target.value as WeatherSuitability)}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                  >
                    {Object.entries(WEATHER_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Formalidad
                  <select
                    value={formality}
                    onChange={(e) => setFormality(e.target.value as GarmentFormality)}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                  >
                    {Object.entries(FORMALITY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-xs font-medium text-[#9B9CA6]">
                    Temp. mín (°C)
                    <input
                      type="number"
                      value={tempMinC}
                      onChange={(e) => setTempMinC(Number(e.target.value))}
                      className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] tabular-nums"
                    />
                  </label>
                  <label className="block text-xs font-medium text-[#9B9CA6]">
                    Temp. máx (°C)
                    <input
                      type="number"
                      value={tempMaxC}
                      onChange={(e) => setTempMaxC(Number(e.target.value))}
                      className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] tabular-nums"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-[#9B9CA6]">
                  Material / tela
                  <input
                    type="text"
                    value={fabricFeel}
                    onChange={(e) => setFabricFeel(e.target.value)}
                    maxLength={80}
                    className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF]"
                  />
                </label>
              </div>

              <label className="block text-xs font-medium text-[#9B9CA6]">
                Estilos (separados por coma)
                <input
                  type="text"
                  value={stylesText}
                  onChange={(e) => setStylesText(e.target.value)}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF]"
                />
              </label>

              <label className="flex items-center gap-2.5 text-sm text-[#F4F3EF] min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={rainSafe}
                  onChange={(e) => setRainSafe(e.target.checked)}
                  className="w-4 h-4 accent-[#A855F7]"
                />
                <span>Apta para lluvia ligera</span>
              </label>

              <label className="block text-xs font-medium text-[#9B9CA6]">
                Notas de estilista
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  maxLength={400}
                  className="mt-1 w-full p-3 rounded-xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="min-h-[44px] px-4 rounded-2xl text-sm font-medium text-[#9B9CA6] hover:bg-white/10"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="tactile-btn min-h-[44px] px-5 flex items-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA] disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'Guardando...' : 'Guardar correcciones'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
