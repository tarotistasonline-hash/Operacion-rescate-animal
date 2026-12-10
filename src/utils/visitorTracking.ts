import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const CREATOR_STORAGE_KEY = 'salvando_animalitos_is_creator_v2';
export const CREATOR_ACCESS_STORAGE_KEY = 'salvando_animalitos_creator_access_v1';
export const VISITOR_ID_STORAGE_KEY = 'salvando_animalitos_visitor_id_v1';
export const VISITED_SESSION_KEY = 'salvando_animalitos_session_counted_v1';

const STATS_COLLECTION = 'stats';
const STATS_DOC_ID = 'visits';
const STATS_DOC_PATH = `${STATS_COLLECTION}/${STATS_DOC_ID}`;

export interface CountryStat {
  name: string;
  count: number;
}

export interface VisitStatsResponse {
  totalExternalVisits: number;
  countriesCount: number;
  countries: CountryStat[];
}

function createEmptyStats(): VisitStatsResponse {
  return {
    totalExternalVisits: 0,
    countriesCount: 0,
    countries: [],
  };
}

function sanitizeCountriesMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const clean: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (
      typeof key === 'string' &&
      key.trim().length > 0 &&
      key.trim().length <= 60 &&
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value > 0
    ) {
      clean[key.trim()] = Math.floor(value);
    }
  }
  return clean;
}

function formatVisitStats(data: Record<string, unknown> | undefined): VisitStatsResponse {
  if (!data) return createEmptyStats();
  const rawTotal = data.totalExternalVisits;
  const totalExternalVisits =
    typeof rawTotal === 'number' && Number.isFinite(rawTotal) && rawTotal >= 0
      ? Math.floor(rawTotal)
      : 0;

  const countriesMap = sanitizeCountriesMap(data.countries);
  const countries: CountryStat[] = Object.entries(countriesMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));

  return {
    totalExternalVisits,
    countriesCount: countries.length,
    countries,
  };
}

let inMemoryVisitorId: string | null = null;

export function getOrCreateVisitorId(): string {
  if (inMemoryVisitorId) {
    return inMemoryVisitorId;
  }
  try {
    const existing = window.localStorage.getItem(VISITOR_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) {
      inMemoryVisitorId = existing;
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `vis_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    window.localStorage.setItem(VISITOR_ID_STORAGE_KEY, generated);
    inMemoryVisitorId = generated;
    return generated;
  } catch {
    inMemoryVisitorId = `vis_fallback_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    return inMemoryVisitorId;
  }
}

export function detectCreatorAccess(): boolean {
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

export function detectInitialCreatorFlag(hasAccess: boolean): boolean {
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

const CLIENT_TIMEZONE_COUNTRY: Record<string, string> = {
  'America/Buenos_Aires': 'Argentina',
  'America/La_Paz': 'Bolivia',
  'America/Sao_Paulo': 'Brasil',
  'America/Fortaleza': 'Brasil',
  'America/Recife': 'Brasil',
  'America/Toronto': 'Canadá',
  'America/Vancouver': 'Canadá',
  'America/Santiago': 'Chile',
  'America/Bogota': 'Colombia',
  'America/Costa_Rica': 'Costa Rica',
  'America/Havana': 'Cuba',
  'America/Santo_Domingo': 'República Dominicana',
  'America/Guayaquil': 'Ecuador',
  'America/El_Salvador': 'El Salvador',
  'America/Guatemala': 'Guatemala',
  'America/Tegucigalpa': 'Honduras',
  'America/Mexico_City': 'México',
  'America/Cancun': 'México',
  'America/Monterrey': 'México',
  'America/Tijuana': 'México',
  'America/Managua': 'Nicaragua',
  'America/Panama': 'Panamá',
  'America/Lima': 'Perú',
  'America/Puerto_Rico': 'Puerto Rico',
  'America/Asuncion': 'Paraguay',
  'America/Montevideo': 'Uruguay',
  'America/Caracas': 'Venezuela',
  'America/New_York': 'Estados Unidos',
  'America/Chicago': 'Estados Unidos',
  'America/Denver': 'Estados Unidos',
  'America/Los_Angeles': 'Estados Unidos',
  'Europe/Madrid': 'España',
  'Atlantic/Canary': 'España',
  'Europe/Berlin': 'Alemania',
  'Europe/Paris': 'Francia',
  'Europe/Rome': 'Italia',
  'Europe/London': 'Reino Unido',
  'Europe/Lisbon': 'Portugal',
};

const CLIENT_COUNTRY_CODES: Record<string, string> = {
  AR: 'Argentina',
  BO: 'Bolivia',
  BR: 'Brasil',
  CA: 'Canadá',
  CL: 'Chile',
  CO: 'Colombia',
  CR: 'Costa Rica',
  CU: 'Cuba',
  DE: 'Alemania',
  DO: 'República Dominicana',
  EC: 'Ecuador',
  ES: 'España',
  FR: 'Francia',
  GB: 'Reino Unido',
  GT: 'Guatemala',
  HN: 'Honduras',
  IT: 'Italia',
  MX: 'México',
  NI: 'Nicaragua',
  PA: 'Panamá',
  PE: 'Perú',
  PR: 'Puerto Rico',
  PT: 'Portugal',
  PY: 'Paraguay',
  SV: 'El Salvador',
  US: 'Estados Unidos',
  UY: 'Uruguay',
  VE: 'Venezuela',
};

function fallbackCountryFromClient(timeZone: string, languages: string[]): string {
  if (timeZone.startsWith('America/Argentina/')) return 'Argentina';
  if (CLIENT_TIMEZONE_COUNTRY[timeZone]) return CLIENT_TIMEZONE_COUNTRY[timeZone];

  for (const lang of languages) {
    const match = lang.match(/[a-z]{2,3}-([A-Za-z]{2})/);
    if (match && match[1]) {
      const code = match[1].toUpperCase();
      if (CLIENT_COUNTRY_CODES[code]) {
        return CLIENT_COUNTRY_CODES[code];
      }
    }
  }
  return 'Argentina';
}

async function resolveClientCountry(): Promise<string> {
  let timeZone = '';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timeZone = '';
  }
  const languages =
    typeof navigator !== 'undefined'
      ? Array.isArray(navigator.languages) && navigator.languages.length > 0
        ? navigator.languages
        : navigator.language
          ? [navigator.language]
          : []
      : [];
  const primaryLanguage = languages[0] || '';

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller !== null
      ? window.setTimeout(() => {
          controller.abort();
        }, 1200)
      : null;

  try {
    const res = await fetch('/api/geo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeZone, language: primaryLanguage }),
      signal: controller?.signal,
    });
    if (res.ok) {
      const json = (await res.json()) as { country?: unknown };
      if (typeof json.country === 'string' && json.country.trim().length > 0) {
        return json.country.trim().slice(0, 60);
      }
    }
  } catch {
    // Fall back immediately
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
  }

  return fallbackCountryFromClient(timeZone, languages).slice(0, 60);
}

export async function getVisitStats(): Promise<VisitStatsResponse> {
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);
  try {
    const snap = await getDoc(statsRef);
    return snap.exists()
      ? formatVisitStats(snap.data() as Record<string, unknown>)
      : createEmptyStats();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, STATS_DOC_PATH);
  }
}

export function subscribeVisitStats(
  onStats: (stats: VisitStatsResponse) => void,
  onError?: (error: unknown) => void
): () => void {
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);
  return onSnapshot(
    statsRef,
    (snapshot) => {
      onStats(
        snapshot.exists()
          ? formatVisitStats(snapshot.data() as Record<string, unknown>)
          : createEmptyStats()
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, STATS_DOC_PATH);
      } catch (handledError) {
        if (onError) {
          onError(handledError);
        }
      }
    }
  );
}

export async function registerVisit(isCreator: boolean): Promise<VisitStatsResponse> {
  if (isCreator) {
    return getVisitStats();
  }

  try {
    const alreadyCountedInSession =
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(VISITED_SESSION_KEY) === 'true';

    if (alreadyCountedInSession) {
      return getVisitStats();
    }
  } catch {
    // Ignore sessionStorage error
  }

  const country = await resolveClientCountry();
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);

  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) {
      const initialCountries: Record<string, number> = { [country]: 1 };
      await setDoc(statsRef, {
        totalExternalVisits: 1,
        countries: initialCountries,
        lastVisitorId: getOrCreateVisitorId(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data() as Record<string, unknown>;
      const currentTotal =
        typeof data.totalExternalVisits === 'number' && data.totalExternalVisits >= 0
          ? Math.floor(data.totalExternalVisits)
          : 0;
      const countries = sanitizeCountriesMap(data.countries);
      countries[country] = (countries[country] || 0) + 1;

      await updateDoc(statsRef, {
        totalExternalVisits: currentTotal + 1,
        countries,
        lastVisitorId: getOrCreateVisitorId(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(VISITED_SESSION_KEY, 'true');
      }
    } catch {
      // Ignore
    }

    return getVisitStats();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, STATS_DOC_PATH);
  }
}

export async function excludeSelfFromVisits(): Promise<VisitStatsResponse> {
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);
  try {
    const snap = await getDoc(statsRef);
    if (!snap.exists()) return createEmptyStats();
    const data = snap.data() as Record<string, unknown>;
    const currentTotal =
      typeof data.totalExternalVisits === 'number' && data.totalExternalVisits > 0
        ? Math.floor(data.totalExternalVisits)
        : 0;
    const nextTotal = Math.max(0, currentTotal - 1);
    await updateDoc(statsRef, {
      totalExternalVisits: nextTotal,
      updatedAt: serverTimestamp(),
    });
    return getVisitStats();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, STATS_DOC_PATH);
  }
}
