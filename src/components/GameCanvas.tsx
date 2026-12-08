import React, { useEffect, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  BIOMES,
  DETENTION_ZONE,
  DIFFICULTIES,
  SANCTUARY_ZONE,
  SPECIES_DATA,
  WAVE_DEFINITIONS,
} from '../game/constants';
import {
  AmbientMote,
  AnimalEntity,
  BulletEntity,
  CameraView,
  drawAnimal,
  drawArenaBackground,
  drawBullet,
  drawOffscreenIndicators,
  drawParticlesAndTexts,
  drawPickup,
  drawPoacher,
  drawPolicePatrol,
  drawRanger,
  drawTrap,
  drawWaveBanner,
  FloatingText,
  Obstacle,
  Particle,
  PickupEntity,
  PoacherEntity,
  PolicePatrol,
  RangerPlayer,
  ShockwaveRing,
  TrapEntity,
} from '../game/renderer';
import { loadAllSprites } from '../game/spriteLoader';
import {
  AggressorActionMode,
  AnimalSpecies,
  BiomeId,
  DifficultyId,
  GameState,
  HudSnapshot,
  PoacherArchetype,
  SelectedBiomeSetting,
  WaveStats,
} from '../game/types';
import bosqueBackdropImg from '../assets/images/arena_sanctuary_map_1796601099187.jpg';
import sabanaBackdropImg from '../assets/images/biome_sabana_dorada_1796586191896.jpg';
import valleBackdropImg from '../assets/images/biome_valle_crepuscular_1796654367003.jpg';

const BIOME_BACKDROP_URLS: Record<BiomeId, string> = {
  bosque: bosqueBackdropImg,
  sabana: sabanaBackdropImg,
  valle: valleBackdropImg,
};

interface GameCanvasProps {
  gameState: GameState;
  difficulty: DifficultyId;
  aggressorMode: AggressorActionMode;
  onSelectAggressorMode: (mode: AggressorActionMode) => void;
  selectedBiome: SelectedBiomeSetting;
  onSelectBiome: (biome: SelectedBiomeSetting) => void;
  wave: number;
  resetToken: number;
  followCursorMode: boolean;
  onHudUpdate: (hud: HudSnapshot) => void;
  onWaveComplete: (stats: WaveStats, rescuedBySpecies: Record<AnimalSpecies, number>) => void;
  onGameOver: (stats: WaveStats, rescuedBySpecies: Record<AnimalSpecies, number>) => void;
  onTogglePause: () => void;
  onToggleFollowCursor: () => void;
}

const MAX_FOLLOW_CAPACITY = 3;

function normalizeAngle(a: number): number {
  let res = a;
  while (res > Math.PI) res -= Math.PI * 2;
  while (res < -Math.PI) res += Math.PI * 2;
  return res;
}

function buildObstacles(biome: BiomeId): Obstacle[] {
  if (biome === 'bosque') {
    return [
      { x: 320, y: 245, radius: 30, kind: 'tree' },
      { x: 960, y: 245, radius: 30, kind: 'tree' },
      { x: 255, y: 540, radius: 26, kind: 'rock' },
      { x: 1025, y: 540, radius: 26, kind: 'rock' },
      { x: 640, y: 310, radius: 28, kind: 'tree' },
    ];
  }
  if (biome === 'sabana') {
    return [
      { x: 380, y: 260, radius: 28, kind: 'rock' },
      { x: 900, y: 260, radius: 28, kind: 'rock' },
      { x: 250, y: 520, radius: 30, kind: 'tree' },
      { x: 1030, y: 520, radius: 30, kind: 'tree' },
    ];
  }
  return [
    { x: 310, y: 235, radius: 28, kind: 'rock' },
    { x: 970, y: 235, radius: 28, kind: 'rock' },
    { x: 640, y: 265, radius: 26, kind: 'rock' },
    { x: 260, y: 545, radius: 30, kind: 'tree' },
    { x: 1020, y: 545, radius: 30, kind: 'tree' },
  ];
}

function createAmbientMotes(): AmbientMote[] {
  const motes: AmbientMote[] = [];
  for (let i = 0; i < 28; i++) {
    motes.push({
      x: Math.random() * ARENA_WIDTH,
      y: Math.random() * ARENA_HEIGHT,
      vx: (Math.random() - 0.5) * 18,
      vy: -6 - Math.random() * 12,
      size: 1.6 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
    });
  }
  return motes;
}

function createEmptySpeciesCounts(): Record<AnimalSpecies, number> {
  return {
    cervatillo: 0,
    zorro: 0,
    tucan: 0,
    tortuga: 0,
    jaguar: 0,
    oso_anteojos: 0,
    colibri: 0,
    puma: 0,
    flamenco: 0,
    carpincho: 0,
    lechuza: 0,
  };
}

function getWaveConfig(waveNum: number) {
  if (waveNum <= WAVE_DEFINITIONS.length) {
    return WAVE_DEFINITIONS[waveNum - 1];
  }
  const extra = waveNum - WAVE_DEFINITIONS.length;
  const biomes: BiomeId[] = ['bosque', 'sabana', 'valle'];
  const biome = biomes[(waveNum - 1) % biomes.length];
  return {
    wave: waveNum,
    biome,
    targetRescues: 14 + extra * 3,
    maxPoachers: Math.min(7, 5 + Math.floor(extra / 2)),
    maxTraps: Math.min(5, 4 + Math.floor(extra / 2)),
    poacherSpawnInterval: Math.max(1.5, 2.4 - extra * 0.15),
    animalSpawnInterval: Math.max(1.7, 2.2 - extra * 0.1),
    speciesPool: BIOMES[biome].speciesPool,
  };
}

function pickPoacherArchetype(waveNum: number): PoacherArchetype {
  if (waveNum <= 1) return 'sniper';
  const roll = Math.random();
  if (waveNum === 2) {
    return roll < 0.38 ? 'spread' : 'sniper';
  }
  if (roll < 0.34) return 'spread';
  if (roll < 0.64) return 'stalker';
  return 'sniper';
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  difficulty,
  aggressorMode,
  onSelectAggressorMode,
  selectedBiome,
  onSelectBiome,
  wave,
  resetToken,
  followCursorMode,
  onHudUpdate,
  onWaveComplete,
  onGameOver,
  onTogglePause,
  onToggleFollowCursor,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [touchDashCd, setTouchDashCd] = useState(0);
  const [touchWhistleCd, setTouchWhistleCd] = useState(0);
  const [touchNonLethalCd, setTouchNonLethalCd] = useState(0);

  const waveCfg = getWaveConfig(wave);
  const activeBiome: BiomeId =
    selectedBiome === 'auto' ? waveCfg.biome : selectedBiome;

  const viewportRef = useRef({ width: 960, height: 600, dpr: 1 });
  const cameraRef = useRef<CameraView>({
    x: 0,
    y: 0,
    width: ARENA_WIDTH,
    height: ARENA_HEIGHT,
    zoom: 1,
  });

  const backdropsRef = useRef<Record<BiomeId, HTMLImageElement | null>>({
    bosque: null,
    sabana: null,
    valle: null,
  });

  useEffect(() => {
    void loadAllSprites();
    (['bosque', 'sabana', 'valle'] as BiomeId[]).forEach((id) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.src = BIOME_BACKDROP_URLS[id];
      backdropsRef.current[id] = img;
    });
  }, []);

  // Responsive ResizeObserver so the canvas fits 100% of phone & desktop containers with zero clipping
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(240, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      viewportRef.current = { width: w, height: h, dpr };
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    window.addEventListener('resize', updateSize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  const simRef = useRef({
    score: 0,
    totalRescued: 0,
    lives: DIFFICULTIES[difficulty].maxLives,
    rescuedInWave: 0,
    blockedBullets: 0,
    perfectBlocks: 0,
    poachersDisarmed: 0,
    detainedCount: 0,
    policeHandedOver: 0,
    policeTimer: 0,
    policePatrol: {
      active: false,
      phase: 'arriving',
      mode: 'post',
      fromRight: false,
      x: -95,
      y: DETENTION_ZONE.y + 44,
      targetX: DETENTION_ZONE.x - 16,
      targetY: DETENTION_ZONE.y + 44,
      timer: 0,
    } as PolicePatrol,
    trapsDisarmed: 0,
    lostAnimals: 0,
    combo: 0,
    comboTimer: 0,
    rescuedBySpecies: createEmptySpeciesCounts(),
    nextEntityId: 1,
    time: 0,
    waveBannerTimer: 2.6,
    hitStopTimer: 0,
    screenShake: 0,
    lifeLossCooldown: 0,
    animalSpawnTimer: 2.4,
    poacherSpawnTimer: 3.0,
    lastSpawnedSpecies: null as AnimalSpecies | null,
    obstacles: buildObstacles('bosque'),
    ambientMotes: createAmbientMotes(),
    ranger: {
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2 + 40,
      vx: 0,
      vy: 0,
      aimAngle: -Math.PI / 2,
      facingRight: true,
      radius: 25,
      shieldActive: true,
      shieldActivatedAt: 0,
      wideShieldTimer: 0,
      speedBoostTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirY: -1,
      whistleCooldown: 0,
      whistlePulseTimer: 0,
      nonLethalCooldown: 0,
      pepperSprayTimer: 0,
      pepperSprayAngle: 0,
      stridePhase: 0,
      isMoving: false,
      moveTargetX: null,
      moveTargetY: null,
    } as RangerPlayer,
    animals: [] as AnimalEntity[],
    poachers: [] as PoacherEntity[],
    traps: [] as TrapEntity[],
    bullets: [] as BulletEntity[],
    pickups: [] as PickupEntity[],
    particles: [] as Particle[],
    shockwaves: [] as ShockwaveRing[],
    texts: [] as FloatingText[],
    keys: new Set<string>(),
    pointerDragging: false,
    mouseX: ARENA_WIDTH / 2,
    mouseY: ARENA_HEIGHT / 2 - 80,
    mouseMovedRecently: false,
    touchMoveX: 0,
    touchMoveY: 0,
    waveEnded: false,
  });

  useEffect(() => {
    const diff = DIFFICULTIES[difficulty];
    const sim = simRef.current;
    sim.score = 0;
    sim.totalRescued = 0;
    sim.lives = diff.maxLives;
    sim.lifeLossCooldown = 0;
    sim.rescuedBySpecies = createEmptySpeciesCounts();
    sim.combo = 0;
    sim.comboTimer = 0;
  }, [resetToken, difficulty]);

  const isFirstMountRef = useRef(true);
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    const sim = simRef.current;
    sim.obstacles = buildObstacles(activeBiome);
    sim.texts.push({
      x: ARENA_WIDTH / 2,
      y: ARENA_HEIGHT / 2 - 90,
      text: `🌿 Escenario: ${BIOMES[activeBiome].name}`,
      color: '#facc15',
      life: 2.0,
      maxLife: 2.0,
    });
    soundEngine.playPickupAnimal();
  }, [activeBiome]);

  useEffect(() => {
    const sim = simRef.current;
    sim.rescuedInWave = 0;
    sim.blockedBullets = 0;
    sim.perfectBlocks = 0;
    sim.poachersDisarmed = 0;
    sim.detainedCount = 0;
    sim.policeHandedOver = 0;
    sim.policeTimer = 0;
    sim.policePatrol = {
      active: false,
      phase: 'arriving',
      mode: 'post',
      fromRight: false,
      x: -95,
      y: DETENTION_ZONE.y + 44,
      targetX: DETENTION_ZONE.x - 16,
      targetY: DETENTION_ZONE.y + 44,
      timer: 0,
    };
    sim.trapsDisarmed = 0;
    sim.lostAnimals = 0;
    sim.waveEnded = false;
    sim.waveBannerTimer = 2.6;
    sim.hitStopTimer = 0;
    sim.screenShake = 0;
    sim.lifeLossCooldown = 0;
    if (wave > 1) {
      const diffCfgWave = DIFFICULTIES[difficulty];
      sim.lives = Math.min(diffCfgWave.maxLives, sim.lives + 1);
    }
    sim.obstacles = buildObstacles(activeBiome);
    sim.animals = [];
    sim.poachers = [];
    sim.traps = [];
    sim.bullets = [];
    sim.pickups = [];
    sim.particles = [];
    sim.shockwaves = [];
    sim.texts = [];
    sim.animalSpawnTimer = waveCfg.animalSpawnInterval;
    sim.poacherSpawnTimer = waveCfg.poacherSpawnInterval;
    sim.ranger.x = ARENA_WIDTH / 2;
    sim.ranger.y = ARENA_HEIGHT / 2 + 40;
    sim.ranger.vx = 0;
    sim.ranger.vy = 0;
    sim.ranger.moveTargetX = null;
    sim.ranger.moveTargetY = null;
    sim.ranger.shieldActive = true;
    sim.ranger.dashCooldown = 0;
    sim.ranger.whistleCooldown = 0;
    sim.ranger.nonLethalCooldown = 0;
    sim.ranger.pepperSprayTimer = 0;
    sim.ranger.wideShieldTimer = 0;
    sim.ranger.speedBoostTimer = 0;

    // 3 initial animals picked randomly from the active scene's native species
    const initialPositions = [
      { x: 430, y: 270 },
      { x: 840, y: 260 },
      { x: 640, y: 195 },
    ];
    const activeSpeciesPool = BIOMES[activeBiome].speciesPool;
    for (let i = 0; i < initialPositions.length; i++) {
      const candidates = activeSpeciesPool.filter((sp) => sp !== sim.lastSpawnedSpecies);
      const pool = candidates.length > 0 ? candidates : activeSpeciesPool;
      const sp = pool[Math.floor(Math.random() * pool.length)];
      sim.lastSpawnedSpecies = sp;
      sim.animals.push({
        id: sim.nextEntityId++,
        species: sp,
        x: initialPositions[i].x,
        y: initialPositions[i].y,
        vx: 0,
        vy: 0,
        state: 'wandering',
        wanderTimer: 1.5 + i * 0.4,
        wanderAngle: i % 2 === 0 ? 0.3 : Math.PI - 0.3,
        facingRight: i % 2 === 0,
        targetedByPoacherId: null,
        trappedByTrapId: null,
        bobPhase: i * 1.4,
        spawnAlpha: 1,
      });
    }

    // Initial hunting traps away from sanctuary and ranger spawn
    const trapSpots = [
      { x: 245, y: 360 },
      { x: ARENA_WIDTH - 245, y: 360 },
      { x: 455, y: 170 },
      { x: ARENA_WIDTH - 455, y: 170 },
      { x: 340, y: 635 },
    ];
    for (let i = 0; i < Math.min(waveCfg.maxTraps, trapSpots.length); i++) {
      sim.traps.push({
        id: sim.nextEntityId++,
        x: trapSpots[i].x,
        y: trapSpots[i].y,
        trappedAnimalId: null,
        pulsePhase: i * 1.3,
      });
    }

    // 2 initial poachers clearly visible
    const diffCfg = DIFFICULTIES[difficulty];
    const poacherSpots = [
      { x: 185, y: 120 },
      { x: ARENA_WIDTH - 185, y: 120 },
    ];
    for (let i = 0; i < Math.min(2, waveCfg.maxPoachers); i++) {
      const spot = poacherSpots[i];
      sim.poachers.push({
        id: sim.nextEntityId++,
        archetype: i === 1 && wave >= 2 ? 'spread' : 'sniper',
        x: spot.x,
        y: spot.y,
        targetAnimalId: null,
        aimAngle: Math.atan2(ARENA_HEIGHT / 2 - spot.y, ARENA_WIDTH / 2 - spot.x),
        state: 'reloading',
        timer: 2.3 + i * 1.3,
        aimDuration: (2.45 + i * 0.3) * diffCfg.aimDurationMultiplier,
        shotsFired: 0,
        maxShots: 3,
        patrolPhase: i * 2.1,
      });
    }

    // Snap camera immediately on wave start
    const vp = viewportRef.current;
    const minCover = Math.max(vp.width / ARENA_WIDTH, vp.height / ARENA_HEIGHT);
    const zoom = vp.width < 680 ? Math.max(minCover, 0.72) : minCover;
    const visW = vp.width / zoom;
    const visH = vp.height / zoom;
    cameraRef.current = {
      x: Math.max(0, Math.min(ARENA_WIDTH - visW, sim.ranger.x - visW / 2)),
      y: Math.max(0, Math.min(ARENA_HEIGHT - visH, sim.ranger.y - visH / 2)),
      width: visW,
      height: visH,
      zoom,
    };
  }, [wave, resetToken, difficulty]);

  // Keyboard & ability triggers
  useEffect(() => {
    const sim = simRef.current;

    const triggerParryDash = () => {
      if (gameState !== 'PLAYING') return;
      const r = sim.ranger;
      if (r.dashCooldown > 0 || r.dashTimer > 0) return;

      let dx = 0;
      let dy = 0;
      if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) dy -= 1;
      if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) dy += 1;
      if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) dx -= 1;
      if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) dx += 1;
      if (Math.abs(sim.touchMoveX) > 0.15 || Math.abs(sim.touchMoveY) > 0.15) {
        dx = sim.touchMoveX;
        dy = sim.touchMoveY;
      }

      if (dx === 0 && dy === 0) {
        const toMouseX = sim.mouseX - r.x;
        const toMouseY = sim.mouseY - r.y;
        const mLen = Math.hypot(toMouseX, toMouseY);
        if (sim.mouseMovedRecently && mLen > 8) {
          dx = toMouseX / mLen;
          dy = toMouseY / mLen;
        } else {
          dx = Math.cos(r.aimAngle);
          dy = Math.sin(r.aimAngle);
        }
      } else {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
      }

      r.dashDirX = dx;
      r.dashDirY = dy;
      r.dashTimer = 0.22;
      r.dashCooldown = 1.35;
      r.shieldActivatedAt = performance.now();
      r.moveTargetX = null;
      r.moveTargetY = null;

      soundEngine.playDash();
      sim.shockwaves.push({
        x: r.x,
        y: r.y,
        radius: 28,
        maxRadius: 105,
        life: 0.28,
        maxLife: 0.28,
        color: '#fde047',
      });

      for (let i = 0; i < 12; i++) {
        sim.particles.push({
          x: r.x,
          y: r.y,
          vx: -dx * (55 + Math.random() * 95) + (Math.random() - 0.5) * 70,
          vy: -dy * (55 + Math.random() * 95) + (Math.random() - 0.5) * 70,
          life: 0.35,
          maxLife: 0.35,
          size: 4 + Math.random() * 3.5,
          color: '#fde047',
        });
      }
    };

    const triggerWhistle = () => {
      if (gameState !== 'PLAYING') return;
      const r = sim.ranger;
      if (r.whistleCooldown > 0) return;

      r.whistleCooldown = 7.0;
      r.whistlePulseTimer = 0.45;
      soundEngine.playWhistle();
      sim.screenShake = Math.max(sim.screenShake, 5);

      sim.texts.push({
        x: r.x,
        y: r.y - 48,
        text: '¡Silbato de alerta!',
        color: '#fde047',
        life: 1.0,
        maxLife: 1.0,
      });

      for (const p of sim.poachers) {
        if (p.state === 'aiming') {
          p.state = 'stunned';
          p.timer = 2.8;
          p.targetAnimalId = null;
        }
      }
      for (const a of sim.animals) {
        a.targetedByPoacherId = null;
        if (a.state === 'wandering' || a.state === 'panicking') {
          const dist = Math.hypot(a.x - r.x, a.y - r.y);
          if (dist < 380) {
            a.wanderAngle = Math.atan2(SANCTUARY_ZONE.y - a.y, SANCTUARY_ZONE.x - a.x);
            a.wanderTimer = 2.4;
          }
        }
      }
    };

    const triggerNonLethalTool = () => {
      if (gameState !== 'PLAYING') return;
      const r = sim.ranger;
      const diffCfg = DIFFICULTIES[difficulty];

      // If already standing right beside a disabled poacher with free escort capacity, hook to drag
      const escortedCount = sim.poachers.filter((p) => p.state === 'escorted').length;
      const nearbyStunned = sim.poachers.find(
        (p) => p.state === 'stunned' && Math.hypot(p.x - r.x, p.y - r.y) <= 82
      );
      if (nearbyStunned && escortedCount < 3 && r.nonLethalCooldown > 0) {
        nearbyStunned.state = 'escorted';
        nearbyStunned.timer = 0;
        sim.detainedCount += 1;
        soundEngine.playApprehend(false);
        sim.texts.push({
          x: nearbyStunned.x,
          y: nearbyStunned.y - 40,
          text: '¡Arrastrando al Puesto Policial!',
          color: '#7dd3fc',
          life: 1.2,
          maxLife: 1.2,
        });
        return;
      }

      if (r.nonLethalCooldown > 0) return;

      let toolAngle = sim.mouseMovedRecently
        ? Math.atan2(sim.mouseY - r.y, sim.mouseX - r.x)
        : r.aimAngle;

      if (!sim.mouseMovedRecently) {
        let nearestDist = aggressorMode === 'gas_pimienta' ? 245 : 650;
        for (const p of sim.poachers) {
          if (p.state === 'escorted' || p.state === 'detained' || p.state === 'stunned') continue;
          const d = Math.hypot(p.x - r.x, p.y - r.y);
          if (d < nearestDist) {
            nearestDist = d;
            toolAngle = Math.atan2(p.y - r.y, p.x - r.x);
          }
        }
      }

      if (aggressorMode === 'gas_pimienta') {
        r.nonLethalCooldown = 1.05;
        r.pepperSprayTimer = 0.35;
        r.pepperSprayAngle = toolAngle;
        soundEngine.playPepperSpray();

        // Orange-amber mist particles along the spray cone
        for (let i = 0; i < 22; i++) {
          const spread = (Math.random() - 0.5) * 1.05;
          const ang = toolAngle + spread;
          const speed = 150 + Math.random() * 260;
          sim.particles.push({
            x: r.x + Math.cos(ang) * 24,
            y: r.y - 8 + Math.sin(ang) * 24,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            life: 0.38,
            maxLife: 0.38,
            size: 4.5 + Math.random() * 4,
            color: i % 2 === 0 ? '#fb923c' : '#fde047',
          });
        }

        let affected = 0;
        for (const p of sim.poachers) {
          if (p.state === 'escorted' || p.state === 'detained') continue;
          const dx = p.x - r.x;
          const dy = p.y - r.y;
          const dist = Math.hypot(dx, dy);
          const angDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - toolAngle));
          if (dist <= 90 || (dist <= 245 && angDiff <= 0.65)) {
            if (p.targetAnimalId !== null) {
              const target = sim.animals.find((a) => a.id === p.targetAnimalId);
              if (target) target.targetedByPoacherId = null;
              p.targetAnimalId = null;
            }
            const wasActive = p.state !== 'stunned';
            p.state = 'stunned';
            p.stunReason = 'gas';
            p.stunAge = 0;
            p.timer = 9.0;
            affected += 1;
            if (wasActive) {
              sim.poachersDisarmed += 1;
              const pts = Math.round(200 * diffCfg.scoreMultiplier);
              sim.score += pts;
              sim.texts.push({
                x: p.x,
                y: p.y - 42,
                text: `¡Gas pimienta! +${pts} · Arrástralo o espera policía`,
                color: '#fdba74',
                life: 1.4,
                maxLife: 1.4,
              });
            }
          }
        }

        if (affected > 0) {
          sim.hitStopTimer = 0.025;
          sim.screenShake = Math.max(sim.screenShake, 5);
          soundEngine.playPoacherStunned();
        } else {
          sim.texts.push({
            x: r.x,
            y: r.y - 44,
            text: 'Gas pimienta (apunta hacia un cazador)',
            color: '#fdba74',
            life: 0.85,
            maxLife: 0.85,
          });
        }
        return;
      }

      // Bala de goma o Red capturadora (no letal, a distancia)
      if (sim.mouseMovedRecently) {
        let bestCursorDist = 72;
        for (const p of sim.poachers) {
          if (p.state === 'escorted' || p.state === 'detained') continue;
          const dc = Math.hypot(p.x - sim.mouseX, p.y - sim.mouseY);
          if (dc < bestCursorDist) {
            bestCursorDist = dc;
            toolAngle = Math.atan2(p.y - r.y, p.x - r.x);
          }
        }
      }

      if (aggressorMode === 'red_captura') {
        r.nonLethalCooldown = 0.95;
        soundEngine.playNetThrow();
        const netSpeed = 620;
        sim.bullets.push({
          id: sim.nextEntityId++,
          x: r.x + Math.cos(toolAngle) * 34,
          y: r.y - 8 + Math.sin(toolAngle) * 34,
          vx: Math.cos(toolAngle) * netSpeed,
          vy: Math.sin(toolAngle) * netSpeed,
          reflected: true,
          nonLethalKind: 'net',
          radius: 20,
          trail: [],
        });
        for (let i = 0; i < 10; i++) {
          const ang = toolAngle + (Math.random() - 0.5) * 0.6;
          const speed = 80 + Math.random() * 140;
          sim.particles.push({
            x: r.x + Math.cos(toolAngle) * 34,
            y: r.y - 8 + Math.sin(toolAngle) * 34,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            life: 0.28,
            maxLife: 0.28,
            size: 3.5,
            color: '#6ee7b7',
          });
        }
        return;
      }

      r.nonLethalCooldown = 0.85;
      soundEngine.playRubberBullet();
      const rubberSpeed = 700;
      sim.bullets.push({
        id: sim.nextEntityId++,
        x: r.x + Math.cos(toolAngle) * 34,
        y: r.y - 8 + Math.sin(toolAngle) * 34,
        vx: Math.cos(toolAngle) * rubberSpeed,
        vy: Math.sin(toolAngle) * rubberSpeed,
        reflected: true,
        nonLethalKind: 'rubber',
        radius: 7.5,
        trail: [],
      });
      for (let i = 0; i < 8; i++) {
        const ang = toolAngle + (Math.random() - 0.5) * 0.5;
        const speed = 90 + Math.random() * 140;
        sim.particles.push({
          x: r.x + Math.cos(toolAngle) * 34,
          y: r.y - 8 + Math.sin(toolAngle) * 34,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          life: 0.25,
          maxLife: 0.25,
          size: 3,
          color: '#7dd3fc',
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (gameState === 'PLAYING' || gameState === 'PAUSED') {
          e.preventDefault();
          onTogglePause();
          return;
        }
      }
      if (e.code === 'KeyF' && gameState === 'PLAYING') {
        e.preventDefault();
        onToggleFollowCursor();
        return;
      }
      if (e.code === 'KeyB' && (gameState === 'PLAYING' || gameState === 'PAUSED')) {
        e.preventDefault();
        const cycleList: SelectedBiomeSetting[] = ['bosque', 'sabana', 'valle', 'auto'];
        const currentIdx = cycleList.indexOf(selectedBiome);
        const nextIdx = (currentIdx + 1) % cycleList.length;
        onSelectBiome(cycleList[nextIdx]);
        return;
      }

      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
        gameState === 'PLAYING'
      ) {
        e.preventDefault();
      }

      sim.keys.add(e.code);

      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        triggerParryDash();
      }
      if (e.code === 'KeyQ' || e.code === 'KeyE') {
        triggerWhistle();
      }
      if (e.code === 'KeyR') {
        triggerNonLethalTool();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      sim.keys.delete(e.code);
    };

    const onBlur = () => {
      sim.keys.clear();
      sim.pointerDragging = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    (
      sim as unknown as {
        triggerDash: () => void;
        triggerWhistle: () => void;
        triggerApprehend: () => void;
      }
    ).triggerDash = triggerParryDash;
    (
      sim as unknown as {
        triggerDash: () => void;
        triggerWhistle: () => void;
        triggerApprehend: () => void;
      }
    ).triggerWhistle = triggerWhistle;
    (
      sim as unknown as {
        triggerDash: () => void;
        triggerWhistle: () => void;
        triggerApprehend: () => void;
      }
    ).triggerApprehend = triggerNonLethalTool;

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    gameState,
    difficulty,
    aggressorMode,
    selectedBiome,
    onSelectBiome,
    onTogglePause,
    onToggleFollowCursor,
  ]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId = 0;
    let lastTimestamp = performance.now();
    let hudSyncAccum = 0;

    const waveCfg = getWaveConfig(wave);
    const diffCfg = DIFFICULTIES[difficulty];

    const spawnParticles = (x: number, y: number, color: string, count: number) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 155;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
          size: 2.8 + Math.random() * 3.4,
          color,
        });
      }
    };

    const spawnAnimal = () => {
      const sim = simRef.current;
      if (sim.animals.length >= 7) return;
      const activeSpeciesPool = BIOMES[activeBiome].speciesPool;
      const candidates = activeSpeciesPool.filter((sp) => sp !== sim.lastSpawnedSpecies);
      const pool = candidates.length > 0 ? candidates : activeSpeciesPool;
      const species = pool[Math.floor(Math.random() * pool.length)];
      sim.lastSpawnedSpecies = species;
      let x = 150 + Math.random() * (ARENA_WIDTH - 300);
      let y = 135 + Math.random() * (ARENA_HEIGHT - 360);
      for (const obs of sim.obstacles) {
        if (Math.hypot(x - obs.x, y - obs.y) < obs.radius + 36) {
          x += 75;
        }
      }
      const wanderAngle = Math.random() * Math.PI * 2;
      sim.animals.push({
        id: sim.nextEntityId++,
        species,
        x: Math.max(115, Math.min(ARENA_WIDTH - 115, x)),
        y: Math.max(115, Math.min(ARENA_HEIGHT - 220, y)),
        vx: 0,
        vy: 0,
        state: 'wandering',
        wanderTimer: 1.2 + Math.random() * 1.5,
        wanderAngle,
        facingRight: Math.cos(wanderAngle) >= 0,
        targetedByPoacherId: null,
        trappedByTrapId: null,
        bobPhase: Math.random() * Math.PI * 2,
        spawnAlpha: 0,
      });
    };

    const spawnPoacher = () => {
      const sim = simRef.current;
      const activePoacherCount = sim.poachers.filter(
        (p) => p.state !== 'escorted' && p.state !== 'detained'
      ).length;
      if (activePoacherCount >= waveCfg.maxPoachers) return;

      const edge = Math.random();
      let x = 90;
      let y = 90;
      if (edge < 0.48) {
        x = 140 + Math.random() * (ARENA_WIDTH - 280);
        y = 92;
      } else if (edge < 0.74) {
        x = 92;
        y = 130 + Math.random() * (ARENA_HEIGHT - 300);
      } else {
        x = ARENA_WIDTH - 92;
        y = 130 + Math.random() * (ARENA_HEIGHT - 300);
      }

      const archetype = pickPoacherArchetype(wave);
      const aimDur =
        (archetype === 'spread' ? 2.65 : archetype === 'stalker' ? 2.35 : 2.45 + Math.random() * 0.45) *
        diffCfg.aimDurationMultiplier;

      sim.poachers.push({
        id: sim.nextEntityId++,
        archetype,
        x,
        y,
        targetAnimalId: null,
        aimAngle: Math.atan2(ARENA_HEIGHT / 2 - y, ARENA_WIDTH / 2 - x),
        state: 'reloading',
        timer: 1.35,
        aimDuration: aimDur,
        shotsFired: 0,
        maxShots: archetype === 'spread' ? 2 : 3,
        patrolPhase: Math.random() * Math.PI * 2,
      });
    };

    const resolveCircleObstacle = (entity: { x: number; y: number }, radius: number) => {
      const sim = simRef.current;
      for (const obs of sim.obstacles) {
        const dx = entity.x - obs.x;
        const dy = entity.y - obs.y;
        const dist = Math.hypot(dx, dy);
        const minDist = radius + obs.radius;
        if (dist < minDist && dist > 0.001) {
          entity.x = obs.x + (dx / dist) * minDist;
          entity.y = obs.y + (dy / dist) * minDist;
        }
      }
    };

    const updateSimulation = (dt: number, nowMs: number) => {
      const sim = simRef.current;
      if (sim.waveEnded) return;

      if (sim.hitStopTimer > 0) {
        sim.hitStopTimer -= dt;
        return;
      }

      sim.time += dt;
      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);
      if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 24);
      if (sim.lifeLossCooldown > 0) sim.lifeLossCooldown = Math.max(0, sim.lifeLossCooldown - dt);

      if (sim.comboTimer > 0) {
        sim.comboTimer -= dt;
        if (sim.comboTimer <= 0) sim.combo = 0;
      }

      // Ambient fireflies
      for (const m of sim.ambientMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 0) m.y = ARENA_HEIGHT;
        if (m.x < 0) m.x = ARENA_WIDTH;
        if (m.x > ARENA_WIDTH) m.x = 0;
      }

      const r = sim.ranger;
      r.shieldActive = true;
      if (r.dashCooldown > 0) r.dashCooldown = Math.max(0, r.dashCooldown - dt);
      if (r.whistleCooldown > 0) r.whistleCooldown = Math.max(0, r.whistleCooldown - dt);
      if (r.whistlePulseTimer > 0) r.whistlePulseTimer = Math.max(0, r.whistlePulseTimer - dt);
      if (r.nonLethalCooldown > 0) r.nonLethalCooldown = Math.max(0, r.nonLethalCooldown - dt);
      if (r.pepperSprayTimer > 0) r.pepperSprayTimer = Math.max(0, r.pepperSprayTimer - dt);
      if (r.wideShieldTimer > 0) r.wideShieldTimer = Math.max(0, r.wideShieldTimer - dt);
      if (r.speedBoostTimer > 0) r.speedBoostTimer = Math.max(0, r.speedBoostTimer - dt);

      r.isMoving = false;
      if (r.dashTimer > 0) {
        r.dashTimer = Math.max(0, r.dashTimer - dt);
        const dashSpeed = 760;
        r.x += r.dashDirX * dashSpeed * dt;
        r.y += r.dashDirY * dashSpeed * dt;
        r.stridePhase += dt * 24;
        r.isMoving = true;
      } else {
        let mx = 0;
        let my = 0;
        let usingKeyboard = false;

        if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) {
          my -= 1;
          usingKeyboard = true;
        }
        if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) {
          my += 1;
          usingKeyboard = true;
        }
        if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) {
          mx -= 1;
          usingKeyboard = true;
        }
        if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) {
          mx += 1;
          usingKeyboard = true;
        }

        if (usingKeyboard) {
          r.moveTargetX = null;
          r.moveTargetY = null;
        } else if (Math.abs(sim.touchMoveX) > 0.1 || Math.abs(sim.touchMoveY) > 0.1) {
          mx = sim.touchMoveX;
          my = sim.touchMoveY;
          r.moveTargetX = null;
          r.moveTargetY = null;
        } else if (followCursorMode && sim.mouseMovedRecently) {
          const dx = sim.mouseX - r.x;
          const dy = sim.mouseY - r.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 14) {
            mx = dx / dist;
            my = dy / dist;
          }
        } else if (r.moveTargetX !== null && r.moveTargetY !== null) {
          const dx = r.moveTargetX - r.x;
          const dy = r.moveTargetY - r.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 12) {
            mx = dx / dist;
            my = dy / dist;
          } else {
            r.moveTargetX = null;
            r.moveTargetY = null;
          }
        }

        if (mx !== 0 || my !== 0) {
          const len = Math.hypot(mx, my);
          mx /= len;
          my /= len;
          const fervorBonus = sim.combo >= 3 ? 1.12 : 1.0;
          const foxBonus = r.speedBoostTimer > 0 ? 1.24 : 1.0;
          const speed = 345 * fervorBonus * foxBonus;
          r.x += mx * speed * dt;
          r.y += my * speed * dt;
          r.stridePhase += dt * 16;
          r.isMoving = true;
          if (!sim.mouseMovedRecently) {
            r.aimAngle = Math.atan2(my, mx);
          }
          if (Math.abs(mx) > 0.12) {
            r.facingRight = mx > 0;
          }
        }
      }

      // Smart shield orientation
      if (sim.mouseMovedRecently) {
        r.aimAngle = Math.atan2(sim.mouseY - r.y, sim.mouseX - r.x);
        if (Math.abs(Math.cos(r.aimAngle)) > 0.15) {
          r.facingRight = Math.cos(r.aimAngle) >= 0;
        }
      } else {
        let closestBullet: BulletEntity | null = null;
        let closestDist = 300;
        for (const b of sim.bullets) {
          if (b.reflected) continue;
          const d = Math.hypot(b.x - r.x, b.y - r.y);
          if (d < closestDist) {
            closestDist = d;
            closestBullet = b;
          }
        }
        if (closestBullet) {
          r.aimAngle = Math.atan2(closestBullet.y - r.y, closestBullet.x - r.x);
        }
      }

      r.x = Math.max(64, Math.min(ARENA_WIDTH - 64, r.x));
      r.y = Math.max(76, Math.min(ARENA_HEIGHT - 64, r.y));
      resolveCircleObstacle(r, r.radius);

      // Spawning
      sim.animalSpawnTimer -= dt;
      if (sim.animalSpawnTimer <= 0) {
        spawnAnimal();
        sim.animalSpawnTimer = waveCfg.animalSpawnInterval;
      }

      sim.poacherSpawnTimer -= dt;
      if (sim.poacherSpawnTimer <= 0) {
        spawnPoacher();
        sim.poacherSpawnTimer = waveCfg.poacherSpawnInterval;
      }

      const followingList = sim.animals.filter((a) => a.state === 'following');

      // Update animals
      const remainingAnimals: AnimalEntity[] = [];
      for (let i = 0; i < sim.animals.length; i++) {
        const a = sim.animals[i];
        const info = SPECIES_DATA[a.species];
        a.spawnAlpha = Math.min(1, a.spawnAlpha + dt * 2.8);
        a.bobPhase += dt * 8.5;

        if (a.state === 'entering_sanctuary') {
          const dx = SANCTUARY_ZONE.x - a.x;
          const dy = SANCTUARY_ZONE.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 22) {
            sim.rescuedInWave += 1;
            sim.totalRescued += 1;
            sim.rescuedBySpecies[a.species] += 1;
            sim.combo += a.species === 'jaguar' ? 2 : 1;
            sim.comboTimer = 6.5;
            const gained = Math.round(
              info.points * diffCfg.scoreMultiplier * (1 + Math.min(sim.combo - 1, 6) * 0.15)
            );
            sim.score += gained;
            soundEngine.playRescueCheer();
            soundEngine.playAnimalSound(a.species);
            spawnParticles(SANCTUARY_ZONE.x, SANCTUARY_ZONE.y, '#34d399', 16);
            sim.shockwaves.push({
              x: SANCTUARY_ZONE.x,
              y: SANCTUARY_ZONE.y,
              radius: 32,
              maxRadius: 72,
              life: 0.35,
              maxLife: 0.35,
              color: '#34d399',
            });

            // Species-specific rescue perks
            let perkLabel = sim.combo > 1 ? `¡A salvo! +${gained} (x${sim.combo})` : `¡A salvo! +${gained}`;
            if (a.species === 'tortuga') {
              r.wideShieldTimer = Math.max(r.wideShieldTimer, 5.0);
              perkLabel = `¡Tortuga a salvo! +${gained} · Escudo+`;
            } else if (a.species === 'oso_anteojos') {
              r.wideShieldTimer = Math.max(r.wideShieldTimer, 6.0);
              perkLabel = `¡Oso de Anteojos a salvo! +${gained} · Escudo+`;
            } else if (a.species === 'tucan') {
              r.whistleCooldown = 0;
              perkLabel = `¡Tucán a salvo! +${gained} · Silbato listo`;
            } else if (a.species === 'flamenco') {
              r.whistleCooldown = 0;
              perkLabel = `¡Flamenco a salvo! +${gained} · Silbato listo`;
            } else if (a.species === 'zorro') {
              r.speedBoostTimer = Math.max(r.speedBoostTimer, 5.0);
              perkLabel = `¡Zorro a salvo! +${gained} · Agilidad`;
            } else if (a.species === 'puma') {
              r.speedBoostTimer = Math.max(r.speedBoostTimer, 6.0);
              perkLabel = `¡Puma a salvo! +${gained} · Agilidad+`;
            } else if (a.species === 'cervatillo') {
              r.dashCooldown = 0;
              r.whistleCooldown = Math.max(0, r.whistleCooldown - 2.5);
              perkLabel = `¡Cervatillo a salvo! +${gained}`;
            } else if (a.species === 'colibri') {
              r.dashCooldown = 0;
              perkLabel = `¡Colibrí a salvo! +${gained} · Impulso listo`;
            } else if (a.species === 'jaguar') {
              perkLabel = `¡Jaguar a salvo! +${gained} (x${sim.combo})`;
            } else if (a.species === 'carpincho') {
              if (sim.lives < diffCfg.maxLives) {
                sim.lives += 1;
                perkLabel = `¡Carpincho a salvo! +${gained} · +1 Vida`;
              } else {
                sim.score += 120;
                perkLabel = `¡Carpincho a salvo! +${gained + 120}`;
              }
            } else if (a.species === 'lechuza') {
              for (const p of sim.poachers) {
                if (p.state === 'aiming' || p.state === 'reloading') {
                  p.state = 'stunned';
                  p.timer = Math.max(p.timer, 2.2);
                  p.targetAnimalId = null;
                }
              }
              perkLabel = `¡Lechuza a salvo! +${gained} · ¡Vigías aturdidos!`;
            }

            sim.texts.push({
              x: SANCTUARY_ZONE.x,
              y: SANCTUARY_ZONE.y - 48,
              text: perkLabel,
              color: '#6ee7b7',
              life: 1.35,
              maxLife: 1.35,
            });

            if (sim.combo % 3 === 0 && sim.pickups.length < 2) {
              sim.pickups.push({
                id: sim.nextEntityId++,
                kind: sim.lives < diffCfg.maxLives ? 'baya' : 'amuleto',
                x: 240 + Math.random() * (ARENA_WIDTH - 480),
                y: 180 + Math.random() * (ARENA_HEIGHT - 380),
                ttl: 12,
                bobPhase: 0,
              });
            }
            continue;
          } else {
            a.facingRight = dx >= 0;
            a.x += (dx / dist) * 260 * dt;
            a.y += (dy / dist) * 260 * dt;
          }
          remainingAnimals.push(a);
          continue;
        }

        if (a.state === 'following') {
          const followIndex = followingList.findIndex((f) => f.id === a.id);
          const slotAngle = r.aimAngle + Math.PI + (followIndex - 1) * 0.65;
          const targetX = r.x + Math.cos(slotAngle) * (46 + followIndex * 10);
          const targetY = r.y + Math.sin(slotAngle) * (46 + followIndex * 10);
          const dx = targetX - a.x;
          const dy = targetY - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            a.facingRight = dx >= 0;
            const followSpeed = Math.min(410, 210 + dist * 3.6);
            a.x += (dx / dist) * followSpeed * dt;
            a.y += (dy / dist) * followSpeed * dt;
          }

          const distToSanctuary = Math.hypot(a.x - SANCTUARY_ZONE.x, a.y - SANCTUARY_ZONE.y);
          if (distToSanctuary < SANCTUARY_ZONE.radius + 95) {
            a.state = 'entering_sanctuary';
            a.targetedByPoacherId = null;
          }
          remainingAnimals.push(a);
          continue;
        }

        // Wandering (unless immobilized in a hunting trap)
        if (a.trappedByTrapId !== null) {
          if (followingList.length < MAX_FOLLOW_CAPACITY) {
            const distToRanger = Math.hypot(a.x - r.x, a.y - r.y);
            if (distToRanger < r.radius + info.radius + 32) {
              const trap = sim.traps.find((t) => t.id === a.trappedByTrapId);
              if (trap) trap.trappedAnimalId = null;
              a.trappedByTrapId = null;
              a.state = 'following';
              followingList.push(a);
              soundEngine.playPickupAnimal();
              spawnParticles(a.x, a.y, '#fef3c7', 8);
            }
          }
          remainingAnimals.push(a);
          continue;
        }

        a.wanderTimer -= dt;
        if (a.wanderTimer <= 0) {
          a.wanderAngle += (Math.random() - 0.5) * 2.2;
          a.wanderTimer = 1.4 + Math.random() * 1.8;
        }

        const speedMult = a.targetedByPoacherId !== null ? 0.55 : 1.0;
        const stepX = Math.cos(a.wanderAngle) * info.speed * speedMult * dt;
        const stepY = Math.sin(a.wanderAngle) * info.speed * speedMult * dt;
        a.x += stepX;
        a.y += stepY;
        if (Math.abs(stepX) > 0.05) {
          a.facingRight = stepX >= 0;
        }

        if (a.x < 105 || a.x > ARENA_WIDTH - 105) {
          a.wanderAngle = Math.PI - a.wanderAngle;
          a.x = Math.max(105, Math.min(ARENA_WIDTH - 105, a.x));
        }
        if (a.y < 105 || a.y > ARENA_HEIGHT - 195) {
          a.wanderAngle = -a.wanderAngle;
          a.y = Math.max(105, Math.min(ARENA_HEIGHT - 195, a.y));
        }
        resolveCircleObstacle(a, info.radius);

        // Check if wandering animal steps onto an empty trap
        for (const trap of sim.traps) {
          if (trap.trappedAnimalId === null && Math.hypot(a.x - trap.x, a.y - trap.y) < 22) {
            trap.trappedAnimalId = a.id;
            a.trappedByTrapId = trap.id;
            a.x = trap.x;
            a.y = trap.y - 4;
            sim.texts.push({
              x: trap.x,
              y: trap.y - 36,
              text: `¡${info.name} atrapado!`,
              color: '#fdba74',
              life: 1.2,
              maxLife: 1.2,
            });
            break;
          }
        }

        if (a.trappedByTrapId === null && followingList.length < MAX_FOLLOW_CAPACITY) {
          const distToRanger = Math.hypot(a.x - r.x, a.y - r.y);
          if (distToRanger < r.radius + info.radius + 30) {
            a.state = 'following';
            followingList.push(a);
            soundEngine.playPickupAnimal();
            spawnParticles(a.x, a.y, '#fef3c7', 8);
          }
        }

        remainingAnimals.push(a);
      }
      sim.animals = remainingAnimals;

      // Update hunting traps: disarm when ranger walks or dashes over them
      const remainingTraps: TrapEntity[] = [];
      for (const trap of sim.traps) {
        const distToRanger = Math.hypot(trap.x - r.x, trap.y - r.y);
        if (distToRanger < r.radius + 26) {
          sim.trapsDisarmed += 1;
          const pts = Math.round(120 * diffCfg.scoreMultiplier);
          sim.score += pts;
          soundEngine.playTrapDisarm();
          spawnParticles(trap.x, trap.y, '#fde047', 12);
          if (trap.trappedAnimalId !== null) {
            const freed = sim.animals.find((a) => a.id === trap.trappedAnimalId);
            if (freed) {
              freed.trappedByTrapId = null;
              if (followingList.length < MAX_FOLLOW_CAPACITY) {
                freed.state = 'following';
                followingList.push(freed);
                soundEngine.playPickupAnimal();
              }
            }
          }
          sim.texts.push({
            x: trap.x,
            y: trap.y - 34,
            text: `¡Trampa desarmada! +${pts}`,
            color: '#fde68a',
            life: 1.1,
            maxLife: 1.1,
          });
          continue;
        }
        remainingTraps.push(trap);
      }
      sim.traps = remainingTraps;

      // Update poachers
      let escortedCountNow = sim.poachers.filter((x) => x.state === 'escorted').length;
      let detainedCountNow = sim.poachers.filter((x) => x.state === 'detained').length;
      const remainingPoachers: PoacherEntity[] = [];
      for (const p of sim.poachers) {
        if (p.state === 'escorted') {
          const escortedList = sim.poachers.filter((x) => x.state === 'escorted');
          const escIdx = Math.max(0, escortedList.findIndex((x) => x.id === p.id));
          const slotAngle = r.aimAngle + Math.PI + (escIdx - 1) * 0.72;
          const distBehind = 74 + escIdx * 16;
          const targetX = Math.max(64, Math.min(ARENA_WIDTH - 64, r.x + Math.cos(slotAngle) * distBehind));
          const targetY = Math.max(76, Math.min(ARENA_HEIGHT - 64, r.y + Math.sin(slotAngle) * distBehind));
          const dx = targetX - p.x;
          const dy = targetY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const followSpeed = Math.min(430, 230 + dist * 3.8);
            p.x += (dx / dist) * followSpeed * dt;
            p.y += (dy / dist) * followSpeed * dt;
          }
          p.aimAngle = Math.atan2(r.y - p.y, r.x - p.x);

          const distToReten = Math.hypot(p.x - DETENTION_ZONE.x, p.y - DETENTION_ZONE.y);
          const rangerInReten = Math.hypot(r.x - DETENTION_ZONE.x, r.y - DETENTION_ZONE.y) < DETENTION_ZONE.radius + 56;
          if (distToReten < DETENTION_ZONE.radius + 36 || rangerInReten) {
            p.state = 'detained';
            p.timer = 0;
            const slotIdx = detainedCountNow;
            detainedCountNow += 1;
            escortedCountNow = Math.max(0, escortedCountNow - 1);
            p.x = DETENTION_ZONE.x + ((slotIdx % 3) - 1) * 24;
            p.y = DETENTION_ZONE.y + (slotIdx >= 3 ? 8 : -8);

            const depositPts = Math.round(150 * diffCfg.scoreMultiplier);
            sim.score += depositPts;
            soundEngine.playPickupAnimal();
            spawnParticles(DETENTION_ZONE.x, DETENTION_ZONE.y, '#38bdf8', 12);

            if (!sim.policePatrol.active) {
              if (sim.policeTimer <= 0) sim.policeTimer = 6.5;
              if (detainedCountNow >= 3) {
                sim.policeTimer = Math.min(sim.policeTimer, 1.5);
              }
            }

            sim.texts.push({
              x: DETENTION_ZONE.x,
              y: DETENTION_ZONE.y - 46,
              text: `¡Al Puesto Policial! +${depositPts} · Policía en camino`,
              color: '#7dd3fc',
              life: 1.25,
              maxLife: 1.25,
            });
          }
          remainingPoachers.push(p);
          continue;
        }

        if (p.state === 'detained') {
          remainingPoachers.push(p);
          continue;
        }

        const distToRanger = Math.hypot(p.x - r.x, p.y - r.y);
        const caughtByDash = r.dashTimer > 0 && distToRanger < 72;
        const caughtWhileStunned = p.state === 'stunned' && distToRanger < 64;
        if (caughtByDash || caughtWhileStunned) {
          if (escortedCountNow >= 3) {
            p.state = 'stunned';
            p.timer = Math.max(p.timer, 3.0);
            remainingPoachers.push(p);
            continue;
          }

          if (p.targetAnimalId !== null) {
            const t = sim.animals.find((a) => a.id === p.targetAnimalId);
            if (t) t.targetedByPoacherId = null;
            p.targetAnimalId = null;
          }
          if (p.state !== 'stunned') {
            sim.poachersDisarmed += 1;
          }
          const pts = Math.round(250 * diffCfg.scoreMultiplier);
          sim.score += pts;
          sim.hitStopTimer = 0.03;
          sim.screenShake = Math.max(sim.screenShake, 6);
          soundEngine.playApprehend(false);
          soundEngine.playRescueChime(2);
          spawnParticles(p.x, p.y, '#7dd3fc', 16);
          sim.shockwaves.push({
            x: p.x,
            y: p.y,
            radius: 14,
            maxRadius: 62,
            life: 0.28,
            maxLife: 0.28,
            color: '#38bdf8',
          });

          sim.detainedCount += 1;
          escortedCountNow += 1;
          p.state = 'escorted';
          p.timer = 0;
          sim.texts.push({
            x: p.x,
            y: p.y - 38,
            text: `¡Arrastrando al Puesto! (+${pts})`,
            color: '#7dd3fc',
            life: 1.25,
            maxLife: 1.25,
          });
          remainingPoachers.push(p);
          continue;
        }

        if (p.state !== 'stunned') {
          p.patrolPhase += dt * 1.4;
          if (p.archetype === 'stalker' && p.targetAnimalId !== null) {
            const t = sim.animals.find((a) => a.id === p.targetAnimalId);
            if (t) {
              const dist = Math.hypot(t.x - p.x, t.y - p.y);
              if (dist > 240) {
                p.x += ((t.x - p.x) / dist) * 58 * dt;
                p.y += ((t.y - p.y) / dist) * 58 * dt;
              }
            }
          } else if (p.y <= 115) {
            p.x = Math.max(95, Math.min(ARENA_WIDTH - 95, p.x + Math.sin(p.patrolPhase) * 24 * dt));
          } else {
            p.y = Math.max(105, Math.min(ARENA_HEIGHT - 210, p.y + Math.sin(p.patrolPhase) * 24 * dt));
          }
          p.x = Math.max(76, Math.min(ARENA_WIDTH - 76, p.x));
          p.y = Math.max(84, Math.min(ARENA_HEIGHT - 160, p.y));
        }

        if (p.state === 'stunned') {
          p.stunAge = (p.stunAge ?? 0) + dt;
          p.timer -= dt;
          if (p.timer <= 0) {
            if (p.shotsFired >= p.maxShots) continue;
            p.state = 'reloading';
            p.timer = 1.2;
          }
          remainingPoachers.push(p);
          continue;
        }

        if (p.state === 'reloading') {
          p.timer -= dt;
          if (p.timer <= 0) {
            const candidates = sim.animals.filter((a) => a.state !== 'entering_sanctuary');
            if (candidates.length > 0) {
              let best = candidates[0];
              let bestDist = Infinity;
              for (const c of candidates) {
                const d = Math.hypot(c.x - p.x, c.y - p.y);
                if (d < bestDist) {
                  bestDist = d;
                  best = c;
                }
              }
              p.targetAnimalId = best.id;
              best.targetedByPoacherId = p.id;
              p.aimAngle = Math.atan2(best.y - p.y, best.x - p.x);
              p.state = 'aiming';
              p.timer = p.aimDuration;
            } else {
              p.timer = 0.6;
            }
          }
          remainingPoachers.push(p);
          continue;
        }

        if (p.state === 'aiming') {
          const target = sim.animals.find(
            (a) => a.id === p.targetAnimalId && a.state !== 'entering_sanctuary'
          );
          if (!target) {
            p.targetAnimalId = null;
            p.state = 'reloading';
            p.timer = 0.8;
            remainingPoachers.push(p);
            continue;
          }

          const progress = 1 - p.timer / p.aimDuration;
          if (progress < 0.72) {
            const desiredAngle = Math.atan2(target.y - p.y, target.x - p.x);
            const diff = normalizeAngle(desiredAngle - p.aimAngle);
            p.aimAngle += diff * Math.min(1, dt * 4.5);
          }

          p.timer -= dt;
          if (p.timer <= 0) {
            const bulletSpeed =
              (p.archetype === 'spread' ? 255 : 285) * diffCfg.bulletSpeedMultiplier;
            const shotOffsets = p.archetype === 'spread' ? [-0.14, 0, 0.14] : [0];
            for (const off of shotOffsets) {
              const ang = p.aimAngle + off;
              sim.bullets.push({
                id: sim.nextEntityId++,
                x: p.x + Math.cos(ang) * 32,
                y: p.y - 12 + Math.sin(ang) * 32,
                vx: Math.cos(ang) * bulletSpeed,
                vy: Math.sin(ang) * bulletSpeed,
                reflected: false,
                radius: p.archetype === 'spread' ? 5.5 : 6.5,
                trail: [],
              });
            }
            soundEngine.playPoacherShot();
            spawnParticles(
              p.x + Math.cos(p.aimAngle) * 34,
              p.y - 12 + Math.sin(p.aimAngle) * 34,
              '#fca5a5',
              7
            );
            p.shotsFired += 1;
            target.targetedByPoacherId = null;
            p.targetAnimalId = null;

            if (p.shotsFired >= p.maxShots) continue;
            p.state = 'reloading';
            p.timer = p.archetype === 'spread' ? 2.3 : 2.0;
          }
          remainingPoachers.push(p);
        }
      }
      sim.poachers = remainingPoachers;

      // Update Puesto Policial countdown and police patrol vehicle pickup (post OR direct field pickup)
      const detainedInPen = sim.poachers.filter((p) => p.state === 'detained');
      const waitingStunned = sim.poachers.filter(
        (p) => p.state === 'stunned' && (p.stunAge ?? 0) >= (p.stunReason === 'red' ? 1.5 : 2.5)
      );

      if ((detainedInPen.length > 0 || waitingStunned.length > 0) && !sim.policePatrol.active) {
        if (sim.policeTimer <= 0) {
          sim.policeTimer = detainedInPen.length >= 3 ? 1.5 : detainedInPen.length > 0 ? 5.5 : 1.5;
        }
        sim.policeTimer -= dt;
        if (sim.policeTimer <= 0) {
          sim.policeTimer = 0;
          if (detainedInPen.length > 0) {
            sim.policePatrol = {
              active: true,
              phase: 'arriving',
              mode: 'post',
              fromRight: false,
              x: -95,
              y: DETENTION_ZONE.y + 44,
              targetX: DETENTION_ZONE.x - 16,
              targetY: DETENTION_ZONE.y + 44,
              timer: 0,
              arrestX: DETENTION_ZONE.x,
              arrestY: DETENTION_ZONE.y,
            };
          } else if (waitingStunned.length > 0) {
            const target = waitingStunned[0];
            target.timer = Math.max(target.timer, 6.0);
            const fromRight = target.x > ARENA_WIDTH / 2;
            sim.policePatrol = {
              active: true,
              phase: 'arriving',
              mode: 'field',
              fromRight,
              x: fromRight ? ARENA_WIDTH + 95 : -95,
              y: target.y + 18,
              targetX: fromRight
                ? Math.min(ARENA_WIDTH - 95, target.x + 56)
                : Math.max(95, target.x - 56),
              targetY: target.y + 18,
              timer: 0,
              arrestX: target.x,
              arrestY: target.y,
            };
          }
        }
      } else if (detainedInPen.length === 0 && waitingStunned.length === 0 && !sim.policePatrol.active) {
        sim.policeTimer = 0;
      }

      if (sim.policePatrol.active) {
        const pat = sim.policePatrol;
        if (pat.phase === 'arriving') {
          const dx = pat.targetX - pat.x;
          const dy = pat.targetY - pat.y;
          const dist = Math.hypot(dx, dy);
          const step = 315 * dt;
          if (dist <= step) {
            pat.x = pat.targetX;
            pat.y = pat.targetY;
            pat.phase = 'loading';
            pat.timer = 1.45;
          } else {
            pat.x += (dx / dist) * step;
            pat.y += (dy / dist) * step;
          }
        } else if (pat.phase === 'loading') {
          if (pat.mode === 'field') {
            for (const p of sim.poachers) {
              if (
                p.state === 'stunned' &&
                Math.hypot(p.x - (pat.arrestX ?? pat.x), p.y - (pat.arrestY ?? pat.y)) <= 185
              ) {
                p.timer = Math.max(p.timer, 2.0);
                pat.arrestX = p.x;
                pat.arrestY = p.y;
                break;
              }
            }
          }
          pat.timer -= dt;
          if (pat.timer <= 0) {
            let collected = 0;
            if (pat.mode === 'post') {
              const postList = sim.poachers.filter((p) => p.state === 'detained');
              collected = postList.length;
              sim.poachers = sim.poachers.filter((p) => p.state !== 'detained');
            } else {
              const refX = pat.arrestX ?? pat.x;
              const refY = pat.arrestY ?? pat.y;
              const nextPoachers: PoacherEntity[] = [];
              for (const p of sim.poachers) {
                if (
                  p.state === 'stunned' &&
                  Math.hypot(p.x - refX, p.y - refY) <= 185
                ) {
                  collected += 1;
                } else {
                  nextPoachers.push(p);
                }
              }
              sim.poachers = nextPoachers;
            }

            if (collected > 0) {
              sim.policeHandedOver += collected;
              const perUnit = pat.mode === 'post' ? 150 : 180;
              const bonus = Math.round(collected * perUnit * diffCfg.scoreMultiplier);
              sim.score += bonus;
              soundEngine.playPolicePickup();
              const fxX = pat.arrestX ?? pat.x;
              const fxY = pat.arrestY ?? pat.y;
              spawnParticles(fxX, fxY - 10, '#38bdf8', 18);
              sim.shockwaves.push({
                x: fxX,
                y: fxY - 10,
                radius: 22,
                maxRadius: 76,
                life: 0.35,
                maxLife: 0.35,
                color: '#38bdf8',
              });
              sim.texts.push({
                x: fxX,
                y: fxY - 48,
                text:
                  pat.mode === 'post'
                    ? `¡La policía detuvo a ${collected} en el Puesto! +${bonus}`
                    : `¡Detenido por la Policía! +${bonus}`,
                color: '#7dd3fc',
                life: 1.5,
                maxLife: 1.5,
              });
            }
            pat.phase = 'departing';
          }
        } else {
          pat.x += (pat.fromRight ? 1 : -1) * 310 * dt;
          if ((!pat.fromRight && pat.x < -115) || (pat.fromRight && pat.x > ARENA_WIDTH + 115)) {
            pat.active = false;
          }
        }
      }

      // Update bullets
      const remainingBullets: BulletEntity[] = [];
      for (const b of sim.bullets) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 8) b.trail.shift();

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        if (b.x < -30 || b.x > ARENA_WIDTH + 30 || b.y < -30 || b.y > ARENA_HEIGHT + 30) {
          continue;
        }

        let hitObstacle = false;
        for (const obs of sim.obstacles) {
          if (Math.hypot(b.x - obs.x, b.y - obs.y) < obs.radius + b.radius) {
            hitObstacle = true;
            spawnParticles(b.x, b.y, obs.kind === 'rock' ? '#d6d3d1' : '#86efac', 6);
            break;
          }
        }
        if (hitObstacle) continue;

        if (!b.reflected) {
          const distToRanger = Math.hypot(b.x - r.x, b.y - r.y);
          const isDashing = r.dashTimer > 0;
          const arcHalf = isDashing
            ? Math.PI
            : r.wideShieldTimer > 0 || sim.combo >= 3
              ? Math.PI * 0.62
              : Math.PI * 0.48;
          const shieldRadius = isDashing ? 82 : 56;

          if (distToRanger <= shieldRadius + b.radius) {
            const angleToBullet = Math.atan2(b.y - r.y, b.x - r.x);
            const angleDelta = Math.abs(normalizeAngle(angleToBullet - r.aimAngle));
            if (isDashing || angleDelta <= arcHalf || distToRanger < r.radius + b.radius + 6) {
              const isPerfect = isDashing || nowMs - r.shieldActivatedAt < 300;
              b.reflected = true;
              sim.blockedBullets += 1;
              if (isPerfect) {
                sim.perfectBlocks += 1;
                sim.hitStopTimer = 0.028;
              }

              let bounceAngle = r.aimAngle;
              let bestPoacherDist = 900;
              for (const poacher of sim.poachers) {
                if (
                  poacher.state === 'stunned' ||
                  poacher.state === 'escorted' ||
                  poacher.state === 'detained'
                ) {
                  continue;
                }
                const d = Math.hypot(poacher.x - r.x, poacher.y - r.y);
                if (d < bestPoacherDist) {
                  bestPoacherDist = d;
                  bounceAngle = Math.atan2(poacher.y - r.y, poacher.x - r.x);
                }
              }

              const reflectSpeed = 660;
              b.vx = Math.cos(bounceAngle) * reflectSpeed;
              b.vy = Math.sin(bounceAngle) * reflectSpeed;
              b.x = r.x + Math.cos(bounceAngle) * 48;
              b.y = r.y + Math.sin(bounceAngle) * 48;

              const pts = isPerfect ? 80 : 40;
              sim.score += Math.round(pts * diffCfg.scoreMultiplier);
              sim.screenShake = Math.max(sim.screenShake, isPerfect ? 7 : 3.5);
              soundEngine.playShieldBlock(isPerfect);
              spawnParticles(b.x, b.y, isPerfect ? '#fde047' : '#6ee7b7', 14);
              sim.shockwaves.push({
                x: b.x,
                y: b.y,
                radius: 10,
                maxRadius: 38,
                life: 0.22,
                maxLife: 0.22,
                color: isPerfect ? '#fde047' : '#6ee7b7',
              });
              sim.texts.push({
                x: r.x,
                y: r.y - 48,
                text: isPerfect ? `¡Rebote perfecto! +${pts}` : `¡Bloqueado! +${pts}`,
                color: isPerfect ? '#fde047' : '#a7f3d0',
                life: 0.85,
                maxLife: 0.85,
              });
              remainingBullets.push(b);
              continue;
            }
          }

          let hitAnimal = false;
          for (let ai = 0; ai < sim.animals.length; ai++) {
            const animal = sim.animals[ai];
            if (animal.state === 'entering_sanctuary') continue;
            const info = SPECIES_DATA[animal.species];
            if (Math.hypot(b.x - animal.x, b.y - animal.y) < info.radius + b.radius) {
              hitAnimal = true;
              const protectedByEscort =
                animal.state === 'following' &&
                Math.hypot(animal.x - r.x, animal.y - r.y) <= 95;
              if (protectedByEscort) {
                soundEngine.playShieldBlock(false);
                spawnParticles(animal.x, animal.y, '#6ee7b7', 10);
                sim.texts.push({
                  x: animal.x,
                  y: animal.y - 28,
                  text: '¡Escolta protegida!',
                  color: '#6ee7b7',
                  life: 0.9,
                  maxLife: 0.9,
                });
                break;
              }
              if (sim.lifeLossCooldown > 0) {
                animal.wanderAngle = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5);
                animal.wanderTimer = 1.6;
                spawnParticles(animal.x, animal.y, '#fde047', 10);
                sim.texts.push({
                  x: animal.x,
                  y: animal.y - 28,
                  text: `¡${info.name} escapó del tiro!`,
                  color: '#fde047',
                  life: 1.0,
                  maxLife: 1.0,
                });
                break;
              }
              if (animal.trappedByTrapId !== null) {
                const trap = sim.traps.find((t) => t.id === animal.trappedByTrapId);
                if (trap) trap.trappedAnimalId = null;
              }
              sim.animals.splice(ai, 1);
              sim.lives = Math.max(0, sim.lives - 1);
              sim.lifeLossCooldown = 1.8;
              sim.lostAnimals += 1;
              sim.combo = 0;
              sim.screenShake = Math.max(sim.screenShake, 9);
              soundEngine.playAnimalHit();
              spawnParticles(animal.x, animal.y, '#ef4444', 18);
              sim.texts.push({
                x: animal.x,
                y: animal.y - 28,
                text: `¡${info.name} herido!`,
                color: '#fca5a5',
                life: 1.2,
                maxLife: 1.2,
              });
              break;
            }
          }
          if (hitAnimal) continue;
        } else {
          let hitPoacher = false;
          for (let pi = 0; pi < sim.poachers.length; pi++) {
            const poacher = sim.poachers[pi];
            if (poacher.state === 'escorted' || poacher.state === 'detained') continue;
            if (Math.hypot(b.x - poacher.x, b.y - poacher.y) < 32 + b.radius) {
              hitPoacher = true;

              if (poacher.targetAnimalId !== null) {
                const t = sim.animals.find((a) => a.id === poacher.targetAnimalId);
                if (t) t.targetedByPoacherId = null;
                poacher.targetAnimalId = null;
              }

              const wasActive = poacher.state !== 'stunned';
              const isNetHit = b.nonLethalKind === 'net';
              const isRubberHit = b.nonLethalKind === 'rubber';
              poacher.state = 'stunned';
              poacher.stunReason = isNetHit ? 'red' : isRubberHit ? 'goma' : 'reflejo';
              poacher.stunAge = 0;
              poacher.timer = isNetHit ? 11.0 : 9.0;

              if (wasActive) {
                sim.poachersDisarmed += 1;
              }
              const pts = Math.round(
                (isNetHit ? 210 : isRubberHit ? 200 : 180) * diffCfg.scoreMultiplier
              );
              sim.score += pts;
              sim.hitStopTimer = 0.03;
              sim.screenShake = Math.max(sim.screenShake, 6);
              if (isNetHit) {
                soundEngine.playApprehend(false);
              } else {
                soundEngine.playPoacherStunned();
              }
              const fxColor = isNetHit ? '#34d399' : isRubberHit ? '#38bdf8' : '#fbbf24';
              spawnParticles(poacher.x, poacher.y, fxColor, 18);
              sim.shockwaves.push({
                x: poacher.x,
                y: poacher.y,
                radius: 14,
                maxRadius: 56,
                life: 0.26,
                maxLife: 0.26,
                color: fxColor,
              });
              sim.texts.push({
                x: poacher.x,
                y: poacher.y - 38,
                text: isNetHit
                  ? `¡Envuelto en red! +${pts} · Policía en camino`
                  : isRubberHit
                    ? `¡Bala de goma! +${pts} · Arrástralo o espera policía`
                    : `¡Desactivado! +${pts} · Arrástralo o espera policía`,
                color: isNetHit ? '#6ee7b7' : isRubberHit ? '#7dd3fc' : '#fde047',
                life: 1.35,
                maxLife: 1.35,
              });

              const dropChance = sim.lives < diffCfg.maxLives ? 0.75 : 0.5;
              if (sim.pickups.length < 3 && Math.random() < dropChance) {
                sim.pickups.push({
                  id: sim.nextEntityId++,
                  kind: sim.lives < diffCfg.maxLives ? 'baya' : 'amuleto',
                  x: Math.max(160, Math.min(ARENA_WIDTH - 160, poacher.x)),
                  y: Math.max(160, Math.min(ARENA_HEIGHT - 220, poacher.y)),
                  ttl: 18,
                  bobPhase: 0,
                });
              }
              break;
            }
          }
          if (hitPoacher) continue;
        }

        remainingBullets.push(b);
      }
      sim.bullets = remainingBullets;

      // Pickups
      const remainingPickups: PickupEntity[] = [];
      for (const pk of sim.pickups) {
        pk.ttl -= dt;
        pk.bobPhase += dt * 4;
        if (pk.ttl <= 0) continue;

        if (Math.hypot(pk.x - r.x, pk.y - r.y) < r.radius + 26) {
          if (pk.kind === 'baya') {
            sim.lives = Math.min(diffCfg.maxLives, sim.lives + 1);
            sim.texts.push({
              x: pk.x,
              y: pk.y - 24,
              text: '¡+1 Vida de fauna!',
              color: '#fda4af',
              life: 1.0,
              maxLife: 1.0,
            });
          } else {
            r.wideShieldTimer = 7.0;
            sim.texts.push({
              x: pk.x,
              y: pk.y - 24,
              text: '¡Escudo amplio (7s)!',
              color: '#fde047',
              life: 1.0,
              maxLife: 1.0,
            });
          }
          soundEngine.playRescueChime(2);
          spawnParticles(pk.x, pk.y, '#fef08a', 10);
          continue;
        }
        remainingPickups.push(pk);
      }
      sim.pickups = remainingPickups;

      sim.particles = sim.particles.filter((p) => {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        return p.life > 0;
      });

      sim.shockwaves = sim.shockwaves.filter((sw) => {
        sw.life -= dt;
        return sw.life > 0;
      });

      sim.texts = sim.texts.filter((t) => {
        t.y -= 30 * dt;
        t.life -= dt;
        return t.life > 0;
      });

      if (sim.lives <= 0) {
        sim.waveEnded = true;
        onGameOver(
          {
            wave,
            biome: activeBiome,
            rescued: sim.rescuedInWave,
            target: waveCfg.targetRescues,
            blockedBullets: sim.blockedBullets,
            perfectBlocks: sim.perfectBlocks,
            poachersDisarmed: sim.poachersDisarmed,
            detainedCount: sim.detainedCount,
            policeHandedOver: sim.policeHandedOver,
            trapsDisarmed: sim.trapsDisarmed,
            lostAnimals: sim.lostAnimals,
            score: sim.score,
          },
          { ...sim.rescuedBySpecies }
        );
      } else if (sim.rescuedInWave >= waveCfg.targetRescues) {
        sim.waveEnded = true;
        soundEngine.playWaveComplete();
        onWaveComplete(
          {
            wave,
            biome: activeBiome,
            rescued: sim.rescuedInWave,
            target: waveCfg.targetRescues,
            blockedBullets: sim.blockedBullets,
            perfectBlocks: sim.perfectBlocks,
            poachersDisarmed: sim.poachersDisarmed,
            detainedCount: sim.detainedCount,
            policeHandedOver: sim.policeHandedOver,
            trapsDisarmed: sim.trapsDisarmed,
            lostAnimals: sim.lostAnimals,
            score: sim.score,
          },
          { ...sim.rescuedBySpecies }
        );
      }
    };

    const renderFrame = (nowMs: number, dt: number) => {
      const sim = simRef.current;
      const vp = viewportRef.current;
      const followingCount = sim.animals.filter((a) => a.state === 'following').length;
      const backdropImg = backdropsRef.current[activeBiome];

      // Responsive dynamic camera centered on protagonist
      const minCoverZoom = Math.max(vp.width / ARENA_WIDTH, vp.height / ARENA_HEIGHT);
      const zoom = vp.width < 680 ? Math.max(minCoverZoom, 0.72) : minCoverZoom;
      const visW = vp.width / zoom;
      const visH = vp.height / zoom;
      const targetCamX = Math.max(0, Math.min(ARENA_WIDTH - visW, sim.ranger.x - visW / 2));
      const targetCamY = Math.max(0, Math.min(ARENA_HEIGHT - visH, sim.ranger.y - visH / 2));
      const cam = cameraRef.current;
      const smooth = Math.min(1, dt * 8.5);
      cam.x += (targetCamX - cam.x) * smooth;
      cam.y += (targetCamY - cam.y) * smooth;
      cam.x = Math.max(0, Math.min(ARENA_WIDTH - visW, cam.x));
      cam.y = Math.max(0, Math.min(ARENA_HEIGHT - visH, cam.y));
      cam.width = visW;
      cam.height = visH;
      cam.zoom = zoom;

      ctx.save();
      ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);
      ctx.clearRect(0, 0, vp.width, vp.height);

      ctx.save();
      if (sim.screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * sim.screenShake;
        const sy = (Math.random() - 0.5) * sim.screenShake;
        ctx.translate(sx, sy);
      }
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);

      const moveTarget =
        sim.ranger.moveTargetX !== null && sim.ranger.moveTargetY !== null
          ? { x: sim.ranger.moveTargetX, y: sim.ranger.moveTargetY }
          : null;

      const escortedCount = sim.poachers.filter((p) => p.state === 'escorted').length;
      const detainedPenCount = sim.poachers.filter((p) => p.state === 'detained').length;
      const policeEta = sim.policePatrol.active
        ? 0
        : detainedPenCount > 0
          ? Math.max(0, sim.policeTimer)
          : null;

      drawArenaBackground(
        ctx,
        activeBiome,
        sim.time,
        sim.obstacles,
        followingCount,
        backdropImg,
        sim.ambientMotes,
        moveTarget,
        {
          escortedCount,
          detainedCount: detainedPenCount,
          policeEta,
        }
      );

      for (const trap of sim.traps) {
        drawTrap(ctx, trap, sim.time, { x: sim.ranger.x, y: sim.ranger.y });
      }

      for (const pk of sim.pickups) {
        drawPickup(ctx, pk);
      }

      // Depth-sorted actors by Y coordinate for proper 3/4 overlap
      type DrawableActor =
        | { kind: 'animal'; y: number; entity: AnimalEntity }
        | { kind: 'poacher'; y: number; entity: PoacherEntity }
        | { kind: 'ranger'; y: number; entity: RangerPlayer };

      const actors: DrawableActor[] = [
        ...sim.animals.map((entity) => ({ kind: 'animal' as const, y: entity.y, entity })),
        ...sim.poachers.map((entity) => ({ kind: 'poacher' as const, y: entity.y, entity })),
        { kind: 'ranger' as const, y: sim.ranger.y, entity: sim.ranger },
      ];
      actors.sort((a, b) => a.y - b.y);

      for (const actor of actors) {
        if (actor.kind === 'animal') {
          drawAnimal(ctx, actor.entity, { x: sim.ranger.x, y: sim.ranger.y }, sim.time);
        } else if (actor.kind === 'poacher') {
          const target = sim.animals.find((a) => a.id === actor.entity.targetAnimalId) || null;
          drawPoacher(
            ctx,
            actor.entity,
            target ? { x: target.x, y: target.y } : null,
            sim.time,
            { x: sim.ranger.x, y: sim.ranger.y }
          );
        } else {
          drawRanger(ctx, actor.entity, nowMs);
        }
      }

      for (const b of sim.bullets) {
        drawBullet(ctx, b);
      }

      drawPolicePatrol(ctx, sim.policePatrol, sim.time);

      drawParticlesAndTexts(ctx, sim.particles, sim.shockwaves, sim.texts);
      ctx.restore();

      // Screen-space edge radar indicators for offscreen animals/threats/sanctuary/retén
      drawOffscreenIndicators(
        ctx,
        vp.width,
        vp.height,
        cam,
        sim.animals,
        sim.poachers,
        followingCount,
        escortedCount
      );

      if (sim.waveBannerTimer > 0) {
        drawWaveBanner(
          ctx,
          vp.width,
          wave,
          BIOMES[activeBiome].name,
          waveCfg.targetRescues,
          waveCfg.maxTraps,
          sim.waveBannerTimer
        );
      }

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      if (gameState === 'PLAYING') {
        updateSimulation(dt, now);
      }
      renderFrame(now, dt);

      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.08) {
        hudSyncAccum = 0;
        const sim = simRef.current;
        const dashRatio = Math.min(1, sim.ranger.dashCooldown / 1.35);
        const whistleRatio = Math.min(1, sim.ranger.whistleCooldown / 7.0);
        const nonLethalBaseCd =
          aggressorMode === 'gas_pimienta'
            ? 1.05
            : aggressorMode === 'red_captura'
              ? 0.95
              : 0.85;
        const nonLethalRatio = Math.min(1, sim.ranger.nonLethalCooldown / nonLethalBaseCd);
        const captureReadyCount = sim.poachers.filter(
          (p) =>
            p.state !== 'escorted' &&
            p.state !== 'detained' &&
            (p.state === 'stunned' ||
              Math.hypot(p.x - sim.ranger.x, p.y - sim.ranger.y) <= 220)
        ).length;
        const escortedAggressors = sim.poachers.filter((p) => p.state === 'escorted').length;
        const penWaitingCount = sim.poachers.filter((p) => p.state === 'detained').length;
        const policeEta = sim.policePatrol.active
          ? 0
          : penWaitingCount > 0
            ? Math.max(0, sim.policeTimer)
            : null;

        setTouchDashCd(dashRatio);
        setTouchWhistleCd(whistleRatio);
        setTouchNonLethalCd(nonLethalRatio);
        onHudUpdate({
          score: sim.score,
          wave,
          biome: activeBiome,
          selectedBiomeSetting: selectedBiome,
          rescuedInWave: sim.rescuedInWave,
          waveTarget: waveCfg.targetRescues,
          totalRescued: sim.totalRescued,
          lives: sim.lives,
          maxLives: diffCfg.maxLives,
          followingCount: sim.animals.filter((a) => a.state === 'following').length,
          maxFollowCapacity: MAX_FOLLOW_CAPACITY,
          dashCooldownRatio: dashRatio,
          whistleCooldownRatio: whistleRatio,
          nonLethalCooldownRatio: nonLethalRatio,
          shieldActive: true,
          wideShieldTimer: sim.ranger.wideShieldTimer,
          speedBoostTimer: sim.ranger.speedBoostTimer,
          combo: sim.combo,
          activePoachers: sim.poachers.filter(
            (p) => p.state !== 'stunned' && p.state !== 'escorted' && p.state !== 'detained'
          ).length,
          captureReadyPoachers: captureReadyCount,
          activeTraps: sim.traps.length,
          detainedCount: sim.detainedCount,
          escortedAggressors,
          penWaitingCount,
          policeEta,
        });
      }

      animationFrameId = requestAnimationFrame(loop);
    };

    animationFrameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameId);
  }, [
    gameState,
    difficulty,
    aggressorMode,
    wave,
    activeBiome,
    selectedBiome,
    followCursorMode,
    onHudUpdate,
    onWaveComplete,
    onGameOver,
  ]);

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: ARENA_WIDTH / 2, y: ARENA_HEIGHT / 2 };
    const rect = canvas.getBoundingClientRect();
    const cam = cameraRef.current;
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    return {
      x: cam.x + localX / cam.zoom,
      y: cam.y + localY / cam.zoom,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const coords = toWorldCoords(e.clientX, e.clientY);
    simRef.current.mouseX = coords.x;
    simRef.current.mouseY = coords.y;
    simRef.current.mouseMovedRecently = true;

    if (simRef.current.pointerDragging) {
      simRef.current.ranger.moveTargetX = coords.x;
      simRef.current.ranger.moveTargetY = coords.y;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    const coords = toWorldCoords(e.clientX, e.clientY);
    simRef.current.mouseX = coords.x;
    simRef.current.mouseY = coords.y;
    simRef.current.mouseMovedRecently = true;

    if (e.button === 2) {
      e.preventDefault();
      (simRef.current as unknown as { triggerDash?: () => void }).triggerDash?.();
    } else {
      const r = simRef.current.ranger;
      const maxTapRange = aggressorMode === 'gas_pimienta' ? 245 : Infinity;
      const tappedActivePoacher = simRef.current.poachers.some(
        (p) =>
          p.state !== 'escorted' &&
          p.state !== 'detained' &&
          p.state !== 'stunned' &&
          Math.hypot(p.x - coords.x, p.y - coords.y) <= 52 &&
          Math.hypot(p.x - r.x, p.y - r.y) <= maxTapRange
      );
      if (tappedActivePoacher) {
        (simRef.current as unknown as { triggerApprehend?: () => void }).triggerApprehend?.();
        return;
      }
      simRef.current.pointerDragging = true;
      simRef.current.ranger.moveTargetX = coords.x;
      simRef.current.ranger.moveTargetY = coords.y;
    }
  };

  const handlePointerUp = () => {
    simRef.current.pointerDragging = false;
  };

  const handleTouchPad = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) {
      simRef.current.touchMoveX = 0;
      simRef.current.touchMoveY = 0;
      setKnobOffset({ x: 0, y: 0 });
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = touch.clientX - cx;
    const dy = touch.clientY - cy;
    const maxR = rect.width / 2 - 12;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const ratio = maxR > 0 ? clampedDist / maxR : 0;

    if (dist > 4) {
      const nx = dx / dist;
      const ny = dy / dist;
      simRef.current.touchMoveX = nx * ratio;
      simRef.current.touchMoveY = ny * ratio;
      simRef.current.mouseMovedRecently = false;
      setKnobOffset({ x: nx * clampedDist, y: ny * clampedDist });
    } else {
      simRef.current.touchMoveX = 0;
      simRef.current.touchMoveY = 0;
      setKnobOffset({ x: 0, y: 0 });
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-between gap-2 select-none overflow-hidden">
      <div
        ref={containerRef}
        className="flex-1 w-full min-h-0 flex items-center justify-center overflow-hidden rounded-xl sm:rounded-2xl border border-emerald-800/70 shadow-2xl bg-[#0d1f18]"
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
          onContextMenu={(e) => e.preventDefault()}
          className="w-full h-full block cursor-crosshair touch-none"
        />
      </div>

      {/* Compact Unobstructed Touch Controls below the arena on mobile / touch screens */}
      {gameState === 'PLAYING' && (
        <div className="flex md:hidden [@media(pointer:coarse)]:flex flex-col w-full max-w-[540px] px-1 sm:px-2 pt-0.5 pb-0.5 items-center justify-center gap-1 sm:gap-1.5 shrink-0">
          {/* 1-tap mode switcher visible on mobile screens (< 640px) */}
          <div
            className="flex sm:hidden items-center justify-center gap-1 rounded-lg border border-emerald-800/70 bg-[#0f221b] p-0.5 w-full max-w-[360px]"
            role="group"
            aria-label="Elegir método no letal (elige uno solo)"
          >
            <button
              type="button"
              onClick={() => onSelectAggressorMode('red_captura')}
              className={`flex-1 py-1 min-h-[30px] rounded-md text-[11px] font-semibold transition-colors ${
                aggressorMode === 'red_captura'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-emerald-200/75'
              }`}
            >
              Red
            </button>
            <button
              type="button"
              onClick={() => onSelectAggressorMode('gas_pimienta')}
              className={`flex-1 py-1 min-h-[30px] rounded-md text-[11px] font-semibold transition-colors ${
                aggressorMode === 'gas_pimienta'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-emerald-200/75'
              }`}
            >
              Gas pimienta
            </button>
            <button
              type="button"
              onClick={() => onSelectAggressorMode('bala_goma')}
              className={`flex-1 py-1 min-h-[30px] rounded-md text-[11px] font-semibold transition-colors ${
                aggressorMode === 'bala_goma'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-emerald-200/75'
              }`}
            >
              Bala de goma
            </button>
          </div>

          <div className="flex w-full items-center justify-center gap-1.5 sm:gap-2.5">
            {/* Orange Circle Thumbstick */}
            <div
              onTouchStart={handleTouchPad}
              onTouchMove={handleTouchPad}
              onTouchEnd={() => {
                simRef.current.touchMoveX = 0;
                simRef.current.touchMoveY = 0;
                setKnobOffset({ x: 0, y: 0 });
              }}
              className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#142a21] border-2 border-emerald-700/70 shadow-inner flex items-center justify-center touch-none shrink-0"
              aria-label="Mover guardabosques con el pulgar"
            >
              <div
                style={{
                  transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                }}
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-orange-400 border-2 border-amber-100 shadow-md pointer-events-none"
              />
            </div>

            {/* Primary Dash / Rescatar button */}
            <button
              type="button"
              onClick={() =>
                (simRef.current as unknown as { triggerDash?: () => void }).triggerDash?.()
              }
              disabled={touchDashCd > 0}
              className={`flex-1 min-w-0 min-h-[48px] sm:min-h-[54px] px-1.5 sm:px-3 rounded-xl border-2 text-[11px] sm:text-xs font-bold transition-transform active:scale-95 leading-tight ${
                touchDashCd === 0
                  ? 'bg-amber-500 border-amber-200 text-slate-950 shadow-lg'
                  : 'bg-[#142a21] border-emerald-900 text-amber-200/50'
              }`}
            >
              {touchDashCd === 0 ? 'Rescatar' : 'Recarga'}
            </button>

            {/* Non-lethal Tool button (Red capturadora, Gas pimienta, or Bala de goma) */}
            <button
              type="button"
              onClick={() =>
                (simRef.current as unknown as { triggerApprehend?: () => void }).triggerApprehend?.()
              }
              disabled={touchNonLethalCd > 0}
              className={`flex-[1.25] min-w-0 min-h-[48px] sm:min-h-[54px] px-1.5 sm:px-2.5 rounded-xl border-2 text-[11px] sm:text-xs font-bold transition-transform active:scale-95 leading-tight ${
                touchNonLethalCd === 0
                  ? aggressorMode === 'red_captura'
                    ? 'bg-emerald-400 border-emerald-100 text-slate-950 shadow-lg'
                    : aggressorMode === 'gas_pimienta'
                      ? 'bg-orange-500 border-amber-200 text-slate-950 shadow-lg'
                      : 'bg-sky-400 border-sky-100 text-slate-950 shadow-lg'
                  : 'bg-[#142a21] border-emerald-900 text-sky-200/50'
              }`}
            >
              {aggressorMode === 'red_captura'
                ? 'Lanzar red'
                : aggressorMode === 'gas_pimienta'
                  ? 'Gas pimienta'
                  : 'Bala de goma'}
            </button>

            {/* Whistle button */}
            <button
              type="button"
              onClick={() =>
                (simRef.current as unknown as { triggerWhistle?: () => void }).triggerWhistle?.()
              }
              disabled={touchWhistleCd > 0}
              className={`flex-1 min-w-0 min-h-[48px] sm:min-h-[54px] px-1.5 sm:px-2.5 rounded-xl border-2 text-[11px] sm:text-xs font-bold transition-transform active:scale-95 leading-tight ${
                touchWhistleCd === 0
                  ? 'bg-emerald-800 border-emerald-400 text-emerald-50 shadow-lg'
                  : 'bg-[#142a21] border-emerald-900 text-emerald-300/50'
              }`}
            >
              {touchWhistleCd === 0 ? 'Silbato' : `${Math.ceil(touchWhistleCd * 7)}s`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
