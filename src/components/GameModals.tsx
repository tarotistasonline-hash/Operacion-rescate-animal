import React, { useState } from 'react';
import {
  ArrowRight,
  HeartHandshake,
  Home,
  MousePointer2,
  Play,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trophy,
  Palette,
  Check,
} from 'lucide-react';
import { BIOME_OPTIONS, BIOMES, SPECIES_DATA } from '../game/constants';
import {
  AggressorActionMode,
  AnimalSpecies,
  GameState,
  RunSummary,
  SelectedBiomeSetting,
  WaveStats,
} from '../game/types';
import { DonationModal } from './DonationModal';
import { ClearHistoryModal } from './ClearHistoryModal';
import { PWAInstallButton } from './PWAInstallButton';

interface GameModalsProps {
  gameState: GameState;
  waveStats: WaveStats | null;
  runSummary: RunSummary | null;
  aggressorMode: AggressorActionMode;
  followCursorMode: boolean;
  selectedBiome: SelectedBiomeSetting;
  highScore?: number;
  totalSavedAllTime?: number;
  onClearHistory?: () => void;
  onSelectBiome: (biome: SelectedBiomeSetting) => void;
  onSelectAggressorMode: (mode: AggressorActionMode) => void;
  onToggleFollowCursor: () => void;
  onResume: () => void;
  onNextWave: () => void;
  onPlayAgain: () => void;
  onBackToTitle: () => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  gameState,
  waveStats,
  runSummary,
  aggressorMode,
  followCursorMode,
  selectedBiome,
  highScore = 0,
  totalSavedAllTime = 0,
  onClearHistory = () => {},
  onSelectBiome,
  onSelectAggressorMode,
  onToggleFollowCursor,
  onResume,
  onNextWave,
  onPlayAgain,
  onBackToTitle,
}) => {
  const [donationOpen, setDonationOpen] = useState(false);
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);

  if (gameState !== 'PAUSED' && gameState !== 'ROUND_SUMMARY' && gameState !== 'GAME_OVER' && gameState !== 'VICTORY') {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      {gameState === 'PAUSED' && (
        <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#142a21] border border-emerald-800/70 rounded-2xl p-5 sm:p-6 md:p-7 shadow-2xl flex flex-col gap-5">
          <div>
            <p className="text-xs text-amber-300 font-medium mb-1">Partida en pausa</p>
            <h2 className="font-display text-2xl font-bold text-[#f5f1e6]">
              El santuario espera
            </h2>
            <p className="text-sm text-emerald-100/75 mt-1">
              Pulsa Esc o P para volver al rescate.
            </p>
          </div>

          <div className="flex flex-col gap-2 border-y border-emerald-800/60 py-3.5">
            <span className="text-xs font-semibold text-emerald-200/80">
              Método no letal para inmovilizar cazadores (elige uno solo)
            </span>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => onSelectAggressorMode('red_captura')}
                className={`px-2 sm:px-2.5 py-2 rounded-xl border text-left transition-colors ${
                  aggressorMode === 'red_captura'
                    ? 'bg-emerald-500/20 border-emerald-400 text-[#f5f1e6]'
                    : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                }`}
              >
                <span className="block text-[11px] sm:text-xs font-semibold leading-tight">Red capturadora</span>
                <span className="block text-[10px] text-emerald-200/75 mt-0.5 leading-tight">
                  Envuelve al cazador
                </span>
              </button>
              <button
                type="button"
                onClick={() => onSelectAggressorMode('gas_pimienta')}
                className={`px-2 sm:px-2.5 py-2 rounded-xl border text-left transition-colors ${
                  aggressorMode === 'gas_pimienta'
                    ? 'bg-amber-500/20 border-amber-400 text-[#f5f1e6]'
                    : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                }`}
              >
                <span className="block text-[11px] sm:text-xs font-semibold leading-tight">Gas pimienta</span>
                <span className="block text-[10px] text-emerald-200/75 mt-0.5 leading-tight">
                  Rocío disuasorio
                </span>
              </button>
              <button
                type="button"
                onClick={() => onSelectAggressorMode('bala_goma')}
                className={`px-2 sm:px-2.5 py-2 rounded-xl border text-left transition-colors ${
                  aggressorMode === 'bala_goma'
                    ? 'bg-sky-500/20 border-sky-400 text-[#f5f1e6]'
                    : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                }`}
              >
                <span className="block text-[11px] sm:text-xs font-semibold leading-tight">Bala de goma</span>
                <span className="block text-[10px] text-emerald-200/75 mt-0.5 leading-tight">
                  Disparo no letal
                </span>
              </button>
            </div>

            {/* Cambiar escenario o fondo con un clic */}
            <div className="flex flex-col gap-1.5 pt-1 border-t border-emerald-800/60">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-200/90 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-300" />
                  <span>Cambiar escenario o fondo (1 clic)</span>
                </span>
                <span className="text-[10px] text-amber-300 font-mono">
                  Tecla B
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {BIOME_OPTIONS.map((opt) => {
                  const isActive =
                    selectedBiome === opt.id ||
                    (selectedBiome === 'auto' && opt.id === 'auto');
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectBiome(opt.id)}
                      className={`text-left px-2.5 py-2 rounded-xl border text-xs transition-colors flex items-center justify-between ${
                        isActive
                          ? 'bg-emerald-900/90 border-amber-400 text-amber-100 font-semibold shadow-[0_0_12px_rgba(251,191,36,0.25)]'
                          : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                      }`}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        <span>{opt.emoji}</span>
                        <span className="truncate">{opt.shortLabel}</span>
                      </span>
                      {isActive && <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleFollowCursor}
              className={`mt-1 w-full px-3 py-2 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-between ${
                followCursorMode
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/80 hover:border-emerald-700'
              }`}
            >
              <span className="flex items-center gap-2">
                <MousePointer2 className="w-3.5 h-3.5" />
                <span>Seguir cursor automáticamente (F)</span>
              </span>
              <span>{followCursorMode ? 'Activado' : 'Desactivado'}</span>
            </button>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Reanudar</span>
            </button>
            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full py-2.5 px-4 rounded-xl border border-emerald-700/70 text-emerald-100 hover:bg-emerald-900/50 text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reiniciar partida</span>
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full py-2.5 px-4 rounded-xl text-emerald-200/80 hover:text-[#f5f1e6] text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Volver al inicio (Elegir escenario)</span>
            </button>
            <PWAInstallButton variant="menu" />
            <button
              type="button"
              onClick={() => setClearHistoryOpen(true)}
              className="w-full py-2 px-4 rounded-xl border border-rose-800/60 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 text-xs font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <span>Limpiar historial y récords</span>
            </button>
          </div>
        </div>
      )}

      {gameState === 'ROUND_SUMMARY' && waveStats && (
        <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#142a21] border border-emerald-700/70 rounded-2xl p-5 sm:p-6 md:p-8 shadow-2xl flex flex-col gap-5 sm:gap-6">
          <div>
            <p className="text-xs text-emerald-300 font-medium mb-1">
              Salvataje {waveStats.wave} completado · {BIOMES[waveStats.biome].name}
            </p>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-[#f5f1e6]">
              ¡Fauna a salvo en el refugio!
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-4 border-y border-emerald-800/60">
            <div>
              <p className="text-xs text-emerald-200/70">Animalitos salvados</p>
              <p className="font-mono-tabular text-2xl font-bold text-emerald-300 mt-0.5">
                {waveStats.rescued}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-200/70">Balas bloqueadas</p>
              <p className="font-mono-tabular text-2xl font-bold text-amber-300 mt-0.5">
                {waveStats.blockedBullets}
                <span className="text-xs font-normal text-emerald-200/70 ml-1">
                  ({waveStats.perfectBlocks} perf.)
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-200/70">Trampas desarmadas</p>
              <p className="font-mono-tabular text-2xl font-bold text-amber-200 mt-0.5">
                {waveStats.trapsDisarmed}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-200/70">Cazadores desactivados</p>
              <p className="font-mono-tabular text-xl font-semibold text-amber-300 mt-0.5">
                {waveStats.poachersDisarmed}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-200/70">Llevados al puesto</p>
              <p className="font-mono-tabular text-xl font-semibold text-emerald-300 mt-0.5">
                {waveStats.detainedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-emerald-200/70">Retirados por policía</p>
              <p className="font-mono-tabular text-xl font-semibold text-sky-300 mt-0.5">
                {waveStats.policeHandedOver}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onNextWave}
              className="flex-1 py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Siguiente salvataje</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="py-3 px-4 rounded-xl border border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/40 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Volver al inicio
            </button>
          </div>
        </div>
      )}

      {(gameState === 'GAME_OVER' || gameState === 'VICTORY') && runSummary && (
        <div className="w-full max-w-xl max-h-[90dvh] overflow-y-auto bg-[#142a21] border border-emerald-700/70 rounded-2xl p-5 sm:p-6 md:p-7 shadow-2xl flex flex-col gap-4 sm:gap-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs text-amber-300 font-medium mb-1">
                {runSummary.victory ? 'Santuario protegido' : 'Fin del rescate'} · Salvataje {runSummary.waveReached}
              </p>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-[#f5f1e6]">
                {runSummary.victory
                  ? '¡Has defendido toda la reserva!'
                  : 'Los cazadores superaron el perímetro'}
              </h2>
            </div>
            {runSummary.victory ? (
              <ShieldCheck className="w-9 h-9 text-emerald-400 shrink-0" />
            ) : (
              <Trophy className="w-9 h-9 text-amber-400 shrink-0" />
            )}
          </div>

          <div className="flex items-baseline justify-between bg-[#0f221b] border border-emerald-800/60 rounded-xl px-5 py-4">
            <div>
              <p className="text-xs text-emerald-200/70">Puntuación final</p>
              <p className="font-mono-tabular text-3xl font-bold text-amber-300">
                {runSummary.score.toLocaleString('es-ES')}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-emerald-200/70">
                {runSummary.isNewRecord ? '¡Nuevo récord!' : 'Mejor marca'}
              </p>
              <p className="font-mono-tabular text-lg font-semibold text-[#f5f1e6]">
                {runSummary.highScore.toLocaleString('es-ES')}
              </p>
            </div>
          </div>

          {/* Species Breakdown */}
          <div className="flex flex-col gap-2">
            <p className="text-xs font-semibold text-emerald-200/80">
              Fauna rescatada en esta partida ({runSummary.totalRescued} en total)
            </p>
            {runSummary.totalRescued > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                {(Object.keys(SPECIES_DATA) as AnimalSpecies[])
                  .filter((sp) => runSummary.rescuedBySpecies[sp] > 0)
                  .map((sp) => (
                    <div
                      key={sp}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0f221b] border border-emerald-800/40"
                    >
                      <span className="text-emerald-100/85 truncate">{SPECIES_DATA[sp].name}</span>
                      <span className="font-mono-tabular font-semibold text-emerald-300 ml-2">
                        {runSummary.rescuedBySpecies[sp]}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-200/65">
                Ningún animalito llegó al refugio en este intento.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs border-t border-emerald-800/50 pt-4">
            <div>
              <span className="text-emerald-200/70 block">Balas paradas</span>
              <span className="font-mono-tabular text-base font-semibold text-[#f5f1e6]">
                {runSummary.totalBlocked}
              </span>
            </div>
            <div>
              <span className="text-emerald-200/70 block">Desactivados</span>
              <span className="font-mono-tabular text-base font-semibold text-amber-300">
                {runSummary.totalDisarmed}
              </span>
            </div>
            <div>
              <span className="text-emerald-200/70 block">Al puesto</span>
              <span className="font-mono-tabular text-base font-semibold text-emerald-300">
                {runSummary.totalDetained}
              </span>
            </div>
            <div>
              <span className="text-emerald-200/70 block">Retiró policía</span>
              <span className="font-mono-tabular text-base font-semibold text-sky-300">
                {runSummary.totalPoliceHandedOver}
              </span>
            </div>
            <div>
              <span className="text-emerald-200/70 block">Trampas</span>
              <span className="font-mono-tabular text-base font-semibold text-amber-200">
                {runSummary.totalTrapsDisarmed}
              </span>
            </div>
          </div>

          {/* Pena aplicable y tarea comunitaria por transgresión contra la vida animal */}
          <div className="rounded-xl bg-[#0e201b] border border-sky-700/60 p-3.5 sm:p-4 flex flex-col gap-2.5">
            <div className="flex items-center gap-2 text-sky-300">
              <Scale className="w-4 h-4 shrink-0" />
              <h3 className="text-xs sm:text-sm font-bold text-[#f5f1e6]">
                Sanción judicial y tarea comunitaria por daño a la vida animal
              </h3>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-100/80 leading-relaxed">
              {runSummary.totalPoliceHandedOver > 0 || runSummary.totalDetained > 0 || runSummary.totalDisarmed > 0
                ? `Los ${Math.max(runSummary.totalPoliceHandedOver, runSummary.totalDetained, runSummary.totalDisarmed)} cazador(es) neutralizados o detenidos durante la partida quedan a disposición de la Justicia por su severa transgresión contra la fauna silvestre:`
                : 'Toda captura, acoso o colocación de trampas contra la fauna silvestre constituye una severa transgresión ambiental sancionada por ley:'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] sm:text-xs">
              <div className="rounded-lg bg-[#132923] border border-sky-800/50 p-2.5">
                <p className="font-semibold text-sky-300 mb-1">Pena aplicable</p>
                <p className="text-emerald-100/80 leading-relaxed">
                  De <strong>1 a 4 años de prisión efectiva</strong> (agravada por uso de trampas o caza de especies protegidas), multa económica severa y decomiso definitivo de armas.
                </p>
              </div>
              <div className="rounded-lg bg-[#132923] border border-emerald-800/50 p-2.5">
                <p className="font-semibold text-emerald-300 mb-1">Tarea comunitaria obligatoria</p>
                <p className="text-emerald-100/80 leading-relaxed">
                  Entre <strong>120 y 300 horas</strong> de trabajo reparador no remunerado: asistencia en refugios de fauna, reforestación de bosques, limpieza de hábitats y educación ambiental.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={onPlayAgain}
                className="flex-1 py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Jugar de nuevo</span>
              </button>
              <button
                type="button"
                onClick={onBackToTitle}
                className="py-3 px-4 rounded-xl border border-emerald-800/70 text-emerald-100 hover:bg-emerald-900/40 text-sm font-medium transition-colors whitespace-nowrap"
              >
                Volver al inicio
              </button>
            </div>
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setDonationOpen(true)}
                className="text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                Apoyar para crear más juegos concientizadores 💚
              </button>
            </div>
            <p className="text-center text-xs text-emerald-200/75 pt-1">
              «Basta con el maltrato animal, sus derechos son también los nuestros.»
            </p>
          </div>
        </div>
      )}
      <DonationModal open={donationOpen} onClose={() => setDonationOpen(false)} />
      <ClearHistoryModal
        open={clearHistoryOpen}
        highScore={highScore}
        totalSavedAllTime={totalSavedAllTime}
        onConfirm={onClearHistory}
        onClose={() => setClearHistoryOpen(false)}
      />
    </div>
  );
};
