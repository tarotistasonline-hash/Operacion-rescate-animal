import { ARENA_HEIGHT, ARENA_WIDTH, BIOMES, DETENTION_ZONE, SANCTUARY_ZONE, SPECIES_DATA } from './constants';
import { getCachedSprite, SpriteKey } from './spriteLoader';
import { AnimalSpecies, BiomeId, PoacherArchetype } from './types';

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export interface Obstacle {
  x: number;
  y: number;
  radius: number;
  kind: 'rock' | 'tree';
}

export interface AnimalEntity {
  id: number;
  species: AnimalSpecies;
  x: number;
  y: number;
  vx: number;
  vy: number;
  state: 'wandering' | 'panicking' | 'following' | 'entering_sanctuary';
  wanderTimer: number;
  wanderAngle: number;
  facingRight: boolean;
  targetedByPoacherId: number | null;
  trappedByTrapId: number | null;
  bobPhase: number;
  spawnAlpha: number;
}

export interface PoacherEntity {
  id: number;
  archetype: PoacherArchetype;
  x: number;
  y: number;
  targetAnimalId: number | null;
  aimAngle: number;
  state: 'aiming' | 'reloading' | 'stunned' | 'escorted' | 'detained';
  timer: number;
  aimDuration: number;
  shotsFired: number;
  maxShots: number;
  patrolPhase: number;
  stunReason?: 'red' | 'gas' | 'goma' | 'silbato' | 'reflejo';
  stunAge?: number;
}

export interface PolicePatrol {
  active: boolean;
  phase: 'arriving' | 'loading' | 'departing';
  mode: 'post' | 'field';
  fromRight: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  timer: number;
  arrestX?: number;
  arrestY?: number;
}

export interface BulletEntity {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  reflected: boolean;
  nonLethalKind?: 'rubber' | 'net';
  radius: number;
  trail: { x: number; y: number }[];
}

export interface PickupEntity {
  id: number;
  kind: 'baya' | 'amuleto';
  x: number;
  y: number;
  ttl: number;
  bobPhase: number;
}

export interface TrapEntity {
  id: number;
  x: number;
  y: number;
  trappedAnimalId: number | null;
  pulsePhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

export interface RangerPlayer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  facingRight: boolean;
  radius: number;
  shieldActive: boolean;
  shieldActivatedAt: number;
  wideShieldTimer: number;
  speedBoostTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  whistleCooldown: number;
  whistlePulseTimer: number;
  nonLethalCooldown: number;
  pepperSprayTimer: number;
  pepperSprayAngle: number;
  stridePhase: number;
  isMoving: boolean;
  moveTargetX: number | null;
  moveTargetY: number | null;
}

export interface CameraView {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  biomeId: BiomeId,
  time: number,
  obstacles: Obstacle[],
  followingCount: number,
  backdropImg: HTMLImageElement | null,
  ambientMotes: AmbientMote[],
  moveTarget: { x: number; y: number } | null,
  detentionState?: {
    escortedCount: number;
    detainedCount: number;
    policeEta: number | null;
  }
) {
  const biome = BIOMES[biomeId];

  // Fallback gradient base
  const bgGrad = ctx.createRadialGradient(
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    80,
    ARENA_WIDTH / 2,
    ARENA_HEIGHT / 2,
    ARENA_WIDTH * 0.72
  );
  bgGrad.addColorStop(0, biome.groundAccent);
  bgGrad.addColorStop(1, biome.groundColor);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  // Full-bleed painted world map
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = biomeId === 'sabana' ? 0.56 : 0.94;
    ctx.drawImage(backdropImg, 0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    ctx.restore();

    if (biomeId === 'sabana') {
      ctx.fillStyle = 'rgba(42, 28, 12, 0.34)';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else if (biomeId === 'valle') {
      ctx.fillStyle = 'rgba(10, 32, 38, 0.16)';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    } else {
      ctx.fillStyle = 'rgba(8, 22, 16, 0.14)';
      ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);
    }
  }

  // Animated sunlight / twilight beams
  ctx.save();
  const beamShift = Math.sin(time * 0.45) * 32;
  const beamGrad = ctx.createLinearGradient(180 + beamShift, 0, 620 + beamShift, ARENA_HEIGHT);
  beamGrad.addColorStop(
    0,
    biomeId === 'valle' ? 'rgba(110, 231, 183, 0.08)' : 'rgba(253, 224, 71, 0.1)'
  );
  beamGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.03)');
  beamGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(120 + beamShift, 0);
  ctx.lineTo(390 + beamShift, 0);
  ctx.lineTo(760 + beamShift, ARENA_HEIGHT);
  ctx.lineTo(440 + beamShift, ARENA_HEIGHT);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Soft perimeter boundary border
  ctx.save();
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)';
  ctx.lineWidth = 4;
  roundRectPath(ctx, 28, 28, ARENA_WIDTH - 56, ARENA_HEIGHT - 56, 28);
  ctx.stroke();
  ctx.restore();

  // Wooden Reserve Signpost (top-center clearing)
  ctx.save();
  const signW = 474;
  const signH = 30;
  const signX = ARENA_WIDTH / 2 - signW / 2;
  const signY = 34;

  // Timber posts
  ctx.fillStyle = '#5c2d0c';
  ctx.fillRect(signX + 34, signY + signH - 2, 8, 14);
  ctx.fillRect(signX + signW - 42, signY + signH - 2, 8, 14);

  // Carved wooden board
  const boardGrad = ctx.createLinearGradient(signX, signY, signX, signY + signH);
  boardGrad.addColorStop(0, 'rgba(92, 45, 12, 0.92)');
  boardGrad.addColorStop(1, 'rgba(66, 32, 6, 0.94)');
  ctx.fillStyle = boardGrad;
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, signX, signY, signW, signH, 7);
  ctx.fill();
  ctx.stroke();

  // Corner brass rivets
  ctx.fillStyle = '#fbbf24';
  [signX + 10, signX + signW - 10].forEach((rx) => {
    ctx.beginPath();
    ctx.arc(rx, signY + signH / 2, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.font = '700 12.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.fillText(
    'Basta con el maltrato animal, sus derechos son también los nuestros',
    ARENA_WIDTH / 2 + 1,
    signY + signH / 2 + 1
  );
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(
    'Basta con el maltrato animal, sus derechos son también los nuestros',
    ARENA_WIDTH / 2,
    signY + signH / 2
  );
  ctx.restore();

  // Sanctuary Beacon Ring (aligned with the glowing cabin in the painted map)
  const sz = SANCTUARY_ZONE;
  const pulse = Math.sin(time * 3.4) * 5;
  const sanctuaryGlow = ctx.createRadialGradient(sz.x, sz.y, 12, sz.x, sz.y, sz.radius + 54);
  sanctuaryGlow.addColorStop(
    0,
    followingCount > 0 ? 'rgba(52, 211, 153, 0.48)' : 'rgba(16, 185, 129, 0.24)'
  );
  sanctuaryGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = sanctuaryGlow;
  ctx.beginPath();
  ctx.arc(sz.x, sz.y, sz.radius + 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.fillStyle = followingCount > 0 ? 'rgba(16, 185, 129, 0.18)' : 'rgba(6, 78, 59, 0.18)';
  ctx.strokeStyle = followingCount > 0 ? '#6ee7b7' : 'rgba(167, 243, 208, 0.72)';
  ctx.lineWidth = followingCount > 0 ? 3.5 : 2;
  ctx.setLineDash(followingCount > 0 ? [] : [10, 6]);
  ctx.beginPath();
  ctx.arc(sz.x, sz.y, sz.radius + (followingCount > 0 ? pulse * 0.55 : 0), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Render subtle cabin graphic only on Sabana where the base map doesn't already have the cabin
  if (biomeId === 'sabana') {
    ctx.fillStyle = '#78350f';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, sz.x - 22, sz.y - 8, 44, 26, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(sz.x - 28, sz.y - 6);
    ctx.lineTo(sz.x, sz.y - 28);
    ctx.lineTo(sz.x + 28, sz.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    roundRectPath(ctx, sz.x - 6, sz.y + 2, 12, 16, 3);
    ctx.fill();
  }

  // Crisp pill-free caption with drop shadow
  ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const label = followingCount > 0 ? '¡TRAE AQUÍ A LA FAUNA!' : 'REFUGIO SEGURO';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.fillText(label, sz.x + 1, sz.y + sz.radius + 18);
  ctx.fillStyle = followingCount > 0 ? '#6ee7b7' : '#ecfdf5';
  ctx.fillText(label, sz.x, sz.y + sz.radius + 17);
  ctx.restore();

  // Police Detention Outpost (Retén Policial)
  const dz = DETENTION_ZONE;
  const escortedCount = detentionState?.escortedCount ?? 0;
  const detainedCount = detentionState?.detainedCount ?? 0;
  const policeEta = detentionState?.policeEta ?? null;

  ctx.save();
  const dzGlow = ctx.createRadialGradient(dz.x, dz.y, 10, dz.x, dz.y, dz.radius + 44);
  dzGlow.addColorStop(
    0,
    escortedCount > 0
      ? 'rgba(56, 189, 248, 0.42)'
      : detainedCount > 0
        ? 'rgba(59, 130, 246, 0.30)'
        : 'rgba(56, 189, 248, 0.16)'
  );
  dzGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = dzGlow;
  ctx.beginPath();
  ctx.arc(dz.x, dz.y, dz.radius + 44, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = escortedCount > 0 ? 'rgba(14, 116, 144, 0.24)' : 'rgba(15, 23, 42, 0.28)';
  ctx.strokeStyle = escortedCount > 0 ? '#7dd3fc' : 'rgba(125, 211, 252, 0.65)';
  ctx.lineWidth = escortedCount > 0 ? 3.2 : 2;
  ctx.setLineDash(escortedCount > 0 ? [] : [8, 6]);
  ctx.beginPath();
  ctx.arc(dz.x, dz.y, dz.radius + (escortedCount > 0 ? pulse * 0.45 : 0), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);

  // Holding corral fence & small guard booth
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  roundRectPath(ctx, dz.x - 42, dz.y - 26, 84, 52, 8);
  ctx.fill();
  ctx.stroke();

  // Vertical bars along top/front of holding pen
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let bx = dz.x - 32; bx <= dz.x + 32; bx += 16) {
    ctx.beginPath();
    ctx.moveTo(bx, dz.y - 26);
    ctx.lineTo(bx, dz.y - 16);
    ctx.stroke();
  }

  // Guard booth sign post on upper-left of pen
  ctx.fillStyle = '#1e3a8a';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, dz.x - 46, dz.y - 46, 36, 20, 4);
  ctx.fill();
  ctx.stroke();

  // Flashing blue/red police beacon when detained poachers await pickup
  const sirenToggle = Math.sin(time * 9) > 0;
  ctx.fillStyle = detainedCount > 0 ? (sirenToggle ? '#38bdf8' : '#f87171') : '#60a5fa';
  ctx.beginPath();
  ctx.arc(dz.x - 28, dz.y - 49, detainedCount > 0 ? 5.5 : 4, 0, Math.PI * 2);
  ctx.fill();

  // Guarding police officer standing beside the Puesto Policial
  drawPoliceOfficer(
    ctx,
    detainedCount > 0 ? dz.x - 46 : dz.x - 56,
    detainedCount > 0 ? dz.y - 2 : dz.y - 4,
    time,
    detainedCount > 0,
    detainedCount > 0 ? 'Custodia policial' : 'Policía',
    detainedCount > 0 ? { x: dz.x, y: dz.y } : undefined
  );

  ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const detLabel =
    escortedCount > 0
      ? '¡ARRASTRA AL CAZADOR AQUÍ!'
      : detainedCount > 0 && policeEta !== null
        ? `PUESTO POLICIAL · Patrulla ${Math.ceil(policeEta)}s`
        : 'PUESTO POLICIAL';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.84)';
  ctx.fillText(detLabel, dz.x + 1, dz.y + dz.radius + 17);
  ctx.fillStyle = escortedCount > 0 ? '#7dd3fc' : '#bae6fd';
  ctx.fillText(detLabel, dz.x, dz.y + dz.radius + 16);
  ctx.restore();

  // Click/tap waypoint ring
  if (moveTarget) {
    const r = 12 + Math.sin(time * 9) * 3.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(moveTarget.x, moveTarget.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.beginPath();
    ctx.arc(moveTarget.x, moveTarget.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Tactical cover rocks & bushes
  for (const obs of obstacles) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(obs.x + 4, obs.y + 12, obs.radius * 1.05, obs.radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    if (obs.kind === 'rock') {
      const rockGrad = ctx.createRadialGradient(
        obs.x - obs.radius * 0.3,
        obs.y - obs.radius * 0.3,
        3,
        obs.x,
        obs.y,
        obs.radius
      );
      rockGrad.addColorStop(0, '#d6d3d1');
      rockGrad.addColorStop(0.55, '#78716c');
      rockGrad.addColorStop(1, '#292524');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.ellipse(obs.x, obs.y, obs.radius, obs.radius * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#451a03';
      roundRectPath(ctx, obs.x - 6, obs.y - 2, 12, 18, 4);
      ctx.fill();

      const treeGrad = ctx.createRadialGradient(
        obs.x - 6,
        obs.y - 16,
        4,
        obs.x,
        obs.y - 10,
        obs.radius + 5
      );
      treeGrad.addColorStop(0, '#86efac');
      treeGrad.addColorStop(0.45, '#16a34a');
      treeGrad.addColorStop(1, '#064e3b');
      ctx.fillStyle = treeGrad;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y - 10, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(187, 247, 208, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Sunlit fireflies
  ctx.save();
  for (const m of ambientMotes) {
    const alpha = 0.28 + Math.abs(Math.sin(time * 2.2 + m.phase)) * 0.55;
    ctx.fillStyle = `rgba(254, 240, 138, ${alpha})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPickup(ctx: CanvasRenderingContext2D, pickup: PickupEntity) {
  const bob = Math.sin(pickup.bobPhase) * 4.5;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);

  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
  glow.addColorStop(
    0,
    pickup.kind === 'baya' ? 'rgba(244, 63, 94, 0.55)' : 'rgba(245, 158, 11, 0.55)'
  );
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  if (pickup.kind === 'baya') {
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(-5.5, 2, 7, 0, Math.PI * 2);
    ctx.arc(5.5, 2, 7, 0, Math.PI * 2);
    ctx.arc(0, -5.5, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(3, -13, 6.5, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.8)';
  ctx.fillText(pickup.kind === 'baya' ? '+1 Vida' : 'Escudo+', 1, 27);
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(pickup.kind === 'baya' ? '+1 Vida' : 'Escudo+', 0, 26);
  ctx.restore();
}

export function drawTrap(
  ctx: CanvasRenderingContext2D,
  trap: TrapEntity,
  time: number,
  rangerPos: { x: number; y: number }
) {
  const isClose = Math.hypot(rangerPos.x - trap.x, rangerPos.y - trap.y) <= 135;
  const hasAnimal = trap.trappedAnimalId !== null;
  const pulse = 0.5 + 0.5 * Math.sin(time * (hasAnimal ? 10 : 4.5) + trap.pulsePhase);

  ctx.save();
  ctx.translate(trap.x, trap.y);

  // Subtle danger floor halo
  const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
  halo.addColorStop(
    0,
    hasAnimal
      ? `rgba(239, 68, 68, ${0.42 + pulse * 0.25})`
      : `rgba(249, 115, 22, ${0.22 + pulse * 0.16})`
  );
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Outer warning ring
  ctx.strokeStyle = hasAnimal
    ? 'rgba(248, 113, 113, 0.9)'
    : isClose
      ? 'rgba(253, 224, 71, 0.9)'
      : 'rgba(251, 146, 60, 0.72)';
  ctx.lineWidth = isClose || hasAnimal ? 2.5 : 1.8;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Metallic jaw trap teeth
  ctx.fillStyle = '#475569';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  for (let i = -2; i <= 2; i++) {
    const tx = i * 5.2;
    ctx.beginPath();
    ctx.moveTo(tx - 2.4, -4);
    ctx.lineTo(tx, -10);
    ctx.lineTo(tx + 2.4, -4);
    ctx.closePath();
    ctx.fill();
  }

  // Trigger plate center
  ctx.fillStyle = hasAnimal ? '#ef4444' : '#f97316';
  ctx.beginPath();
  ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (isClose || hasAnimal) {
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label = hasAnimal ? '¡Liberar trampa!' : 'Desarmar';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(label, 1, 29);
    ctx.fillStyle = hasAnimal ? '#fca5a5' : '#fde047';
    ctx.fillText(label, 0, 28);
  }

  ctx.restore();
}

export function drawAnimal(
  ctx: CanvasRenderingContext2D,
  animal: AnimalEntity,
  rangerPos: { x: number; y: number },
  time: number
) {
  const info = SPECIES_DATA[animal.species];
  const hop = Math.abs(Math.sin(animal.bobPhase)) * 5;
  const tilt = Math.sin(animal.bobPhase) * 0.05;

  ctx.save();
  ctx.globalAlpha = animal.spawnAlpha;

  if (animal.state === 'following') {
    ctx.save();
    ctx.strokeStyle = 'rgba(110, 231, 183, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(animal.x, animal.y);
    ctx.lineTo(rangerPos.x, rangerPos.y);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(animal.x, animal.y);

  // Soft glow ring
  if (animal.state === 'following') {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 18, 28, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Danger reticle if targeted
  if (animal.targetedByPoacherId !== null && animal.state !== 'entering_sanctuary') {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 4]);
    ctx.beginPath();
    ctx.arc(0, -4, 34 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 22, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const spriteSpecies: AnimalSpecies[] = [
    'zorro',
    'jaguar',
    'oso_anteojos',
    'colibri',
    'puma',
    'flamenco',
    'carpincho',
    'lechuza',
  ];
  const paintedSprite = spriteSpecies.includes(animal.species)
    ? getCachedSprite(animal.species as SpriteKey)
    : undefined;

  ctx.save();
  ctx.translate(0, -hop);
  ctx.rotate(tilt);

  if (paintedSprite) {
    // Fox artwork faces LEFT by default; all other painted animal sprites face RIGHT by default
    const defaultFacesRight = animal.species !== 'zorro';
    const flipX = animal.facingRight !== defaultFacesRight;
    if (flipX) ctx.scale(-1, 1);

    const targetH =
      animal.species === 'flamenco'
        ? 68
        : animal.species === 'oso_anteojos'
          ? 66
          : animal.species === 'colibri'
            ? 50
            : animal.species === 'lechuza'
              ? 56
              : animal.species === 'zorro'
                ? 60
                : 62;
    const drawW = (paintedSprite.width / paintedSprite.height) * targetH;
    ctx.drawImage(paintedSprite.canvas, -drawW / 2, -targetH + 22, drawW, targetH);
  } else {
    if (!animal.facingRight) ctx.scale(-1, 1);
    drawFallbackAnimalVector(ctx, animal.species, animal.id, time);
  }
  ctx.restore();

  // Threat exclamation alert above targeted or trapped animal
  if (
    (animal.targetedByPoacherId !== null || animal.trappedByTrapId !== null) &&
    animal.state !== 'entering_sanctuary'
  ) {
    const bounce = Math.sin(time * 14) * 3.5;
    ctx.fillStyle = animal.trappedByTrapId !== null ? '#ea580c' : '#dc2626';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, -46 + bounce, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -45.5 + bounce);
  }

  if (
    animal.targetedByPoacherId !== null ||
    animal.trappedByTrapId !== null ||
    animal.state === 'following'
  ) {
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const caption =
      animal.trappedByTrapId !== null ? `${info.name} (en trampa)` : info.name;
    ctx.fillStyle = 'rgba(0,0,0,0.82)';
    ctx.fillText(caption, 1, 34);
    ctx.fillStyle = animal.trappedByTrapId !== null ? '#fdba74' : '#fef3c7';
    ctx.fillText(caption, 0, 33);
  }

  ctx.restore();
}

function drawFallbackAnimalVector(
  ctx: CanvasRenderingContext2D,
  species: AnimalSpecies,
  id: number,
  time: number
) {
  if (species === 'cervatillo') {
    ctx.strokeStyle = '#9a5b25';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-11, 4);
    ctx.lineTo(-12, 18);
    ctx.moveTo(-3, 5);
    ctx.lineTo(-2, 18);
    ctx.moveTo(6, 5);
    ctx.lineTo(6, 18);
    ctx.moveTo(12, 4);
    ctx.lineTo(13, 18);
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(-17, -11, 17, 11);
    bodyGrad.addColorStop(0, '#f59e0b');
    bodyGrad.addColorStop(1, '#b45309');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(-19, -3, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(-6, -2, 2.5, 0, Math.PI * 2);
    ctx.arc(2, 1, 2.3, 0, Math.PI * 2);
    ctx.arc(8, -3, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(8, -3);
    ctx.lineTo(14, -17);
    ctx.lineTo(20, -12);
    ctx.lineTo(14, 3);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(17, -16, 10.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(10, -27, 3.4, 8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(21, -27, 3.4, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(19, -17, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(19.5, -17, 1.6, 0, Math.PI * 2);
    ctx.arc(26, -15, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 'tucan') {
    const flap = Math.sin(time * 13 + id) * 5;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, 11);
    ctx.lineTo(-4, 18);
    ctx.moveTo(4, 11);
    ctx.lineTo(4, 18);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(-11, -2 - flap * 0.4, 10, 5.5, -0.35, 0, Math.PI * 2);
    ctx.ellipse(0, -1, 14, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(4, -5, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(18, -10, 13, 6, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(28, -10, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(7, -11, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7, -11, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (species === 'tortuga') {
    ctx.fillStyle = '#84cc16';
    ctx.beginPath();
    ctx.ellipse(-12, 11, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(11, 11, 5.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#3f6212';
    ctx.beginPath();
    ctx.arc(0, 5, 19, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#65a30d';
    ctx.fillRect(-19, 3, 38, 6);

    ctx.fillStyle = '#a3e635';
    ctx.beginPath();
    ctx.arc(22, -2, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(24, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const info = SPECIES_DATA[species];
    ctx.fillStyle = info.color;
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = info.accentColor;
    ctx.beginPath();
    ctx.arc(13, -8, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPoliceOfficer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  isArresting: boolean,
  label = 'Policía',
  cuffTarget?: { x: number; y: number }
) {
  ctx.save();

  // Custody tether / handcuffs line to detained poacher
  if (isArresting && cuffTarget) {
    ctx.save();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y - 10);
    ctx.lineTo(cuffTarget.x, cuffTarget.y - 8);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(x, y);
  const facingRight = cuffTarget ? cuffTarget.x >= x : true;
  const bob = isArresting ? Math.abs(Math.sin(time * 9)) * 2.5 : Math.sin(time * 3) * 1.2;

  // Ground aura & shadow
  if (isArresting) {
    const aura = ctx.createRadialGradient(0, 14, 4, 0, 14, 34);
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.42)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(0, 16, 34, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 20, 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(0, -bob);
  if (!facingRight) ctx.scale(-1, 1);

  // Boots & navy trousers
  ctx.fillStyle = '#0f172a';
  roundRectPath(ctx, -9, 6, 7, 13, 2);
  roundRectPath(ctx, 2, 6, 7, 13, 2);
  ctx.fill();

  // Police torso (crisp blue jacket)
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, -12, -16, 24, 24, 6);
  ctx.fill();
  ctx.stroke();

  // Utility belt
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-11, 2, 22, 4);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-3, 2, 6, 4);

  // Gold police badge on chest
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(4, -7, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Extended arm holding silver handcuffs when arresting
  ctx.strokeStyle = '#1e40af';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, -10);
  ctx.lineTo(isArresting ? 20 : 14, isArresting ? -8 : 0);
  ctx.stroke();

  if (isArresting) {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(22, -7, 4, 0, Math.PI * 2);
    ctx.arc(27, -5, 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(0, -25, 9.5, 0, Math.PI * 2);
  ctx.fill();

  // Peaked police cap & gold emblem
  ctx.fillStyle = '#0f172a';
  roundRectPath(ctx, -11, -36, 22, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#1e3a8a';
  roundRectPath(ctx, -9, -39, 18, 6, 3);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, -35, 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Crisp label
  ctx.font = '800 10.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.86)';
  ctx.fillText(label, 1, -46);
  ctx.fillStyle = isArresting ? '#7dd3fc' : '#bae6fd';
  ctx.fillText(label, 0, -47);

  ctx.restore();
}

export function drawPolicePatrol(
  ctx: CanvasRenderingContext2D,
  patrol: PolicePatrol,
  time: number
) {
  if (!patrol.active) return;

  ctx.save();
  ctx.translate(patrol.x, patrol.y);

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 54, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Patrol truck body
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  roundRectPath(ctx, -46, -18, 92, 34, 8);
  ctx.fill();
  ctx.stroke();

  // White police door stripe & cabin roof
  ctx.fillStyle = '#f8fafc';
  roundRectPath(ctx, -22, -16, 42, 30, 4);
  ctx.fill();

  ctx.fillStyle = '#1e3a8a';
  roundRectPath(ctx, -18, -28, 36, 13, 4);
  ctx.fill();

  // Flashing dual lightbar
  const flash = Math.sin(time * 16) > 0;
  ctx.fillStyle = flash ? '#38bdf8' : '#1d4ed8';
  ctx.fillRect(-12, -33, 11, 5);
  ctx.fillStyle = flash ? '#991b1b' : '#ef4444';
  ctx.fillRect(1, -33, 11, 5);

  // Wheels
  ctx.fillStyle = '#18181b';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  [-28, 28].forEach((wx) => {
    ctx.beginPath();
    ctx.arc(wx, 17, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.fillText('POLICÍA', -1, 2);
  ctx.restore();

  // Visible police officer stepping out to handcuff & detain poacher during loading
  if (patrol.phase === 'loading') {
    const officerX = patrol.arrestX !== undefined
      ? patrol.arrestX + (patrol.fromRight ? 28 : -28)
      : patrol.x + (patrol.fromRight ? -52 : 52);
    const officerY = patrol.arrestY !== undefined ? patrol.arrestY + 4 : patrol.y - 12;
    const cuffTarget =
      patrol.arrestX !== undefined && patrol.arrestY !== undefined
        ? { x: patrol.arrestX, y: patrol.arrestY }
        : { x: DETENTION_ZONE.x, y: DETENTION_ZONE.y };
    drawPoliceOfficer(
      ctx,
      officerX,
      officerY,
      time,
      true,
      '¡Policía deteniendo!',
      cuffTarget
    );
  }
}

export function drawPoacher(
  ctx: CanvasRenderingContext2D,
  poacher: PoacherEntity,
  targetPos: { x: number; y: number } | null,
  time: number,
  rangerPos?: { x: number; y: number }
) {
  ctx.save();

  // Custody tether when escorted to Detention Outpost
  if (poacher.state === 'escorted' && rangerPos) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(poacher.x, poacher.y);
    ctx.lineTo(rangerPos.x, rangerPos.y);
    ctx.stroke();
    ctx.restore();
  }

  // Gradient laser sight beam when aiming
  if (poacher.state === 'aiming' && targetPos) {
    const progress = 1 - Math.max(0, poacher.timer) / poacher.aimDuration;
    const isAboutToFire = progress > 0.72;
    const spreadAngles =
      poacher.archetype === 'spread' ? [-0.14, 0, 0.14] : [0];

    for (const offset of spreadAngles) {
      const ang = poacher.aimAngle + offset;
      const endX = poacher.x + Math.cos(ang) * 1200;
      const endY = poacher.y - 12 + Math.sin(ang) * 1200;
      const laserGrad = ctx.createLinearGradient(poacher.x, poacher.y - 12, endX, endY);
      laserGrad.addColorStop(
        0,
        isAboutToFire
          ? 'rgba(248, 113, 113, 0.92)'
          : poacher.archetype === 'spread'
            ? 'rgba(251, 146, 60, 0.55)'
            : 'rgba(239, 68, 68, 0.52)'
      );
      laserGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');

      ctx.save();
      ctx.strokeStyle = laserGrad;
      ctx.lineWidth = isAboutToFire ? 3 : 1.7;
      if (!isAboutToFire) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(poacher.x, poacher.y - 12);
      ctx.lineTo(endX, endY);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.translate(poacher.x, poacher.y);

  const isCaptured = poacher.state === 'escorted' || poacher.state === 'detained';
  const isRangerClose =
    !isCaptured && rangerPos
      ? Math.hypot(rangerPos.x - poacher.x, rangerPos.y - poacher.y) <= 145
      : false;

  // Archetype-colored threat floor aura
  const auraColor =
    isCaptured
      ? 'rgba(56, 189, 248, 0.36)'
      : poacher.state === 'stunned'
        ? 'rgba(52, 211, 153, 0.36)'
        : poacher.archetype === 'spread'
          ? 'rgba(249, 115, 22, 0.4)'
          : poacher.archetype === 'stalker'
            ? 'rgba(192, 132, 252, 0.4)'
            : 'rgba(220, 38, 38, 0.4)';

  const aura = ctx.createRadialGradient(0, 18, 4, 0, 18, 36);
  aura.addColorStop(0, auraColor);
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(0, 20, 36, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Capture ring when stunned or close enough to apprehend
  if (!isCaptured && (poacher.state === 'stunned' || isRangerClose)) {
    ctx.save();
    ctx.strokeStyle =
      poacher.state === 'stunned'
        ? 'rgba(110, 231, 183, 0.9)'
        : 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, -4, 42 + Math.sin(time * 8) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const facingLeft = Math.cos(poacher.aimAngle) < 0;
  const sprite = getCachedSprite('poacher');
  const bob =
    poacher.state === 'stunned' || poacher.state === 'detained'
      ? 0
      : Math.sin(time * 7 + poacher.id) * 2;

  ctx.save();
  if (poacher.state === 'stunned' || isCaptured) {
    ctx.globalAlpha = isCaptured ? 0.84 : 0.72;
  }
  if (facingLeft) ctx.scale(-1, 1);

  if (sprite) {
    // Poacher artwork faces RIGHT by default
    const targetH = isCaptured ? 76 : 92;
    const drawW = (sprite.width / sprite.height) * targetH;
    ctx.drawImage(sprite.canvas, -drawW / 2, -targetH + 28 + bob, drawW, targetH);
  } else {
    ctx.fillStyle = isCaptured ? '#334155' : poacher.state === 'stunned' ? '#475569' : '#27272a';
    roundRectPath(ctx, -16, -24 + bob, 32, 40, 10);
    ctx.fill();
    ctx.fillStyle = isCaptured ? '#38bdf8' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(0, -34 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Wrapped woven capture net overlay when caught in net
  if (!isCaptured && poacher.state === 'stunned' && poacher.stunReason === 'red') {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -14, 24, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.fill();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.clip();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
    ctx.lineWidth = 1.6;
    for (let offset = -48; offset <= 48; offset += 11) {
      ctx.beginPath();
      ctx.moveTo(offset - 22, -52);
      ctx.lineTo(offset + 22, 26);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(offset + 22, -52);
      ctx.lineTo(offset - 22, 26);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Status caption
  if (isCaptured) {
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label = poacher.state === 'escorted' ? 'Arrastrando → Puesto' : 'En Puesto Policial';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(label, 1, -56);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(label, 0, -57);
  } else if (poacher.state === 'stunned') {
    if (poacher.stunReason !== 'red') {
      for (let i = 0; i < 3; i++) {
        const a = time * 6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = poacher.stunReason === 'goma' ? '#38bdf8' : '#fbbf24';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 18, -64 + Math.sin(a) * 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const stunLabel =
      poacher.stunReason === 'red' ? '¡Envuelto en red! · Policía' : 'Desactivado · Arrástralo';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(stunLabel, 1, -77);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillText(stunLabel, 0, -78);
  } else {
    if (poacher.state === 'aiming') {
      const progress = 1 - Math.max(0, poacher.timer) / poacher.aimDuration;
      ctx.strokeStyle = progress > 0.72 ? '#fef08a' : '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, -14, 40, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
    }
    if (isRangerClose) {
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText('Desactivar (R)', 1, -66);
      ctx.fillStyle = '#fde047';
      ctx.fillText('Desactivar (R)', 0, -67);
    }
  }

  // Archetype label for active special poachers
  if (!isCaptured && poacher.state !== 'stunned' && poacher.archetype !== 'sniper') {
    ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const label = poacher.archetype === 'spread' ? 'Escopeta' : 'Acechador';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.fillText(label, 1, 39);
    ctx.fillStyle = poacher.archetype === 'spread' ? '#fdba74' : '#e9d5ff';
    ctx.fillText(label, 0, 38);
  }

  ctx.restore();
}

export function drawRanger(ctx: CanvasRenderingContext2D, ranger: RangerPlayer, nowMs: number) {
  ctx.save();

  if (ranger.whistlePulseTimer > 0) {
    const t = 1 - ranger.whistlePulseTimer / 0.45;
    ctx.strokeStyle = `rgba(251, 191, 36, ${1 - t})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(ranger.x, ranger.y, 40 + t * 280, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (ranger.pepperSprayTimer > 0) {
    const progress = 1 - ranger.pepperSprayTimer / 0.35;
    const alpha = Math.max(0, (1 - progress) * 0.45);
    const radius = 50 + progress * 195;
    ctx.save();
    ctx.translate(ranger.x, ranger.y - 8);
    ctx.rotate(ranger.pepperSprayAngle);
    const grad = ctx.createRadialGradient(20, 0, 8, 20, 0, radius);
    grad.addColorStop(0, `rgba(251, 146, 60, ${alpha})`);
    grad.addColorStop(0.6, `rgba(245, 158, 11, ${alpha * 0.65})`);
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.arc(16, 0, radius, -0.56, 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(ranger.x, ranger.y);

  // Warm golden hero aura
  const heroAura = ctx.createRadialGradient(0, 16, 4, 0, 16, 42);
  heroAura.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
  heroAura.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = heroAura;
  ctx.beginPath();
  ctx.ellipse(0, 20, 42, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dash or speed boost visual ring
  if (ranger.dashTimer > 0) {
    ctx.fillStyle = 'rgba(52, 211, 153, 0.48)';
    ctx.beginPath();
    ctx.arc(-ranger.dashDirX * 22, -ranger.dashDirY * 22, 26, 0, Math.PI * 2);
    ctx.fill();
  } else if (ranger.speedBoostTimer > 0) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 16, 30 + Math.sin(nowMs * 0.014) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Contact shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 26, 23, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = ranger.isMoving ? Math.abs(Math.sin(ranger.stridePhase)) * 4 : Math.sin(nowMs * 0.004) * 1.5;
  const tilt = ranger.isMoving ? Math.sin(ranger.stridePhase) * 0.045 : 0;

  ctx.save();
  ctx.translate(0, -bob);
  ctx.rotate(tilt);

  const sprite = getCachedSprite('ranger');
  // Ranger artwork faces LEFT by default; flip horizontally when facing RIGHT
  if (ranger.facingRight) ctx.scale(-1, 1);

  if (sprite) {
    const targetH = 96;
    const drawW = (sprite.width / sprite.height) * targetH;
    ctx.drawImage(sprite.canvas, -drawW / 2, -targetH + 28, drawW, targetH);
  } else {
    ctx.fillStyle = '#4d7c0f';
    roundRectPath(ctx, -16, -24, 32, 38, 10);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -34, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Always-ready energy Shield Barrier arc in front of aimAngle
  const arcHalf =
    ranger.dashTimer > 0
      ? Math.PI * 0.96
      : ranger.wideShieldTimer > 0
        ? Math.PI * 0.62
        : Math.PI * 0.46;
  const shieldDist = ranger.dashTimer > 0 ? 52 : 44;
  const isParryBurst = ranger.dashTimer > 0 || nowMs - ranger.shieldActivatedAt < 280;

  ctx.save();
  ctx.translate(0, -8 - bob * 0.4);
  ctx.rotate(ranger.aimAngle);

  ctx.strokeStyle = isParryBurst ? 'rgba(253, 224, 71, 0.58)' : 'rgba(52, 211, 153, 0.32)';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, shieldDist, -arcHalf, arcHalf);
  ctx.stroke();

  ctx.strokeStyle = isParryBurst ? '#fde047' : '#f59e0b';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(0, 0, shieldDist, -arcHalf * 0.74, arcHalf * 0.74);
  ctx.stroke();

  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, shieldDist + 2, -arcHalf * 0.55, arcHalf * 0.55);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

export function drawBullet(ctx: CanvasRenderingContext2D, bullet: BulletEntity) {
  const isRubber = bullet.nonLethalKind === 'rubber';
  const isNet = bullet.nonLethalKind === 'net';
  ctx.save();
  if (bullet.trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(bullet.trail[0].x, bullet.trail[0].y);
    for (let i = 1; i < bullet.trail.length; i++) {
      ctx.lineTo(bullet.trail[i].x, bullet.trail[i].y);
    }
    ctx.lineTo(bullet.x, bullet.y);
    ctx.strokeStyle = isNet
      ? 'rgba(52, 211, 153, 0.55)'
      : isRubber
        ? 'rgba(56, 189, 248, 0.72)'
        : bullet.reflected
          ? 'rgba(52, 211, 153, 0.65)'
          : 'rgba(248, 113, 113, 0.65)';
    ctx.lineWidth = isNet ? 6 : bullet.radius * 1.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  if (isNet) {
    const netR = bullet.radius;
    const spin = bullet.id * 0.7 + (bullet.x + bullet.y) * 0.02;
    ctx.translate(bullet.x, bullet.y);
    ctx.rotate(spin);

    ctx.fillStyle = 'rgba(52, 211, 153, 0.24)';
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, netR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crossed net mesh lines
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 1.4;
    for (let d = -netR + 5; d <= netR - 5; d += 7) {
      const span = Math.sqrt(Math.max(0, netR * netR - d * d));
      ctx.beginPath();
      ctx.moveTo(d, -span);
      ctx.lineTo(d, span);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-span, d);
      ctx.lineTo(span, d);
      ctx.stroke();
    }

    // 4 weighted net corner knots
    ctx.fillStyle = '#fbbf24';
    [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((ang) => {
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * netR, Math.sin(ang) * netR, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    return;
  }

  ctx.fillStyle = isRubber ? '#bae6fd' : bullet.reflected ? '#6ee7b7' : '#fef08a';
  ctx.strokeStyle = isRubber ? '#0284c7' : bullet.reflected ? '#10b981' : '#ef4444';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawParticlesAndTexts(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  shockwaves: ShockwaveRing[],
  texts: FloatingText[]
) {
  for (const sw of shockwaves) {
    const progress = 1 - sw.life / sw.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 4 * (1 - progress * 0.6);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius + progress * sw.maxRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const t of texts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
    ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText(t.text, t.x + 1, t.y + 1);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
    ctx.restore();
  }
}

export function drawOffscreenIndicators(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  cam: CameraView,
  animals: AnimalEntity[],
  poachers: PoacherEntity[],
  followingCount: number,
  escortedAggressorsCount = 0
) {
  const margin = 24;

  const drawPin = (worldX: number, worldY: number, color: string, label: string, pulse = false) => {
    const sx = (worldX - cam.x) * cam.zoom;
    const sy = (worldY - cam.y) * cam.zoom;
    if (sx >= 16 && sx <= viewW - 16 && sy >= 16 && sy <= viewH - 16) return;

    const cx = viewW / 2;
    const cy = viewH / 2;
    const angle = Math.atan2(sy - cy, sx - cx);
    const maxX = viewW / 2 - margin;
    const maxY = viewH / 2 - margin;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const scaleX = Math.abs(cos) > 0.001 ? maxX / Math.abs(cos) : Infinity;
    const scaleY = Math.abs(sin) > 0.001 ? maxY / Math.abs(sin) : Infinity;
    const dist = Math.min(scaleX, scaleY);
    const px = cx + cos * dist;
    const py = cy + sin * dist;

    ctx.save();
    ctx.translate(px, py);
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-8, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (label) {
      ctx.font = pulse ? '800 11px "Plus Jakarta Sans", sans-serif' : '700 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.85)';
      ctx.fillText(label, 1, 18);
      ctx.fillStyle = color;
      ctx.fillText(label, 0, 17);
    }
    ctx.restore();
  };

  if (followingCount > 0) {
    drawPin(SANCTUARY_ZONE.x, SANCTUARY_ZONE.y, '#34d399', 'Refugio', true);
  }

  if (escortedAggressorsCount > 0) {
    drawPin(DETENTION_ZONE.x, DETENTION_ZONE.y, '#38bdf8', 'Puesto Policial', true);
  }

  for (const a of animals) {
    if (a.state === 'following' || a.state === 'entering_sanctuary') continue;
    const threatened = a.targetedByPoacherId !== null || a.trappedByTrapId !== null;
    drawPin(
      a.x,
      a.y,
      a.trappedByTrapId !== null ? '#fb923c' : threatened ? '#f87171' : '#fde047',
      a.trappedByTrapId !== null ? '¡Trampa!' : threatened ? '¡Peligro!' : '',
      threatened
    );
  }

  for (const p of poachers) {
    if (p.state === 'aiming') {
      drawPin(p.x, p.y, '#ef4444', '', false);
    }
  }
}

export function drawWaveBanner(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  wave: number,
  biomeName: string,
  targetRescues: number,
  maxTraps: number,
  bannerTimer: number
) {
  if (bannerTimer <= 0) return;
  const alpha = Math.min(1, bannerTimer / 0.45) * Math.min(1, (2.6 - bannerTimer) / 0.25 + 0.15);
  const clampedAlpha = Math.max(0, Math.min(1, alpha));

  ctx.save();
  ctx.globalAlpha = clampedAlpha;
  const boxW = Math.min(viewW - 32, 430);
  const boxH = 58;
  const bx = (viewW - boxW) / 2;
  const by = 14;

  ctx.fillStyle = 'rgba(13, 31, 24, 0.88)';
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, bx, by, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '700 15px "Cinzel Decorative", "Playfair Display", Georgia, serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(`Salvataje ${wave} · ${biomeName}`, viewW / 2, by + 24);

  ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#d1fae5';
  const sub =
    maxTraps > 0
      ? `Meta: ${targetRescues} animalitos · Desarma trampas acercándote`
      : `Meta: ${targetRescues} animalitos al refugio`;
  ctx.fillText(sub, viewW / 2, by + 44);
  ctx.restore();
}
