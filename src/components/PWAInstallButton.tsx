import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'full' }> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'full'
            ? 'tactile-btn w-full min-h-[44px] flex items-center justify-center gap-2 rounded-2xl bg-[#3B66FF] text-white px-4 py-2.5 text-sm font-semibold hover:bg-[#2F58EA] whitespace-nowrap shrink-0'
            : 'tactile-btn min-h-[40px] flex items-center gap-1.5 rounded-2xl border border-white/14 bg-[#1E2029] px-3 py-2 text-xs font-semibold text-[#F4F3EF] hover:bg-[#272A36] whitespace-nowrap shrink-0'
        }
      >
        <Download className="w-4 h-4 shrink-0 text-[#B57BFF]" />
        <span>Instalar OUT</span>
      </button>
    );
  }

  if (isIOS || variant === 'full') {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'full'
              ? 'tactile-btn w-full min-h-[44px] flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-[#22252E] text-[#F4F3EF] px-4 py-2.5 text-sm font-semibold hover:bg-[#2A2E39] whitespace-nowrap shrink-0'
              : 'tactile-btn min-h-[40px] flex items-center gap-1.5 rounded-2xl border border-white/14 bg-[#1E2029] px-3 py-2 text-xs font-semibold text-[#F4F3EF] hover:bg-[#272A36] whitespace-nowrap shrink-0'
          }
        >
          <Share className="w-4 h-4 shrink-0 text-[#B57BFF]" />
          <span>{isIOS ? 'Instalar en iPhone' : 'Instalar app'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="animate-spring-in w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#1A1C23] border border-white/12 p-6 space-y-4 text-[#F4F3EF]">
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto sm:hidden" />
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="text-lg font-semibold">
                  Instalar OUT en tu iPhone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar guía de instalación"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl text-[#9B9CA6] hover:text-white hover:bg-white/10"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-[#D1D1D8]">
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#B57BFF] pt-0.5 tabular-nums">01</span>
                  <span>Abre OUT en <strong>Safari</strong> desde tu iPhone.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#B57BFF] pt-0.5 tabular-nums">02</span>
                  <span>Toca el botón <strong>Compartir</strong> en la barra inferior de Safari.</span>
                </li>
                <li className="flex gap-3">
                  <span className="font-mono text-xs font-semibold text-[#B57BFF] pt-0.5 tabular-nums">03</span>
                  <span>Elige <strong>Agregar a inicio</strong> y confirma para abrir OUT en pantalla completa.</span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="tactile-btn w-full min-h-[44px] rounded-2xl bg-[#8B5CF6] text-white text-sm font-semibold hover:bg-[#7C3AED]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
