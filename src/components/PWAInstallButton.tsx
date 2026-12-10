import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'hud' | 'menu';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!isInstallable && !isIOS)) {
    return null;
  }

  const handleClick = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const buttonClassName =
    variant === 'menu'
      ? 'w-full py-2.5 px-4 rounded-xl border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-100 text-sm font-semibold transition-colors flex items-center justify-center gap-2 focus-visible:outline-2 focus-visible:outline-amber-400'
      : variant === 'hud'
        ? 'inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-h-[42px] px-2 sm:px-3 rounded-lg border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400'
        : 'inline-flex items-center justify-center gap-1.5 min-h-[44px] px-2.5 sm:px-3.5 py-2 rounded-lg border border-emerald-500/65 bg-emerald-500/15 hover:bg-emerald-500/25 text-xs font-semibold text-emerald-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400';

  const label = isInstallable
    ? variant === 'hud'
      ? 'Instalar'
      : 'Instalar juego'
    : variant === 'hud'
      ? 'Instalar'
      : 'Instalar en iPhone';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={isInstallable ? 'Instalar como aplicación en tu dispositivo' : 'Cómo instalar en iPhone o iPad'}
        aria-label={label}
        className={buttonClassName}
      >
        {isInstallable ? (
          <Download className="w-4 h-4 text-emerald-300 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
        )}
        <span className={variant === 'hud' ? 'hidden sm:inline' : ''}>{label}</span>
      </button>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cómo instalar Salvando animalitos en iPhone o iPad"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#142a21] border border-emerald-700/70 p-5 shadow-2xl text-[#f5f1e6] flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-amber-300">iPhone / iPad (Safari)</p>
                <h3 className="font-display text-lg font-bold mt-0.5">
                  Instala el juego en tu pantalla
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="p-1.5 rounded-lg border border-emerald-800/70 text-emerald-200 hover:bg-emerald-900/50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ol className="space-y-2.5 text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
              <li className="flex items-start gap-2.5 bg-[#0f221b] border border-emerald-800/50 rounded-xl p-2.5">
                <Share className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
                <span>
                  1. Toca el botón <strong>Compartir</strong> en la barra inferior o superior de Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5 bg-[#0f221b] border border-emerald-800/50 rounded-xl p-2.5">
                <PlusSquare className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <span>
                  2. Desliza hacia abajo y toca <strong>Agregar a pantalla de inicio</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
