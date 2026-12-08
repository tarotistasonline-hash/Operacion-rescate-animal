import React, { useEffect, useRef, useState } from 'react';
import {
  Shield,
  Heart,
  VolumeX,
  Play,
  Compass,
  Globe,
  Users,
  Megaphone,
  Music,
  UserCheck,
  HeartHandshake,
  Palette,
  Check,
  Sparkles,
} from 'lucide-react';
import { BIOME_OPTIONS, BIOMES, DIFFICULTIES } from '../game/constants';
import { getCachedSpriteDataUrl, loadAllSprites, SpriteKey } from '../game/spriteLoader';
import { AggressorActionMode, DifficultyId, SelectedBiomeSetting } from '../game/types';
import { DonationModal } from './DonationModal';
import { ClearHistoryModal } from './ClearHistoryModal';
import rescueHouseImg from '../assets/images/biome_bosque_nublado_1796586191624.jpg';
import bosqueMapImg from '../assets/images/arena_sanctuary_map_1796601099187.jpg';
import sabanaBiomeImg from '../assets/images/biome_sabana_dorada_1796586191896.jpg';
import valleBiomeImg from '../assets/images/biome_valle_crepuscular_1796654367003.jpg';

const heroSanctuaryImg = rescueHouseImg;

interface TitleScreenProps {
  difficulty: DifficultyId;
  onSelectDifficulty: (d: DifficultyId) => void;
  aggressorMode: AggressorActionMode;
  onSelectAggressorMode: (mode: AggressorActionMode) => void;
  selectedBiome: SelectedBiomeSetting;
  onSelectBiome: (biome: SelectedBiomeSetting) => void;
  onStartGame: () => void;
  highScore: number;
  totalSavedAllTime: number;
  onClearHistory?: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

interface CountryStat {
  name: string;
  count: number;
}

interface VisitStatsResponse {
  totalExternalVisits: number;
  countriesCount: number;
  countries: CountryStat[];
}

const CREATOR_STORAGE_KEY = 'salvando_animalitos_is_creator_v2';
const CREATOR_ACCESS_STORAGE_KEY = 'salvando_animalitos_creator_access_v1';
const VISITOR_ID_STORAGE_KEY = 'salvando_animalitos_visitor_id_v1';

function getOrCreateVisitorId(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `vis_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `vis_fallback_${Date.now()}`;
  }
}

function detectCreatorAccess(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('creador');
    if (param === '1') {
      window.localStorage.setItem(CREATOR_ACCESS_STORAGE_KEY, 'true');
      return true;
    }
    if (param === '0') {
      window.localStorage.removeItem(CREATOR_ACCESS_STORAGE_KEY);
      window.localStorage.setItem(CREATOR_STORAGE_KEY, 'false');
      return false;
    }
    if (window.localStorage.getItem(CREATOR_ACCESS_STORAGE_KEY) === 'true') {
      return true;
    }
    const host = window.location.hostname;
    return host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1';
  } catch {
    return false;
  }
}

function detectInitialCreatorFlag(hasAccess: boolean): boolean {
  if (!hasAccess) return false;
  try {
    const saved = window.localStorage.getItem(CREATOR_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
    window.localStorage.setItem(CREATOR_STORAGE_KEY, 'true');
    return true;
  } catch {
    return true;
  }
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  difficulty,
  onSelectDifficulty,
  aggressorMode,
  onSelectAggressorMode,
  selectedBiome,
  onSelectBiome,
  onStartGame,
  highScore,
  totalSavedAllTime,
  onClearHistory = () => {},
  muted,
  onToggleMute,
}) => {
  const [heroLoaded, setHeroLoaded] = useState(true);
  const [bosqueLoaded, setBosqueLoaded] = useState(true);
  const [sabanaLoaded, setSabanaLoaded] = useState(true);
  const [valleLoaded, setValleLoaded] = useState(true);
  const [spritesReady, setSpritesReady] = useState(false);

  const [hasCreatorAccess] = useState<boolean>(() => detectCreatorAccess());
  const [isCreator, setIsCreator] = useState<boolean>(() =>
    detectInitialCreatorFlag(detectCreatorAccess())
  );
  const [visitStats, setVisitStats] = useState<VisitStatsResponse>({
    totalExternalVisits: 0,
    countriesCount: 0,
    countries: [],
  });
  const [visitsLoading, setVisitsLoading] = useState(true);
  const [visitsNotice, setVisitsNotice] = useState<string | null>(null);
  const [donationOpen, setDonationOpen] = useState(false);
  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);
  const [instructionLang, setInstructionLang] = useState<'es' | 'en' | 'pt' | 'fr'>('es');

  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let mounted = true;
    void loadAllSprites().then(() => {
      if (mounted) setSpritesReady(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Live animated fireflies & golden pollen over the hero illustration
  useEffect(() => {
    const canvas = heroCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const motes = Array.from({ length: 30 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.015,
      vy: -0.012 - Math.random() * 0.018,
      radius: 1.4 + (i % 3) * 0.85,
      phase: Math.random() * Math.PI * 2,
      hue: i % 4 === 0 ? '110, 231, 183' : '253, 224, 71',
    }));

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -0.05) m.y = 1.05;
        if (m.x < -0.05) m.x = 1.05;
        if (m.x > 1.05) m.x = -0.05;

        const alpha = 0.28 + Math.abs(Math.sin(now * 0.0022 + m.phase)) * 0.58;
        const px = m.x * w;
        const py = m.y * h;

        const glow = ctx.createRadialGradient(px, py, 0, px, py, m.radius * 4.5);
        glow.addColorStop(0, `rgba(${m.hue}, ${alpha})`);
        glow.addColorStop(1, `rgba(${m.hue}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(px, py, m.radius * 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 252, 235, ${Math.min(1, alpha + 0.15)})`;
        ctx.beginPath();
        ctx.arc(px, py, m.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Register real visit (excluding creator) on backend
  useEffect(() => {
    let active = true;
    const visitorId = getOrCreateVisitorId();
    let timeZone = '';
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch {
      timeZone = '';
    }
    const language = typeof navigator !== 'undefined' ? navigator.language || '' : '';

    fetch('/api/visits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        visitorId,
        isCreator,
        timeZone,
        language,
      }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('HTTP error'))))
      .then((data: VisitStatsResponse) => {
        if (!active) return;
        setVisitStats({
          totalExternalVisits: data.totalExternalVisits ?? 0,
          countriesCount: data.countriesCount ?? 0,
          countries: Array.isArray(data.countries) ? data.countries : [],
        });
        setVisitsLoading(false);
      })
      .catch(() => {
        if (active) setVisitsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isCreator]);

  const handleToggleCreatorMode = async () => {
    const nextCreator = !isCreator;
    const visitorId = getOrCreateVisitorId();
    try {
      window.localStorage.setItem(CREATOR_STORAGE_KEY, nextCreator ? 'true' : 'false');
    } catch {
      // Ignore storage error
    }
    setIsCreator(nextCreator);

    if (nextCreator) {
      try {
        const res = await fetch('/api/visits/exclude-self', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ visitorId }),
        });
        if (res.ok) {
          const data = (await res.json()) as VisitStatsResponse;
          setVisitStats({
            totalExternalVisits: data.totalExternalVisits ?? 0,
            countriesCount: data.countriesCount ?? 0,
            countries: Array.isArray(data.countries) ? data.countries : [],
          });
        }
      } catch {
        // Ignore network error
      }
      setVisitsNotice('Modo Creador activado: tus visitas ya no suman en el contador.');
    } else {
      setVisitsNotice('Modo Visitante activo: tu navegador se contabiliza como visita externa.');
    }
  };

  const handleSelectBiomeAndStart = (biome: SelectedBiomeSetting) => {
    onSelectBiome(biome);
    onStartGame();
  };

  const getSpritePreview = (key: SpriteKey): string | undefined => {
    if (!spritesReady) return getCachedSpriteDataUrl(key);
    return getCachedSpriteDataUrl(key);
  };

  const rangerUrl = getSpritePreview('ranger');
  const foxUrl = getSpritePreview('zorro');
  const jaguarUrl = getSpritePreview('jaguar');
  const poacherUrl = getSpritePreview('poacher');

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#0d1f18] text-[#f5f1e6] flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-emerald-500/30 bg-[#0d1f18]/95 relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-iridescent-veil opacity-45" />
        <div className="relative max-w-[1200px] mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-6">
          <span className="font-display text-[10px] sm:text-sm md:text-base font-bold tracking-tight text-iridescent-amber leading-tight min-w-0">
            Rescatando animalitos del acecho de cazadores furtivos
          </span>

          <div className="hidden md:flex items-center gap-4 text-xs text-emerald-200/80 whitespace-nowrap">
            <span>
              Récord:{' '}
              <strong className="font-mono-tabular text-[#f5f1e6]">
                {highScore.toLocaleString('es-ES')}
              </strong>{' '}
              pts
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Fauna salvada:{' '}
              <strong className="font-mono-tabular text-emerald-300">{totalSavedAllTime}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center gap-2 min-w-[44px] min-h-[44px] px-2.5 sm:px-3 py-2 rounded-lg border border-emerald-800/70 text-xs font-medium text-emerald-100 hover:bg-emerald-900/40 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              aria-label={muted ? 'Activar música y sonido' : 'Silenciar música y sonido'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-300" />
              ) : (
                <Music className="w-4 h-4 text-amber-300" />
              )}
              <span className="hidden md:inline">
                {muted ? 'Música silenciada' : 'Música y sonido'}
              </span>
            </button>
            <button
              type="button"
              onClick={onStartGame}
              className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] px-3 sm:px-4 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span className="sm:hidden">Jugar</span>
              <span className="hidden sm:inline">Iniciar rescate</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col gap-4 sm:gap-5">
        {/* TOP ROW */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-3 sm:gap-4">
          {/* Panel de Creador & Contador Real de Visitas por País (solo visible para el creador) */}
          {hasCreatorAccess && (
            <div
              aria-label="Contador global de visitas y panel del creador"
              className="md:col-span-6 relative overflow-hidden bg-[#142a21] border border-emerald-700/60 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5"
            >
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-iridescent-veil opacity-35" />
              <div className="relative flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-iridescent-amber flex items-center gap-2">
                  <Globe className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Visitas de otros países · Panel Creador</span>
                </h2>
                <button
                  type="button"
                  onClick={handleToggleCreatorMode}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-900/70 hover:bg-emerald-900 border border-amber-400/50 text-[11px] font-semibold text-amber-200 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-amber-400"
                >
                  {isCreator ? 'Probar como visitante' : 'Soy el creador (excluir)'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#0f221b] border border-emerald-800/50 rounded-xl px-3 py-2 flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-[11px] text-emerald-200/70 leading-tight">Visitas externas</p>
                    <p className="font-mono-tabular text-lg font-bold text-[#f5f1e6] leading-tight">
                      {visitsLoading ? '...' : visitStats.totalExternalVisits.toLocaleString('es-ES')}
                    </p>
                  </div>
                </div>

                <div className="bg-[#0f221b] border border-emerald-800/50 rounded-xl px-3 py-2 flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <p className="text-[11px] text-emerald-200/70 leading-tight">Países activos</p>
                    <p className="font-mono-tabular text-lg font-bold text-amber-300 leading-tight">
                      {visitsLoading ? '...' : visitStats.countriesCount}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-200/80 pt-1 border-t border-emerald-800/40">
                <span className="flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    {isCreator
                      ? 'Modo Creador activo (tus visitas no suman)'
                      : 'Modo Visitante público (tu visita cuenta)'}
                  </span>
                </span>
                {visitStats.countries.length > 0 ? (
                  <span className="text-emerald-100/90">
                    {visitStats.countries
                      .slice(0, 5)
                      .map((c) => `${c.name} (${c.count})`)
                      .join(' · ')}
                  </span>
                ) : (
                  <span className="text-emerald-200/65">
                    {visitsLoading ? 'Consultando...' : 'Sin visitas externas aún'}
                  </span>
                )}
              </div>

              {visitsNotice ? (
                <p className="text-[11px] text-amber-200/95 bg-[#0f221b] border border-emerald-800/50 rounded-lg px-2.5 py-1">
                  {visitsNotice}
                </p>
              ) : null}
            </div>
          )}

          {/* Cómo jugar & Multilenguaje */}
          <article
            className={`${
              hasCreatorAccess ? 'md:col-span-6' : 'md:col-span-12'
            } bg-[#142a21] border border-emerald-800/60 rounded-2xl p-3.5 sm:p-4 flex flex-col justify-between gap-2.5`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-iridescent">
                  {instructionLang === 'en' ? 'How to Play' : instructionLang === 'pt' ? 'Como Jogar' : instructionLang === 'fr' ? 'Comment Jouer' : 'Cómo jugar'}
                </h2>
                <div className="flex items-center gap-1 bg-[#0f221b] border border-emerald-800/70 rounded-lg p-0.5">
                  {(['es', 'en', 'pt', 'fr'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setInstructionLang(lang)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase transition-colors ${
                        instructionLang === lang
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'text-emerald-200/70 hover:text-[#f5f1e6]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-emerald-200/75">
                  {instructionLang === 'en' ? 'Move: Click/WASD · Dash: Space' : instructionLang === 'pt' ? 'Mover: Clique/WASD · Impulso: Espaço' : instructionLang === 'fr' ? 'Déplacement: Clic/WASD' : 'Mover: Clic/WASD · Impulso: Espacio'}
                </span>
                <button
                  type="button"
                  onClick={() => setClearHistoryOpen(true)}
                  className="px-2 py-0.5 rounded-lg border border-rose-800/60 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 text-[11px] font-semibold transition-colors"
                >
                  {instructionLang === 'en' ? 'Clear History' : instructionLang === 'pt' ? 'Limpar Histórico' : instructionLang === 'fr' ? 'Effacer historique' : 'Limpiar historial'}
                </button>
              </div>
            </div>

            <ul
              className={`text-xs text-emerald-100/85 leading-snug ${
                hasCreatorAccess ? 'space-y-1.5' : 'grid grid-cols-1 md:grid-cols-3 gap-3'
              }`}
            >
              <li>
                <strong className="text-amber-300">
                  {instructionLang === 'en' ? 'Protect & Rescue:' : instructionLang === 'pt' ? 'Proteja e resgate:' : instructionLang === 'fr' ? 'Protégez et sauvez:' : 'Protege y rescata:'}
                </strong>
                {instructionLang === 'en' ? ' deflect bullets with your shield and guide each animal to the Safe Sanctuary.' : instructionLang === 'pt' ? ' desvie balas com seu escudo e guie cada animalzinho até o Refúgio Seguro.' : instructionLang === 'fr' ? ' déviez les balles avec votre bouclier et guidez chaque animal vers le Sanctuaire.' : ' desvía las balas con tu escudo y guía a cada animalito hasta el Refugio Seguro.'}
              </li>
              <li>
                <strong className="text-amber-300">
                  {instructionLang === 'en' ? 'Disarm Danger:' : instructionLang === 'pt' ? 'Desarme o perigo:' : instructionLang === 'fr' ? 'Désarmez le danger:' : 'Desarma el peligro:'}
                </strong>
                {instructionLang === 'en' ? ' disable ground traps and use the Whistle (Q) to stop poachers.' : instructionLang === 'pt' ? ' desative armadilhas e use o Apito (Q) para parar os caçadores.' : instructionLang === 'fr' ? ' désactivez les pièges et utilisez le Sifflet (Q) pour arrêter les braconniers.' : ' inutiliza cepos en el suelo y usa el Silbato (Q) para frenar a los cazadores.'}
              </li>
              <li className="flex items-start gap-1.5">
                <Megaphone className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-amber-200">
                    {instructionLang === 'en' ? 'Non-Lethal Control (R):' : instructionLang === 'pt' ? 'Ação Não Letal (R):' : instructionLang === 'fr' ? 'Action Non Létale (R):' : 'Inmovilizar sin violencia (R):'}
                  </strong>
                  {instructionLang === 'en'
                    ? ' pick Capture Net, Pepper Spray, or Rubber Bullet (one only) to wrap/disable poachers so police can pick them up or you can drag them to the Police Post.'
                    : instructionLang === 'pt'
                      ? ' escolha Rede, Gás de Pimenta ou Bala de Borracha (apenas um) para envolver ou desativar caçadores e entregá-los à polícia.'
                      : instructionLang === 'fr'
                        ? ' choisissez Filet, Gaz poivre ou Balle caoutchouc (un seul) pour immobiliser sans violence avant le passage de la police.'
                        : ' elige Red capturadora, Gas pimienta o Bala de goma (uno solo) para envolver o desactivar cazadores y que la policía se los lleve o arrastrarlos al Puesto.'}
                </span>
              </li>
            </ul>
          </article>
        </section>

        {/* SECOND ROW: Animated Hero Artwork + Cast / Difficulty / Start */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          {/* Animated Hero Sanctuary Painting (iridescent frame + prism veil + live fireflies) */}
          <div className="lg:col-span-7 p-[1.5px] rounded-2xl bg-iridescent-frame shadow-[0_0_32px_rgba(52,211,153,0.16)] flex">
            <div className="relative rounded-[14.5px] overflow-hidden bg-[#142a21] w-full flex flex-col">
              <div className="relative flex-1 overflow-hidden aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto min-h-[240px] sm:min-h-[300px] lg:min-h-[340px]">
                {heroLoaded ? (
                  <img
                    src={heroSanctuaryImg}
                    alt="Guardabosques protegiendo fauna silvestre con su escudo en el bosque"
                    referrerPolicy="no-referrer"
                    decoding="async"
                    onError={() => setHeroLoaded(false)}
                    className="absolute inset-0 w-full h-full object-cover animate-kenburns-sanctuary"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-emerald-950 via-[#142a21] to-amber-950/50 text-center">
                    <Shield className="w-14 h-14 text-amber-400 mb-3" />
                    <p className="font-display text-xl sm:text-2xl text-emerald-100">
                      Santuario de Fauna Silvestre
                    </p>
                  </div>
                )}

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-iridescent-veil mix-blend-screen opacity-75"
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-12 bg-gradient-to-r from-transparent via-amber-200/20 to-transparent blur-2xl animate-sunbeam-sweep"
                />

                <canvas
                  ref={heroCanvasRef}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                />

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1f18] via-[#0d1f18]/35 to-transparent" />

                <div className="absolute bottom-0 inset-x-0 p-4 sm:p-5">
                  <p className="text-[11px] sm:text-xs font-semibold text-iridescent-amber mb-1">
                    Wildlife Guardian · Juego gratis de rescate animal
                  </p>
                  <h1 className="font-display text-sm sm:text-lg md:text-xl font-bold text-[#f5f1e6] leading-snug max-w-2xl">
                    Rescatando animalitos{' '}
                    <span className="text-iridescent">del acecho de cazadores furtivos</span>
                  </h1>
                  <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                    Detén las balas con tu escudo y guía a la fauna hacia el refugio.
                  </p>
                </div>
              </div>

              <div className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#0f221b] border-t border-emerald-800/50">
                <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
                  <strong className="text-amber-300 font-semibold">
                    Rescatando animalitos del acecho de cazadores furtivos
                  </strong>{' '}
                  es un juego gratis de acción y rescate animal donde proteges a la fauna silvestre
                  de cazadores furtivos y trampas en la selva, la sabana y el valle. Muévete con
                  clic, arrastre o{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700/70 text-[11px] font-mono text-amber-200">
                    WASD
                  </kbd>
                  , orienta tu escudo con el cursor para desviar disparos y acompaña a cada animal
                  al Refugio Seguro usando{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700/70 text-[11px] font-mono text-amber-200">
                    Espacio
                  </kbd>{' '}
                  para impulsarte,{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700/70 text-[11px] font-mono text-amber-200">
                    Q
                  </kbd>
                  /
                  <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700/70 text-[11px] font-mono text-amber-200">
                    E
                  </kbd>{' '}
                  para el silbato y{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-700/70 text-[11px] font-mono text-amber-200">
                    R
                  </kbd>{' '}
                  para inmovilizar cazadores sin violencia con red capturadora, gas pimienta o bala de goma.
                </p>
              </div>
            </div>
          </div>

          {/* Right Panel: Cast, Difficulty & Start */}
          <div className="lg:col-span-5 relative overflow-hidden bg-[#142a21] border border-emerald-700/60 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-iridescent-veil opacity-30" />
            <div className="relative">
              <h2 className="font-display text-lg font-bold text-iridescent-amber mb-1">
                Defiende el santuario
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                Cada animal rescatado te da un impulso especial. Elige tu desafío y salta a proteger la reserva.
              </p>

              <div className="mt-3 grid grid-cols-3 gap-2 pt-3 border-t border-emerald-800/50 text-center">
                <div className="flex flex-col items-center gap-1 bg-[#0f221b] border border-emerald-800/40 rounded-xl py-2 px-1">
                  <div className="w-12 h-12 flex items-center justify-center">
                    {rangerUrl ? (
                      <img
                        src={rangerUrl}
                        alt="Guardabosques protectora"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Shield className="w-7 h-7 text-amber-300" />
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-amber-200 truncate w-full">
                    Guardabosques
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1 bg-[#0f221b] border border-emerald-800/40 rounded-xl py-2 px-1">
                  <div className="w-12 h-12 flex items-center justify-center gap-0.5">
                    {foxUrl ? (
                      <img
                        src={foxUrl}
                        alt="Zorro andino"
                        referrerPolicy="no-referrer"
                        className="w-1/2 h-full object-contain"
                      />
                    ) : null}
                    {jaguarUrl ? (
                      <img
                        src={jaguarUrl}
                        alt="Cachorro de jaguar"
                        referrerPolicy="no-referrer"
                        className="w-1/2 h-full object-contain"
                      />
                    ) : !foxUrl ? (
                      <Heart className="w-7 h-7 text-emerald-300" />
                    ) : null}
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-300 truncate w-full">
                    Fauna silvestre
                  </span>
                </div>

                <div className="flex flex-col items-center gap-1 bg-[#0f221b] border border-emerald-800/40 rounded-xl py-2 px-1">
                  <div className="w-12 h-12 flex items-center justify-center">
                    {poacherUrl ? (
                      <img
                        src={poacherUrl}
                        alt="Cazador furtivo"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Compass className="w-7 h-7 text-rose-300" />
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-iridescent truncate w-full">
                    Cazadores furtivos
                  </span>
                </div>
              </div>
            </div>

            {/* Elegir escenario o fondo con 1 clic */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-200/90 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-amber-300" />
                  <span>Escenario o fondo (1 clic)</span>
                </span>
                <span className="text-[11px] text-amber-300/90 font-mono">
                  {selectedBiome === 'auto'
                    ? '✨ Por salvatajes'
                    : BIOMES[selectedBiome].name}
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
                      onClick={() => handleSelectBiomeAndStart(opt.id)}
                      className={`text-left px-2.5 py-1.5 rounded-xl border transition-all focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        isActive
                          ? 'bg-emerald-900/85 border-amber-400/90 text-[#f5f1e6] shadow-[0_0_14px_rgba(251,191,36,0.2)]'
                          : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate flex items-center gap-1.5">
                          <span>{opt.emoji}</span>
                          <span className="truncate">{opt.shortLabel}</span>
                        </span>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                      </div>
                      <p className="text-[10px] text-emerald-200/65 truncate mt-0.5">
                        {opt.id === 'auto' ? 'Avance progresivo' : opt.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-emerald-200/80">
                Nivel de dificultad
              </span>
              <div className="flex flex-col gap-1.5">
                {(Object.keys(DIFFICULTIES) as DifficultyId[]).map((id) => {
                  const cfg = DIFFICULTIES[id];
                  const active = difficulty === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectDifficulty(id)}
                      className={`w-full text-left px-3.5 py-2 rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                        active
                          ? 'bg-emerald-900/70 border-amber-400/80 text-[#f5f1e6]'
                          : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/80 hover:border-emerald-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs sm:text-sm font-semibold truncate">
                          {cfg.label}
                        </span>
                        {active && (
                          <span className="text-[11px] font-medium text-amber-300 whitespace-nowrap shrink-0">
                            Seleccionado
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-emerald-200/70 mt-0.5">{cfg.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Método no letal ante el cazador */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-emerald-200/80">
                Método no letal (elige uno solo, tecla R)
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onSelectAggressorMode('red_captura')}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    aggressorMode === 'red_captura'
                      ? 'bg-emerald-500/20 border-emerald-400 text-[#f5f1e6]'
                      : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                  }`}
                >
                  <span className="block text-xs font-semibold">Red capturadora</span>
                  <span className="block text-[10px] text-emerald-200/75 mt-0.5">
                    Envuelve en red
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAggressorMode('gas_pimienta')}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    aggressorMode === 'gas_pimienta'
                      ? 'bg-amber-500/20 border-amber-400 text-[#f5f1e6]'
                      : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                  }`}
                >
                  <span className="block text-xs font-semibold">Gas pimienta</span>
                  <span className="block text-[10px] text-emerald-200/75 mt-0.5">
                    Rocío cercano
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectAggressorMode('bala_goma')}
                  className={`px-2.5 py-2 rounded-xl border text-left transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    aggressorMode === 'bala_goma'
                      ? 'bg-sky-500/20 border-sky-400 text-[#f5f1e6]'
                      : 'bg-[#0f221b] border-emerald-800/60 text-emerald-100/75 hover:border-emerald-700'
                  }`}
                >
                  <span className="block text-xs font-semibold">Bala de goma</span>
                  <span className="block text-[10px] text-emerald-200/75 mt-0.5">
                    A distancia
                  </span>
                </button>
              </div>
              <p className="text-[11px] text-emerald-200/70 leading-snug">
                Al envolverlo o desactivarlo, pasa la policía a llevárselo detenido o puedes arrastrarlo al Puesto Policial.
              </p>
            </div>

            <button
              type="button"
              onClick={onStartGame}
              className="relative w-full min-h-[48px] py-3 px-5 rounded-xl bg-iridescent-cta hover:brightness-110 text-slate-950 font-bold text-sm sm:text-base transition-all flex items-center justify-center gap-2.5 shadow-[0_0_24px_rgba(251,191,36,0.35)] focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Iniciar rescate</span>
            </button>
          </div>
        </section>

        {/* Cartel de concientización */}
        <section
          aria-label="Mensaje de protección animal"
          className="p-[1.5px] rounded-2xl bg-iridescent-frame shadow-[0_0_24px_rgba(52,211,153,0.12)]"
        >
          <div className="relative overflow-hidden bg-[#142a21] rounded-[14.5px] px-4 sm:px-8 py-4 sm:py-5 text-center flex flex-col items-center justify-center gap-1.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-iridescent-veil opacity-35"
            />
            <p className="relative font-display text-base sm:text-xl font-bold text-iridescent-amber text-balance leading-snug max-w-3xl">
              «Basta con el maltrato animal, sus derechos son también los nuestros.»
            </p>
            <p className="relative text-xs text-emerald-200/75">
              Cuidar su vida y su hábitat es defender el futuro de todos.
            </p>
          </div>
        </section>

        {/* Biomes Selection (all 3 painted scenarios selectable with 1 click) */}
        <section aria-label="Elegir escenario o fondo con 1 clic" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-iridescent-amber flex items-center gap-2">
                <Palette className="w-4 h-4 text-amber-300" />
                <span>Elige tu escenario o fondo con un clic</span>
              </h2>
              <p className="text-xs text-emerald-200/80 mt-0.5">
                Haz clic en cualquier escenario para jugar directamente en él, o activa la progresión por salvatajes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectBiome('auto')}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all focus-visible:outline-2 focus-visible:outline-amber-400 ${
                selectedBiome === 'auto'
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.4)]'
                  : 'bg-[#142a21] border-emerald-700/60 text-emerald-100 hover:border-amber-400/60'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Modo Progresión por Salvatajes (Bosque → Sabana → Valle)</span>
              {selectedBiome === 'auto' && <Check className="w-3.5 h-3.5 ml-1" />}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {/* Bosque Nublado */}
            <article
              role="button"
              tabIndex={0}
              onClick={() => handleSelectBiomeAndStart('bosque')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectBiomeAndStart('bosque');
                }
              }}
              className={`p-[1.5px] rounded-2xl transition-all cursor-pointer group flex text-left focus-visible:outline-2 focus-visible:outline-amber-400 ${
                selectedBiome === 'bosque'
                  ? 'bg-gradient-to-br from-amber-300 via-emerald-400 to-amber-500 ring-2 ring-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.4)] scale-[1.01]'
                  : 'bg-iridescent-frame hover:scale-[1.01]'
              }`}
            >
              <div className="bg-[#142a21] rounded-[14.5px] overflow-hidden flex flex-col w-full">
                <div className="relative shrink-0 aspect-[16/9] min-h-[180px] w-full bg-[#0f221b] overflow-hidden">
                  <div className="absolute top-2.5 left-2.5 z-20">
                    {selectedBiome === 'bosque' ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg border border-amber-200">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>✓ Fondo seleccionado</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/60 text-emerald-200 font-semibold text-xs flex items-center gap-1.5 group-hover:bg-emerald-950 group-hover:text-amber-200 transition-colors">
                        <span>Elegir con 1 clic</span>
                      </span>
                    )}
                  </div>

                  {bosqueLoaded ? (
                    <img
                      src={bosqueMapImg}
                      alt="Bosque Nublado"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      decoding="async"
                      onError={() => setBosqueLoaded(false)}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-emerald-300/70 text-xs">
                      Bosque Nublado
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-iridescent-veil mix-blend-screen opacity-55"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-xs text-iridescent-amber font-semibold">
                        🌲 {BIOMES.bosque.name}
                      </p>
                      {selectedBiome === 'bosque' && (
                        <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider">
                          Activo
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[#f5f1e6]">
                      Senderos entre la niebla
                    </h3>
                    <p className="text-xs text-emerald-100/75 mt-1 leading-relaxed">
                      {BIOMES.bosque.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-emerald-800/40 flex items-center justify-between text-xs">
                    <span className="text-emerald-200/70 truncate">
                      Cervatillos, zorros y osos
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        selectedBiome === 'bosque'
                          ? 'text-amber-300'
                          : 'text-emerald-300 group-hover:text-amber-200'
                      }`}
                    >
                      {selectedBiome === 'bosque' ? '✓ Activo' : 'Elegir fondo →'}
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* Sabana Dorada */}
            <article
              role="button"
              tabIndex={0}
              onClick={() => handleSelectBiomeAndStart('sabana')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectBiomeAndStart('sabana');
                }
              }}
              className={`p-[1.5px] rounded-2xl transition-all cursor-pointer group flex text-left focus-visible:outline-2 focus-visible:outline-amber-400 ${
                selectedBiome === 'sabana'
                  ? 'bg-gradient-to-br from-amber-300 via-amber-500 to-orange-500 ring-2 ring-amber-400 shadow-[0_0_28px_rgba(251,191,36,0.4)] scale-[1.01]'
                  : 'bg-iridescent-frame hover:scale-[1.01]'
              }`}
            >
              <div className="bg-[#142a21] rounded-[14.5px] overflow-hidden flex flex-col w-full">
                <div className="relative shrink-0 aspect-[16/9] min-h-[180px] w-full bg-[#0f221b] overflow-hidden">
                  <div className="absolute top-2.5 left-2.5 z-20">
                    {selectedBiome === 'sabana' ? (
                      <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg border border-amber-200">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>✓ Fondo seleccionado</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/60 text-emerald-200 font-semibold text-xs flex items-center gap-1.5 group-hover:bg-emerald-950 group-hover:text-amber-200 transition-colors">
                        <span>Elegir con 1 clic</span>
                      </span>
                    )}
                  </div>

                  {sabanaLoaded ? (
                    <img
                      src={sabanaBiomeImg}
                      alt="Sabana Dorada"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      decoding="async"
                      onError={() => setSabanaLoaded(false)}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-amber-300/70 text-xs">
                      Sabana Dorada
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-iridescent-veil mix-blend-screen opacity-55"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-xs text-iridescent-amber font-semibold">
                        🌅 {BIOMES.sabana.name}
                      </p>
                      {selectedBiome === 'sabana' && (
                        <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider">
                          Activo
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[#f5f1e6]">
                      Praderas al atardecer
                    </h3>
                    <p className="text-xs text-emerald-100/75 mt-1 leading-relaxed">
                      {BIOMES.sabana.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-emerald-800/40 flex items-center justify-between text-xs">
                    <span className="text-emerald-200/70 truncate">
                      Pumas, flamencos y jaguares
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        selectedBiome === 'sabana'
                          ? 'text-amber-300'
                          : 'text-amber-300 group-hover:text-amber-200'
                      }`}
                    >
                      {selectedBiome === 'sabana' ? '✓ Activo' : 'Elegir fondo →'}
                    </span>
                  </div>
                </div>
              </div>
            </article>

            {/* Valle Crepuscular */}
            <article
              role="button"
              tabIndex={0}
              onClick={() => handleSelectBiomeAndStart('valle')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectBiomeAndStart('valle');
                }
              }}
              className={`p-[1.5px] rounded-2xl transition-all cursor-pointer group flex text-left focus-visible:outline-2 focus-visible:outline-amber-400 ${
                selectedBiome === 'valle'
                  ? 'bg-gradient-to-br from-emerald-400 via-teal-400 to-cyan-500 ring-2 ring-emerald-400 shadow-[0_0_28px_rgba(52,211,153,0.4)] scale-[1.01]'
                  : 'bg-iridescent-frame hover:scale-[1.01]'
              }`}
            >
              <div className="bg-[#142a21] rounded-[14.5px] overflow-hidden flex flex-col w-full">
                <div className="relative shrink-0 aspect-[16/9] min-h-[180px] w-full bg-[#0f221b] overflow-hidden">
                  <div className="absolute top-2.5 left-2.5 z-20">
                    {selectedBiome === 'valle' ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-lg border border-emerald-200">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>✓ Fondo seleccionado</span>
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md border border-emerald-400/60 text-emerald-200 font-semibold text-xs flex items-center gap-1.5 group-hover:bg-emerald-950 group-hover:text-amber-200 transition-colors">
                        <span>Elegir con 1 clic</span>
                      </span>
                    )}
                  </div>

                  {valleLoaded ? (
                    <img
                      src={valleBiomeImg}
                      alt="Valle Crepuscular"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      decoding="async"
                      onError={() => setValleLoaded(false)}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-emerald-300/70 text-xs">
                      Valle Crepuscular
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-iridescent-veil mix-blend-screen opacity-55"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <p className="text-xs text-iridescent-amber font-semibold">
                        🌙 {BIOMES.valle.name}
                      </p>
                      {selectedBiome === 'valle' && (
                        <span className="text-[10px] text-emerald-300 font-bold uppercase tracking-wider">
                          Activo
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[#f5f1e6]">
                      Riberas con luciérnagas
                    </h3>
                    <p className="text-xs text-emerald-100/75 mt-1 leading-relaxed">
                      {BIOMES.valle.description}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-emerald-800/40 flex items-center justify-between text-xs">
                    <span className="text-emerald-200/70 truncate">
                      Carpinchos, lechuzas y tucanes
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        selectedBiome === 'valle'
                          ? 'text-emerald-300'
                          : 'text-emerald-300 group-hover:text-amber-200'
                      }`}
                    >
                      {selectedBiome === 'valle' ? '✓ Activo' : 'Elegir fondo →'}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>
      </main>
      <footer className="w-full py-6 px-4 text-center text-xs sm:text-sm text-emerald-100 border-t border-emerald-800/60 flex items-center justify-center mt-4 bg-[#142a21]/80 rounded-xl">
        <button
          type="button"
          onClick={() => setDonationOpen(true)}
          className="group flex flex-col items-center text-center transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 rounded-lg px-4 py-1"
        >
          <span className="text-sm sm:text-base font-bold text-amber-300 group-hover:text-amber-200 underline underline-offset-4 mb-2">
            Apoyar!
          </span>
          <span className="text-xs sm:text-sm font-medium text-emerald-100/90 leading-snug">
            para seguir creando más juegos
            <br />
            concientizadores
          </span>
          <span className="mt-2 text-base leading-none" aria-hidden="true">
            💚
          </span>
        </button>
      </footer>
      <DonationModal open={donationOpen} onClose={() => setDonationOpen(false)} />
      <ClearHistoryModal
        open={clearHistoryOpen}
        highScore={highScore}
        totalSavedAllTime={totalSavedAllTime}
        onConfirm={onClearHistory || (() => {})}
        onClose={() => setClearHistoryOpen(false)}
      />
    </div>
  );
};
