import React, { useMemo, useState } from 'react';
import { Bell, LogIn, LogOut, RefreshCw, Sparkles, UserCheck } from 'lucide-react';
import { Garment, OutfitLog, StyleProfile, UserSettings } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface StyleAndHistoryViewProps {
  garments: Garment[];
  logs: OutfitLog[];
  styleProfile: StyleProfile | null;
  analyzingStyle: boolean;
  styleError: string;
  settings: UserSettings;
  userEmail: string | null;
  authLoading: boolean;
  authError: string;
  syncingCloud: boolean;
  onAnalyzeStyle: () => Promise<void>;
  onUpdateReminder: (enabled: boolean, time: string) => Promise<void>;
  onSignInGoogle: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onInspectGarment: (g: Garment) => void;
}

export const StyleAndHistoryView: React.FC<StyleAndHistoryViewProps> = ({
  garments,
  logs,
  styleProfile,
  analyzingStyle,
  styleError,
  settings,
  userEmail,
  authLoading,
  authError,
  syncingCloud,
  onAnalyzeStyle,
  onUpdateReminder,
  onSignInGoogle,
  onSyncNow,
  onSignOut,
  onInspectGarment,
}) => {
  const [reminderEnabled, setReminderEnabled] = useState(settings.morningReminderEnabled);
  const [reminderTime, setReminderTime] = useState(settings.morningReminderTime || '08:00');
  const [notifStatus, setNotifStatus] = useState('');

  const closetById = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const handleReminderToggle = async (nextEnabled: boolean) => {
    setNotifStatus('');
    if (nextEnabled && 'Notification' in window) {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setNotifStatus('Activa los permisos de notificación en Safari/navegador para recibir avisos.');
        setReminderEnabled(false);
        return;
      }
      new Notification('OUT listo para tus mañanas', {
        body: `Te avisaremos a las ${reminderTime} con tus 3 outfits del día.`,
        icon: '/pwa-192x192.png',
      });
    }
    setReminderEnabled(nextEnabled);
    await onUpdateReminder(nextEnabled, reminderTime);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Style DNA & Wardrobe Gaps */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F4F3EF]">
              Mi estilo y qué me falta
            </h1>
            <p className="mt-1 text-sm text-[#9B9CA6]">
              Análisis completo de tu clóset para entender cómo te vistes y qué pieza multiplica tus looks.
            </p>
          </div>
          <button
            type="button"
            onClick={onAnalyzeStyle}
            disabled={analyzingStyle || garments.length === 0}
            className="tactile-btn min-h-[44px] px-5 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {analyzingStyle ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{analyzingStyle ? 'Analizando clóset...' : styleProfile ? 'Re-analizar mi clóset' : 'Analizar mi estilo'}</span>
          </button>
        </div>

        {styleError && (
          <div className="p-4 rounded-2xl bg-red-950/60 border border-red-500/30 text-sm text-red-200">
            {styleError}
          </div>
        )}

        {styleProfile ? (
          <div className="space-y-4">
            {/* Archetype & Palette */}
            <div className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-5 sm:p-6 space-y-5">
              <div className="space-y-2">
                <div className="text-xs font-mono text-[#B57BFF] tabular-nums">
                  Basado en {styleProfile.closetCountAtAnalysis} prendas de tu clóset
                </div>
                <h2 className="text-xl sm:text-2xl font-semibold text-[#F4F3EF]">
                  {styleProfile.archetypeTitle}
                </h2>
                <p className="text-sm text-[#D1D2DA] leading-relaxed max-w-3xl">
                  {styleProfile.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-medium text-[#9B9CA6] mb-3">Paleta dominante</h3>
                  <div className="flex flex-wrap gap-3">
                    {styleProfile.dominantPalette.map((col, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-xs font-semibold text-[#F4F3EF]">
                        <span
                          className="w-6 h-6 rounded-full border border-white/25 shrink-0 shadow-inner"
                          style={{ backgroundColor: col.hex }}
                        />
                        <span>{col.name}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-medium text-[#9B9CA6] mb-3">Tus mejores fórmulas</h3>
                  <ul className="space-y-2">
                    {styleProfile.bestCombinations.map((combo, idx) => (
                      <li key={idx} className="text-xs">
                        <span className="font-semibold text-[#F4F3EF]">{combo.title}: </span>
                        <span className="text-[#9B9CA6]">{combo.formula}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Wardrobe Gaps ("Qué me falta") */}
            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-[#F4F3EF]">Qué te falta para combinar mejor</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {styleProfile.wardrobeGaps.map((gap, idx) => {
                  const borders = ['border-[#3B66FF]/40', 'border-[#A855F7]/40', 'border-[#FF6B42]/40'];
                  const accents = ['text-[#6E8BFF]', 'text-[#B57BFF]', 'text-[#FF6B42]'];
                  return (
                    <div
                      key={idx}
                      className={`tactile-card bg-[#1A1C23] rounded-3xl border ${borders[idx % borders.length]} p-4 space-y-2.5 flex flex-col justify-between`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className={gap.priority === 'alta' ? `${accents[idx % accents.length]} font-semibold` : 'text-[#9B9CA6] font-medium'}>
                            Prioridad {gap.priority}
                          </span>
                          <span className="font-mono font-semibold text-[#F4F3EF] tabular-nums">
                            +{gap.unlocksCount} outfits
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-[#F4F3EF]">{gap.item}</h3>
                        <p className="text-xs text-[#9B9CA6] leading-relaxed">{gap.reason}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="tactile-card bg-[#1A1C23] rounded-3xl border border-white/10 p-6 text-sm text-[#9B9CA6]">
            {garments.length === 0
              ? 'Agrega prendas a tu clóset primero para descubrir tu ADN de estilo y qué prendas te faltan.'
              : 'Pulsa "Analizar mi estilo" para que OUT revise todo tu clóset, defina tu estilo y te recomiende qué prenda clave te falta.'}
          </div>
        )}
      </section>

      {/* Section 2: Worn Outfit History ("Para no repetir") */}
      <section className="space-y-3 pt-4 border-t border-white/10">
        <div>
          <h2 className="text-lg font-semibold text-[#F4F3EF]">Historial de outfits usados</h2>
          <p className="text-xs text-[#9B9CA6]">
            OUT recuerda lo que ya te pusiste para proponerte combinaciones frescas cada mañana.
          </p>
        </div>

        {logs.length === 0 ? (
          <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 text-sm text-[#9B9CA6]">
            Aún no registras ningún outfit. Cuando elijas "Me pongo este hoy" en un look, aparecerá aquí.
          </div>
        ) : (
          <div className="bg-[#1A1C23] rounded-3xl border border-white/10 divide-y divide-white/8">
            {logs.slice(0, 12).map((log) => (
              <div key={log.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#9B9CA6] tabular-nums">
                    <span className="font-mono text-[#B57BFF]">{log.wornDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>{log.occasion}</span>
                    <span aria-hidden="true">·</span>
                    <span>{log.weatherTempC}°C</span>
                  </div>
                  <div className="text-sm font-semibold text-[#F4F3EF] truncate">{log.title}</div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto">
                  {log.itemIds.map((id) => {
                    const g = closetById.get(id);
                    if (!g) return null;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onInspectGarment(g)}
                        className="tactile-btn w-11 h-11 rounded-2xl bg-[#E6E2D8] border border-white/15 p-1 shrink-0 hover:border-[#A855F7]"
                        title={g.name}
                      >
                        <img
                          src={g.frontImage}
                          alt={g.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain garment-sticker"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 3: App Preferences, Morning Alert & Cloud Sync */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
        <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#F4F3EF] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#B57BFF]" />
                <span>Aviso matutino</span>
              </h3>
              <p className="mt-1 text-xs text-[#9B9CA6]">
                Recibe una notificación en tu dispositivo con tus 3 outfits listos cada mañana.
              </p>
            </div>
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => handleReminderToggle(e.target.checked)}
              aria-label="Activar aviso matutino"
              className="w-5 h-5 accent-[#A855F7] cursor-pointer mt-1"
            />
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs text-[#9B9CA6]">
              Hora del aviso:
              <input
                type="time"
                value={reminderTime}
                onChange={async (e) => {
                  const next = e.target.value;
                  setReminderTime(next);
                  await onUpdateReminder(reminderEnabled, next);
                }}
                className="ml-2 min-h-[40px] px-3 rounded-xl bg-[#22252E] border border-white/15 text-xs font-mono text-[#F4F3EF] focus:outline-none focus:border-[#A855F7]"
              />
            </label>
          </div>
          {notifStatus && <p className="text-xs text-amber-300">{notifStatus}</p>}
        </div>

        <div className="bg-[#1A1C23] rounded-3xl border border-white/10 p-5 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#F4F3EF]">Cuenta y app en iPhone</h3>
            <p className="mt-1 text-xs text-[#9B9CA6]">
              {userEmail
                ? `Sincronizado en la nube con ${userEmail}.`
                : 'Guardado localmente. Inicia sesión con Google para respaldar tu clóset entre dispositivos.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {userEmail ? (
              <>
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={syncingCloud}
                  className="tactile-btn min-h-[44px] px-4 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#3B66FF] text-white text-sm font-semibold hover:bg-[#2F58EA] disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingCloud ? 'animate-spin' : ''}`} />
                  <span>{syncingCloud ? 'Sincronizando...' : 'Sincronizar ahora'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="tactile-btn min-h-[44px] px-4 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#22252E] border border-white/15 text-sm font-medium text-[#F4F3EF] hover:bg-white/10"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Salir</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authLoading}
                className="tactile-btn min-h-[44px] px-4 flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED] disabled:opacity-50"
              >
                <LogIn className="w-4 h-4" />
                <span>{authLoading ? 'Conectando con Google...' : 'Sincronizar con Google'}</span>
              </button>
            )}
            <div className="flex-1">
              <PWAInstallButton variant="full" />
            </div>
          </div>

          {authError && (
            <div className="p-3 rounded-2xl bg-red-950/60 border border-red-500/30 text-xs text-red-200 leading-relaxed">
              {authError}
            </div>
          )}

          {userEmail && (
            <div className="flex items-center gap-1.5 text-xs text-[#B57BFF] tabular-nums">
              <UserCheck className="w-4 h-4" />
              <span>
                {syncingCloud
                  ? 'Sincronizando prendas e historial con Firebase...'
                  : `Respaldo automático activo · ${garments.length} prendas en la nube`}
              </span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
