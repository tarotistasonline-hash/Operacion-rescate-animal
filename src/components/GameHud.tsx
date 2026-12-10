import React, { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Wind,
  Megaphone,
  MousePointer2,
  Hand,
  Shield,
  Zap,
  AlertTriangle,
  Palette,
  ChevronDown,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { BIOME_OPTIONS, BIOMES } from '../game/constants';
import { AggressorActionMode, GameState, HudSnapshot, SelectedBiomeSetting } from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface GameHudProps {
  hud: HudSnapshot;
  gameState: GameState;
  muted: boolean;
  followCursorMode: boolean;
  selectedBiome: SelectedBiomeSetting;
  aggressorMode: AggressorActionMode;
  onSelectBiome: (biome: SelectedBiomeSetting) => void;
  onSelectAggressorMode: (mode: AggressorActionMode) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onToggleFollowCursor: () => void;
  onBackToTitle: () => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  gameState,
  muted,
  followCursorMode,
  selectedBiome,
  aggressorMode,
  onSelectBiome,
  onSelectAggressorMode,
  onToggleMute,
  onTogglePause,
  onToggleFollowCursor,
  onBackToTitle,
}) => {
  const biome = BIOMES[hud.biome];
  const progressPct = Math.min(100, Math.round((hud.rescuedInWave / Math.max(1, hud.waveTarget)) * 100));
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  return (
    <header className="w-full max-w-[1280px] mx-auto bg-[#142a21] border border-emerald-800/60 rounded-xl px-2 sm:px-4 py-1.5 sm:py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-x-1.5 gap-y-1 sm:gap-4 shrink-0">
      {/* Left: Back to Inicio / Instrucciones, Salvataje, Biome & Rescue Progress Bar */}
      <div className="flex items-center gap-1 sm:gap-3 text-xs sm:text-sm min-w-0 flex-1 sm:flex-initial">
        <button
          type="button"
          onClick={onBackToTitle}
          title="Ir al inicio para conocer las instrucciones y elegir opciones"
          aria-label="Ir al inicio para ver las instrucciones"
          className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1 min-h-[36px] sm:min-h-[38px] rounded-lg border border-amber-400/75 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 group"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-amber-300 group-hover:-translate-x-0.5 transition-transform" />
          <span className="hidden lg:inline">Inicio · Instrucciones</span>
          <span className="lg:hidden">Inicio</span>
        </button>

        <div className="shrink-0">
          <span className="font-display font-semibold text-[#f5f1e6] whitespace-nowrap text-[11px] sm:text-sm">
            <span className="sm:hidden">S.{hud.wave}</span>
            <span className="hidden sm:inline">Salvataje {hud.wave}</span>
          </span>
        </div>

        <div className="h-4 w-px bg-emerald-800/70 hidden sm:block" />

        {/* 1-Click Scenario / Background selector button & dropdown */}
        <div className="relative min-w-0 shrink" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            title="Elegir escenario o fondo con un clic (Tecla B)"
            className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 min-h-[36px] sm:min-h-0 rounded-lg border border-emerald-700/60 bg-emerald-950/70 hover:bg-emerald-900/80 text-[11px] sm:text-xs font-semibold text-[#f5f1e6] transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 group max-w-full"
          >
            <Palette className="w-3.5 h-3.5 text-amber-300 group-hover:rotate-12 transition-transform shrink-0" />
            <span className="truncate max-w-[64px] xs:max-w-[84px] sm:max-w-none">
              {biome.name}
            </span>
            <ChevronDown
              className={`w-3 h-3 text-emerald-300/80 transition-transform shrink-0 ${
                menuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {/* 1-Click floating popover menu */}
          {menuOpen && (
            <div className="absolute top-full left-0 mt-1.5 z-50 w-[min(16rem,calc(100vw-1.5rem))] bg-[#142a21] border border-amber-400/60 rounded-xl p-2 shadow-2xl flex flex-col gap-1 backdrop-blur-md">
              <div className="px-2 py-1 text-[11px] font-bold text-iridescent-amber border-b border-emerald-800/60 flex items-center justify-between">
                <span>Elegir escenario / fondo</span>
                <span className="text-[10px] text-emerald-300/70 font-mono">1 clic</span>
              </div>
              {BIOME_OPTIONS.map((opt) => {
                const isActive =
                  selectedBiome === opt.id ||
                  (selectedBiome === 'auto' && opt.id === 'auto');
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onSelectBiome(opt.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                      isActive
                        ? 'bg-emerald-900/90 border-amber-400/80 text-amber-100 font-semibold'
                        : 'border-transparent hover:bg-emerald-900/50 text-emerald-100/90'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span className="text-sm">{opt.emoji}</span>
                      <div className="truncate">
                        <p className="truncate leading-tight">{opt.name}</p>
                        <p className="text-[10px] text-emerald-200/65 truncate">{opt.subtitle}</p>
                      </div>
                    </div>
                    {isActive && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 ml-1.5" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Direct 1-click pills for instant scenery switching without opening the menu on wider screens */}
        <div className="hidden 2xl:flex items-center gap-1 border-l border-emerald-800/60 pl-2">
          {BIOME_OPTIONS.map((opt) => {
            const isActive =
              selectedBiome === opt.id ||
              (selectedBiome === 'auto' && opt.id === 'auto');
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectBiome(opt.id)}
                title={`Cambiar a ${opt.name} con un solo clic`}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors border ${
                  isActive
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold'
                    : 'bg-[#0f221b]/80 border-emerald-800/50 text-emerald-200/75 hover:bg-emerald-900/50'
                }`}
              >
                <span>
                  {opt.emoji} {opt.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
          <span className="text-xs text-emerald-200/75 hidden sm:inline">Salvados:</span>
          <span className="font-mono-tabular font-semibold text-emerald-300 text-[11px] sm:text-sm">
            {hud.rescuedInWave}/{hud.waveTarget}
          </span>
          <div
            aria-hidden="true"
            className="hidden md:block w-16 h-1.5 rounded-full bg-[#0b1913] overflow-hidden border border-emerald-800/50"
          >
            <div
              className="h-full bg-emerald-400 transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 whitespace-nowrap text-xs text-amber-200/90">
          <span aria-hidden="true">·</span>
          <span>Escoltas:</span>
          <span className="font-mono-tabular font-semibold">
            {hud.followingCount}/{hud.maxFollowCapacity}
          </span>
        </div>
      </div>

      {/* Center: Wildlife Hearts, Active Buffs & Ability Cooldowns (wraps cleanly onto compact row 2 on <640px) */}
      <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-between sm:justify-center gap-2 sm:gap-3.5 pt-1 sm:pt-0 border-t border-emerald-800/40 sm:border-t-0 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="flex items-center gap-0.5 sm:gap-1"
            aria-label={`Vidas de fauna: ${hud.lives} de ${hud.maxLives}`}
          >
            {Array.from({ length: hud.maxLives }).map((_, idx) => {
              const alive = idx < hud.lives;
              return (
                <Heart
                  key={idx}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform ${
                    alive
                      ? 'text-rose-400 fill-rose-400'
                      : 'text-emerald-900/80 fill-emerald-950'
                  }`}
                />
              );
            })}
            <span className="font-mono-tabular text-[11px] sm:text-xs text-emerald-100/85 ml-0.5">
              {hud.lives}/{hud.maxLives}
            </span>
          </div>

          {hud.combo >= 2 && (
            <span className="font-mono-tabular text-[11px] sm:text-xs font-bold text-amber-300 whitespace-nowrap">
              x{hud.combo}
            </span>
          )}

          {hud.wideShieldTimer > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-amber-300 whitespace-nowrap">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{Math.ceil(hud.wideShieldTimer)}s</span>
            </span>
          )}

          {hud.speedBoostTimer > 0 && (
            <span className="inline-flex items-center gap-0.5 text-[11px] sm:text-xs font-semibold text-emerald-300 whitespace-nowrap">
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>{Math.ceil(hud.speedBoostTimer)}s</span>
            </span>
          )}

          {hud.escortedAggressors > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-sky-300 whitespace-nowrap">
              <span>Arrastrando: {hud.escortedAggressors}</span>
              <span className="hidden sm:inline text-sky-200/80">→ Puesto</span>
            </span>
          )}

          {hud.penWaitingCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-sky-300 whitespace-nowrap">
              <span>
                Puesto: {hud.penWaitingCount}
                {hud.policeEta === 0
                  ? ' · Patrulla'
                  : hud.policeEta !== null
                    ? ` · ${Math.ceil(hud.policeEta)}s`
                    : ''}
              </span>
            </span>
          )}
        </div>

        {/* Mobile Score on row 2 */}
        <div className="sm:hidden text-right whitespace-nowrap text-[11px]">
          <span className="text-emerald-200/70 mr-1">Pts</span>
          <span className="font-mono-tabular font-bold text-[#f5f1e6]">
            {hud.score.toLocaleString('es-ES')}
          </span>
        </div>

        <div className="h-4 w-px bg-emerald-800/70 hidden lg:block" />

        {/* 1-click non-lethal method switcher: Red capturadora, Gas pimienta OR Bala de goma */}
        <div
          className="hidden sm:inline-flex items-center rounded-lg border border-emerald-800/70 bg-[#0f221b] p-0.5 shrink-0"
          role="group"
          aria-label="Método no letal para inmovilizar cazadores (elige uno solo)"
          title="Elige uno solo: Red capturadora, Gas pimienta o Bala de goma (Tecla R)"
        >
          <button
            type="button"
            onClick={() => onSelectAggressorMode('red_captura')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              aggressorMode === 'red_captura'
                ? 'bg-emerald-400 text-slate-950'
                : 'text-emerald-200/75 hover:text-emerald-100'
            }`}
          >
            Red
          </button>
          <button
            type="button"
            onClick={() => onSelectAggressorMode('gas_pimienta')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              aggressorMode === 'gas_pimienta'
                ? 'bg-amber-500 text-slate-950'
                : 'text-emerald-200/75 hover:text-emerald-100'
            }`}
          >
            Gas
          </button>
          <button
            type="button"
            onClick={() => onSelectAggressorMode('bala_goma')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
              aggressorMode === 'bala_goma'
                ? 'bg-sky-400 text-slate-950'
                : 'text-emerald-200/75 hover:text-emerald-100'
            }`}
          >
            Bala goma
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap ${
              hud.dashCooldownRatio === 0 ? 'text-emerald-200' : 'text-emerald-200/45'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span>{hud.dashCooldownRatio === 0 ? 'Impulso' : 'Recarga'}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap ${
              hud.whistleCooldownRatio === 0 ? 'text-amber-200' : 'text-emerald-200/45'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>{hud.whistleCooldownRatio === 0 ? 'Silbato (Q)' : `${Math.ceil(hud.whistleCooldownRatio * 7)}s`}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap ${
              hud.nonLethalCooldownRatio === 0
                ? aggressorMode === 'red_captura'
                  ? 'text-emerald-300 font-semibold'
                  : aggressorMode === 'gas_pimienta'
                    ? 'text-amber-300 font-semibold'
                    : 'text-sky-300 font-semibold'
                : 'text-emerald-200/45'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span>
              {aggressorMode === 'red_captura'
                ? 'Red (R)'
                : aggressorMode === 'gas_pimienta'
                  ? 'Gas (R)'
                  : 'Goma (R)'}
            </span>
          </span>

          {hud.activeTraps > 0 && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-orange-300">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{hud.activeTraps} trampa{hud.activeTraps > 1 ? 's' : ''}</span>
            </span>
          )}
        </div>
      </div>

      {/* Right: Score (sm+), Cursor-Follow Toggle & Touch-Friendly Controls */}
      <div className="order-2 sm:order-3 flex items-center gap-1 sm:gap-2.5 shrink-0">
        <div className="hidden sm:block text-right whitespace-nowrap mr-1">
          <span className="text-xs text-emerald-200/70 mr-1">Puntos</span>
          <span className="font-mono-tabular text-sm font-bold text-[#f5f1e6]">
            {hud.score.toLocaleString('es-ES')}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleFollowCursor}
          title="Activar o desactivar seguimiento automático del cursor (Tecla F)"
          className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400 ${
            followCursorMode
              ? 'bg-amber-500 text-slate-950 border-amber-400 font-semibold'
              : 'border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/50'
          }`}
        >
          <MousePointer2 className="w-3.5 h-3.5" />
          <span>{followCursorMode ? 'Siguiendo cursor' : 'Seguir cursor'}</span>
        </button>

        <PWAInstallButton variant="hud" />

        <button
          type="button"
          onClick={onToggleMute}
          title={muted ? 'Activar música y sonido' : 'Silenciar música y sonido'}
          className="min-w-[36px] min-h-[36px] sm:min-w-[42px] sm:min-h-[42px] flex items-center justify-center rounded-lg border border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/50 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
          aria-label={muted ? 'Activar música y sonido' : 'Silenciar música y sonido'}
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onTogglePause}
          aria-label={gameState === 'PAUSED' ? 'Reanudar' : 'Pausar'}
          className="inline-flex items-center justify-center gap-1.5 min-w-[36px] min-h-[36px] sm:min-h-[42px] px-2 sm:px-3 rounded-lg border border-emerald-800/70 text-xs font-semibold text-emerald-100 hover:bg-emerald-900/50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
        >
          {gameState === 'PAUSED' ? (
            <>
              <Play className="w-4 h-4 fill-current" />
              <span className="hidden sm:inline">Reanudar</span>
            </>
          ) : (
            <>
              <Pause className="w-4 h-4" />
              <span className="hidden sm:inline">Pausar</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
};
