import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, RotateCcw, Scissors, Sparkles, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  FORMALITY_LABELS,
  Garment,
  GarmentCategory,
  GarmentFormality,
  WEATHER_LABELS,
  WeatherSuitability,
} from '../types';
import { compressForAI, fileToBase64, processGarmentCutout } from '../utils/cutout';

interface CaptureStudioProps {
  uid: string;
  onSaveGarment: (garment: Garment) => Promise<void>;
  onDone: () => void;
}

interface AnalyzedMeta {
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
  frontBbox?: number[];
  backBbox?: number[];
}

export const CaptureStudio: React.FC<CaptureStudioProps> = ({ uid, onSaveGarment, onDone }) => {
  const [frontRaw, setFrontRaw] = useState('');
  const [backRaw, setBackRaw] = useState('');
  const [frontCutout, setFrontCutout] = useState('');
  const [backCutout, setBackCutout] = useState('');
  const [frontBbox, setFrontBbox] = useState<number[] | undefined>(undefined);
  const [backBbox, setBackBbox] = useState<number[] | undefined>(undefined);
  const [cutoutTolerance, setCutoutTolerance] = useState(36);

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [meta, setMeta] = useState<AnalyzedMeta | null>(null);

  // Live camera state for desktop or mobile direct capture
  const [cameraSide, setCameraSide] = useState<'front' | 'back' | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraSide(null);
  };

  const startLiveCamera = async (side: 'front' | 'back') => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraSide(side);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setError('No se pudo abrir la cámara en vivo. Usa el botón de subir/tomar foto.');
    }
  };

  const captureFromVideo = async () => {
    if (!videoRef.current || !cameraSide) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1080;
    canvas.height = video.videoHeight || 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    const side = cameraSide;
    stopCamera();
    await handleRawLoaded(side, dataUrl);
  };

  const handleFileInput = async (side: 'front' | 'back', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const { dataUrl } = await fileToBase64(file);
      await handleRawLoaded(side, dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo leer la imagen.');
    }
    e.target.value = '';
  };

  const handleRawLoaded = async (side: 'front' | 'back', dataUrl: string) => {
    if (side === 'front') {
      setFrontRaw(dataUrl);
      const cut = await processGarmentCutout(dataUrl, { tolerance: cutoutTolerance });
      setFrontCutout(cut);
    } else {
      setBackRaw(dataUrl);
      const cut = await processGarmentCutout(dataUrl, { tolerance: cutoutTolerance });
      setBackCutout(cut);
    }
  };

  const reprocessCutouts = async (newTolerance: number) => {
    setCutoutTolerance(newTolerance);
    if (frontRaw) {
      setFrontCutout(await processGarmentCutout(frontRaw, { bbox: frontBbox, tolerance: newTolerance }));
    }
    if (backRaw) {
      setBackCutout(await processGarmentCutout(backRaw, { bbox: backBbox, tolerance: newTolerance }));
    }
  };

  const handleAnalyzeWithAI = async () => {
    if (!frontRaw) {
      setError('Primero toma o sube la foto de frente de la prenda.');
      return;
    }
    setAnalyzing(true);
    setError('');
    try {
      const frontPayload = await compressForAI(frontRaw, 960);
      const backPayload = backRaw ? await compressForAI(backRaw, 960) : null;

      const resp = await fetch('/api/garment/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frontImageBase64: frontPayload.base64,
          frontMimeType: frontPayload.mimeType,
          backImageBase64: backPayload?.base64,
          backMimeType: backPayload?.mimeType,
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'No se pudo analizar la prenda.');
      }

      const detected: AnalyzedMeta = {
        name: data.name || 'Prenda nueva',
        category: data.category || 'top',
        subCategory: data.subCategory || 'Prenda',
        primaryColor: data.primaryColor || 'Neutro',
        primaryColorHex: /^#[0-9A-Fa-f]{6}$/.test(data.primaryColorHex) ? data.primaryColorHex : '#18181B',
        styles: Array.isArray(data.styles) && data.styles.length > 0 ? data.styles.slice(0, 6) : ['Casual'],
        weatherSuitability: data.weatherSuitability || 'all-season',
        tempMinC: Number(data.tempMinC ?? 10),
        tempMaxC: Number(data.tempMaxC ?? 28),
        rainSafe: Boolean(data.rainSafe),
        formality: data.formality || 'casual',
        fabricFeel: data.fabricFeel || 'Algodón',
        notes: data.notes || '',
        frontBbox: Array.isArray(data.frontBbox) ? data.frontBbox : undefined,
        backBbox: Array.isArray(data.backBbox) ? data.backBbox : undefined,
      };

      setMeta(detected);
      setFrontBbox(detected.frontBbox);
      setBackBbox(detected.backBbox);

      // Re-cut both faces tightly around Gemini's detected garment bounds
      if (frontRaw) {
        setFrontCutout(
          await processGarmentCutout(frontRaw, {
            bbox: detected.frontBbox,
            tolerance: cutoutTolerance,
          })
        );
      }
      if (backRaw) {
        setBackCutout(
          await processGarmentCutout(backRaw, {
            bbox: detected.backBbox,
            tolerance: cutoutTolerance,
          })
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error analizando la prenda.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontCutout || !meta) return;
    setSaving(true);
    setError('');
    try {
      const id = `garment_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await onSaveGarment({
        id,
        uid,
        name: meta.name,
        category: meta.category,
        subCategory: meta.subCategory,
        primaryColor: meta.primaryColor,
        primaryColorHex: meta.primaryColorHex,
        styles: meta.styles,
        weatherSuitability: meta.weatherSuitability,
        tempMinC: meta.tempMinC,
        tempMaxC: meta.tempMaxC,
        rainSafe: meta.rainSafe,
        formality: meta.formality,
        fabricFeel: meta.fabricFeel,
        notes: meta.notes,
        frontImage: frontCutout,
        backImage: backCutout || '',
        wearCount: 0,
        lastWornAt: '',
      });
      // Reset for next garment or navigate back
      setFrontRaw('');
      setBackRaw('');
      setFrontCutout('');
      setBackCutout('');
      setMeta(null);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la prenda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F3EF]">
            Registrar prenda (frente y atrás)
          </h1>
          <p className="mt-1 text-sm text-[#9B9CA6]">
            Captura las dos caras. OUT recorta el fondo automáticamente y guarda una sola prenda completa.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/30 text-sm text-red-200">
          {error}
        </div>
      )}

      {/* Dual Capture Slots */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Frente */}
        <div className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#F4F3EF]">1. Vista frontal</span>
            {frontCutout && (
              <button
                type="button"
                onClick={() => {
                  setFrontRaw('');
                  setFrontCutout('');
                  setFrontBbox(undefined);
                }}
                className="tactile-btn min-h-[36px] px-2.5 flex items-center gap-1 rounded-xl text-xs text-[#9B9CA6] hover:text-white hover:bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Cambiar</span>
              </button>
            )}
          </div>

          <div className="aspect-square rounded-2xl cutout-stage border border-white/10 flex items-center justify-center overflow-hidden p-4">
            {frontCutout ? (
              <img
                src={frontCutout}
                alt="Prenda frente recortada"
                className="w-full h-full object-contain garment-sticker"
              />
            ) : (
              <div className="text-center space-y-3 max-w-xs">
                <p className="text-xs text-[#9B9CA6]">
                  Coloca la prenda sobre una superficie lisa o sostenla frente a una pared neutra.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label className="tactile-btn min-h-[44px] px-4 inline-flex items-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer hover:bg-[#7C3AED]">
                    <Camera className="w-4 h-4" />
                    <span>Foto cámara</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileInput('front', e)}
                      className="sr-only"
                    />
                  </label>
                  <label className="tactile-btn min-h-[44px] px-4 inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-[#22252E] text-[#F4F3EF] text-xs font-medium cursor-pointer hover:bg-white/10">
                    <ImagePlus className="w-4 h-4" />
                    <span>Galería</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileInput('front', e)}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => startLiveCamera('front')}
                    className="tactile-btn min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-[#6E8BFF] hover:bg-[#3B66FF]/15"
                  >
                    <span>Visor directo</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Atrás */}
        <div className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-[#F4F3EF]">2. Vista trasera (espalda)</span>
            {backCutout && (
              <button
                type="button"
                onClick={() => {
                  setBackRaw('');
                  setBackCutout('');
                  setBackBbox(undefined);
                }}
                className="tactile-btn min-h-[36px] px-2.5 flex items-center gap-1 rounded-xl text-xs text-[#9B9CA6] hover:text-white hover:bg-white/10"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Cambiar</span>
              </button>
            )}
          </div>

          <div className="aspect-square rounded-2xl cutout-stage border border-white/10 flex items-center justify-center overflow-hidden p-4">
            {backCutout ? (
              <img
                src={backCutout}
                alt="Prenda espalda recortada"
                className="w-full h-full object-contain garment-sticker"
              />
            ) : (
              <div className="text-center space-y-3 max-w-xs">
                <p className="text-xs text-[#9B9CA6]">
                  Voltea la prenda para capturar estampados traseros, cortes de espalda o detalles.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <label className="tactile-btn min-h-[44px] px-4 inline-flex items-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-xs font-semibold cursor-pointer hover:bg-[#7C3AED]">
                    <Camera className="w-4 h-4" />
                    <span>Foto cámara</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => handleFileInput('back', e)}
                      className="sr-only"
                    />
                  </label>
                  <label className="tactile-btn min-h-[44px] px-4 inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-[#22252E] text-[#F4F3EF] text-xs font-medium cursor-pointer hover:bg-white/10">
                    <ImagePlus className="w-4 h-4" />
                    <span>Galería</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleFileInput('back', e)}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => startLiveCamera('back')}
                    className="tactile-btn min-h-[44px] px-3 inline-flex items-center gap-1.5 rounded-2xl text-xs font-semibold text-[#6E8BFF] hover:bg-[#3B66FF]/15"
                  >
                    <span>Visor directo</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Cutout Refinement & AI Trigger */}
      {frontRaw && (
        <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium text-[#F4F3EF]">
              <span className="flex items-center gap-1.5">
                <Scissors className="w-3.5 h-3.5 text-[#B57BFF]" />
                <span>Recorte de fondo automático</span>
              </span>
              <span className="font-mono text-[#9B9CA6] tabular-nums">
                {cutoutTolerance === 0 ? 'Original' : `Sensibilidad ${cutoutTolerance}`}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={72}
              step={4}
              value={cutoutTolerance}
              onChange={(e) => reprocessCutouts(Number(e.target.value))}
              className="w-full accent-[#A855F7]"
              aria-label="Ajustar recorte de fondo"
            />
          </div>

          <button
            type="button"
            onClick={handleAnalyzeWithAI}
            disabled={analyzing}
            className="tactile-btn min-h-[44px] px-5 flex items-center justify-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{analyzing ? 'Analizando prenda...' : meta ? 'Re-analizar con IA' : 'Reconocer y recortar'}</span>
          </button>
        </div>
      )}

      {/* Recognized Attributes + Manual Edit Before Save */}
      {meta && (
        <form onSubmit={handleSave} className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#F4F3EF]">Ficha reconocida</h2>
              <p className="text-xs text-[#9B9CA6]">Puedes ajustar cualquier dato a mano antes de guardar.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label className="block text-xs font-medium text-[#9B9CA6]">
              Nombre
              <input
                type="text"
                value={meta.name}
                onChange={(e) => setMeta({ ...meta, name: e.target.value })}
                required
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              />
            </label>

            <label className="block text-xs font-medium text-[#9B9CA6]">
              Categoría
              <select
                value={meta.category}
                onChange={(e) => setMeta({ ...meta, category: e.target.value as GarmentCategory })}
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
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
                value={meta.subCategory}
                onChange={(e) => setMeta({ ...meta, subCategory: e.target.value })}
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              />
            </label>

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <label className="block text-xs font-medium text-[#9B9CA6]">
                Color
                <input
                  type="text"
                  value={meta.primaryColor}
                  onChange={(e) => setMeta({ ...meta, primaryColor: e.target.value })}
                  className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
                />
              </label>
              <label className="block text-xs font-medium text-[#9B9CA6]">
                Hex
                <input
                  type="color"
                  value={meta.primaryColorHex}
                  onChange={(e) => setMeta({ ...meta, primaryColorHex: e.target.value })}
                  className="mt-1 w-12 h-[44px] rounded-2xl border border-white/15 p-1 bg-[#22252E] cursor-pointer"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-[#9B9CA6]">
              Clima ideal
              <select
                value={meta.weatherSuitability}
                onChange={(e) => setMeta({ ...meta, weatherSuitability: e.target.value as WeatherSuitability })}
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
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
                value={meta.formality}
                onChange={(e) => setMeta({ ...meta, formality: e.target.value as GarmentFormality })}
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              >
                {Object.entries(FORMALITY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="block text-xs font-medium text-[#9B9CA6]">
              Estilos (separados por coma)
              <input
                type="text"
                value={meta.styles.join(', ')}
                onChange={(e) =>
                  setMeta({
                    ...meta,
                    styles: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  })
                }
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              />
            </label>

            <label className="block text-xs font-medium text-[#9B9CA6]">
              Material
              <input
                type="text"
                value={meta.fabricFeel}
                onChange={(e) => setMeta({ ...meta, fabricFeel: e.target.value })}
                className="mt-1 w-full min-h-[44px] px-3 rounded-2xl bg-[#22252E] border border-white/15 text-sm text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2 text-sm text-[#F4F3EF] min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={meta.rainSafe}
                onChange={(e) => setMeta({ ...meta, rainSafe: e.target.checked })}
                className="w-4 h-4 accent-[#A855F7]"
              />
              <span>Resiste lluvia ligera</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="tactile-btn min-h-[44px] px-6 flex items-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Guardando en clóset...' : 'Guardar en mi clóset'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Live Camera Modal */}
      {cameraSide && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between p-4">
          <div className="flex items-center justify-between text-white">
            <span className="text-sm font-medium">
              {cameraSide === 'front' ? 'Capturar frente' : 'Capturar espalda'}
            </span>
            <button
              type="button"
              onClick={stopCamera}
              aria-label="Cerrar cámara"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/15"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full max-h-[70vh] object-contain rounded-2xl"
          />
          <div className="flex justify-center pb-4">
            <button
              type="button"
              onClick={captureFromVideo}
              className="tactile-btn min-h-[52px] px-8 rounded-full bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED]"
            >
              Tomar foto
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
