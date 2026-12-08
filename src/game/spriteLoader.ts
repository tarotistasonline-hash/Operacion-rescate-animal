import rangerImg from '../assets/images/sprite_ranger_hero_1796601096823.jpg';
import poacherImg from '../assets/images/sprite_poacher_enemy_1796601097008.jpg';
import zorroImg from '../assets/images/sprite_fox_animal_1796601097998.jpg';
import jaguarImg from '../assets/images/sprite_jaguar_animal_1796601098830.jpg';
import osoAnteojosImg from '../assets/images/sprite_spectacled_bear_1796653379731.jpg';
import colibriImg from '../assets/images/sprite_emerald_hummingbird_1796653388430.jpg';
import pumaImg from '../assets/images/sprite_golden_puma_1796653380653.jpg';
import flamencoImg from '../assets/images/sprite_pink_flamingo_1796653387429.jpg';
import carpinchoImg from '../assets/images/sprite_capybara_animal_1796653381799.jpg';
import lechuzaImg from '../assets/images/sprite_valley_owl_1796653382752.jpg';

export type SpriteKey =
  | 'ranger'
  | 'poacher'
  | 'zorro'
  | 'jaguar'
  | 'oso_anteojos'
  | 'colibri'
  | 'puma'
  | 'flamenco'
  | 'carpincho'
  | 'lechuza';

export interface ProcessedSprite {
  canvas: HTMLCanvasElement;
  width: number;
  height: number;
}

const SPRITE_SOURCES: Record<SpriteKey, string> = {
  ranger: rangerImg,
  poacher: poacherImg,
  zorro: zorroImg,
  jaguar: jaguarImg,
  oso_anteojos: osoAnteojosImg,
  colibri: colibriImg,
  puma: pumaImg,
  flamenco: flamencoImg,
  carpincho: carpinchoImg,
  lechuza: lechuzaImg,
};

const spriteCache: Partial<Record<SpriteKey, ProcessedSprite>> = {};
const dataUrlCache: Partial<Record<SpriteKey, string>> = {};
let loadPromise: Promise<Partial<Record<SpriteKey, ProcessedSprite>>> | null = null;

function isNearWhiteBackground(r: number, g: number, b: number): boolean {
  const minC = Math.min(r, g, b);
  const maxC = Math.max(r, g, b);
  return minC >= 212 && maxC - minC <= 38;
}

function removeWhiteBackground(img: HTMLImageElement, maxDim = 320): ProcessedSprite {
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) {
    return { canvas: work, width: w, height: h };
  }

  wctx.drawImage(img, 0, 0, w, h);
  const imgData = wctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const total = w * h;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const enqueueIfBg = (idx: number) => {
    if (visited[idx]) return;
    const p = idx * 4;
    if (isNearWhiteBackground(data[p], data[p + 1], data[p + 2])) {
      visited[idx] = 1;
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueueIfBg(x);
    enqueueIfBg((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    enqueueIfBg(y * w);
    enqueueIfBg(y * w + (w - 1));
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) enqueueIfBg(idx - 1);
    if (x < w - 1) enqueueIfBg(idx + 1);
    if (y > 0) enqueueIfBg(idx - w);
    if (y < h - 1) enqueueIfBg(idx + w);
  }

  // Zero alpha for edge-connected background pixels
  for (let i = 0; i < total; i++) {
    if (bgMask[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Feather 1px border halo adjacent to transparent background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (bgMask[idx]) continue;

      const touchesBg =
        bgMask[idx - 1] || bgMask[idx + 1] || bgMask[idx - w] || bgMask[idx + w];
      if (!touchesBg) continue;

      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      if (minC >= 185 && maxC - minC <= 45) {
        const lum = (r + g + b) / 3;
        const fade = Math.max(0, Math.min(1, (242 - lum) / 57));
        data[p + 3] = Math.round(data[p + 3] * fade);
      }
    }
  }

  wctx.putImageData(imgData, 0, 0);

  // Tight bounding box trim
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { canvas: work, width: w, height: h };
  }

  const pad = 2;
  const cropX = Math.max(0, minX - pad);
  const cropY = Math.max(0, minY - pad);
  const cropW = Math.min(w - cropX, maxX - minX + 1 + pad * 2);
  const cropH = Math.min(h - cropY, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = cropW;
  trimmed.height = cropH;
  const tctx = trimmed.getContext('2d');
  if (tctx) {
    tctx.drawImage(work, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);
  }

  return { canvas: trimmed, width: cropW, height: cropH };
}

function loadSingleSprite(key: SpriteKey, src: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => {
      try {
        const processed = removeWhiteBackground(img, 320);
        spriteCache[key] = processed;
        dataUrlCache[key] = processed.canvas.toDataURL('image/png');
      } catch {
        // Fallback gracefully to vector shapes if canvas read fails
      }
      resolve();
    };
    img.onerror = () => resolve();
    img.src = src;
  });
}

export function loadAllSprites(): Promise<Partial<Record<SpriteKey, ProcessedSprite>>> {
  if (!loadPromise) {
    loadPromise = Promise.all(
      (Object.keys(SPRITE_SOURCES) as SpriteKey[]).map((key) =>
        loadSingleSprite(key, SPRITE_SOURCES[key])
      )
    ).then(() => spriteCache);
  }
  return loadPromise;
}

export function getCachedSprite(key: SpriteKey): ProcessedSprite | undefined {
  return spriteCache[key];
}

export function getCachedSpriteDataUrl(key: SpriteKey): string | undefined {
  return dataUrlCache[key];
}
