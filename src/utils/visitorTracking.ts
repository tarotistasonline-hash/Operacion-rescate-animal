import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';

export const CREATOR_STORAGE_KEY = 'salvando_animalitos_is_creator_v2';
export const CREATOR_ACCESS_STORAGE_KEY = 'salvando_animalitos_creator_access_v1';
export const VISITOR_ID_STORAGE_KEY = 'salvando_animalitos_visitor_id_v1';

const VISITS_COLLECTION = 'visits';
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

export function getOrCreateVisitorId(): string {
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

function fallbackCountryFromClient(timeZone: string, language: string): string {
  if (timeZone.startsWith('America/Argentina/')) return 'Argentina';
  if (timeZone === 'Europe/Madrid' || timeZone === 'Atlantic/Canary') return 'España';
  if (timeZone === 'America/Mexico_City') return 'México';
  if (timeZone === 'America/Bogota') return 'Colombia';
  if (timeZone === 'America/Santiago') return 'Chile';
  if (timeZone === 'America/Lima') return 'Perú';
  if (timeZone === 'America/Montevideo') return 'Uruguay';

  const langUpper = language.toUpperCase();
  if (langUpper.endsWith('-AR')) return 'Argentina';
  if (langUpper.endsWith('-ES')) return 'España';
  if (langUpper.endsWith('-MX')) return 'México';
  if (langUpper.endsWith('-CO')) return 'Colombia';
  if (langUpper.endsWith('-CL')) return 'Chile';
  if (langUpper.endsWith('-PE')) return 'Perú';
  if (langUpper.endsWith('-UY')) return 'Uruguay';
  if (langUpper.endsWith('-US')) return 'Estados Unidos';
  return 'Visitante internacional';
}

async function resolveClientCountry(): Promise<string> {
  let timeZone = '';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    timeZone = '';
  }
  const language = typeof navigator !== 'undefined' ? navigator.language || '' : '';

  try {
    const res = await fetch('/api/geo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeZone, language }),
    });
    if (res.ok) {
      const json = (await res.json()) as { country?: unknown };
      if (typeof json.country === 'string' && json.country.trim().length > 0) {
        return json.country.trim().slice(0, 60);
      }
    }
  } catch {
    // Fall back to local timezone/language detection if /api/geo is unavailable
  }

  return fallbackCountryFromClient(timeZone, language).slice(0, 60);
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

  const visitorId = getOrCreateVisitorId();
  const visitPath = `${VISITS_COLLECTION}/${visitorId}`;
  const visitRef = doc(db, VISITS_COLLECTION, visitorId);
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);

  let alreadyCounted = false;
  try {
    const existingVisit = await getDoc(visitRef);
    alreadyCounted = existingVisit.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, visitPath);
  }

  if (alreadyCounted) {
    return getVisitStats();
  }

  const country = await resolveClientCountry();

  try {
    return await runTransaction(db, async (transaction) => {
      const visitSnap = await transaction.get(visitRef);
      const statsSnap = await transaction.get(statsRef);

      if (visitSnap.exists()) {
        return statsSnap.exists()
          ? formatVisitStats(statsSnap.data() as Record<string, unknown>)
          : createEmptyStats();
      }

      const prevData = statsSnap.exists()
        ? (statsSnap.data() as Record<string, unknown>)
        : undefined;
      const prevTotal =
        prevData && typeof prevData.totalExternalVisits === 'number' && prevData.totalExternalVisits >= 0
          ? Math.floor(prevData.totalExternalVisits)
          : 0;
      const nextCountries = sanitizeCountriesMap(prevData?.countries);

      if (Object.keys(nextCountries).length < 200 || country in nextCountries) {
        nextCountries[country] = (nextCountries[country] || 0) + 1;
      }

      const nextTotal = prevTotal + 1;

      transaction.set(visitRef, {
        country,
        createdAt: serverTimestamp(),
      });

      if (statsSnap.exists()) {
        transaction.update(statsRef, {
          totalExternalVisits: nextTotal,
          countries: nextCountries,
          lastVisitorId: visitorId,
          updatedAt: serverTimestamp(),
        });
      } else {
        transaction.set(statsRef, {
          totalExternalVisits: 1,
          countries: nextCountries,
          lastVisitorId: visitorId,
          updatedAt: serverTimestamp(),
        });
      }

      return formatVisitStats({
        totalExternalVisits: nextTotal,
        countries: nextCountries,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, visitPath);
  }
}

export async function excludeSelfFromVisits(): Promise<VisitStatsResponse> {
  const visitorId = getOrCreateVisitorId();
  const visitPath = `${VISITS_COLLECTION}/${visitorId}`;
  const visitRef = doc(db, VISITS_COLLECTION, visitorId);
  const statsRef = doc(db, STATS_COLLECTION, STATS_DOC_ID);

  let hasVisitDoc = false;
  try {
    const snap = await getDoc(visitRef);
    hasVisitDoc = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, visitPath);
  }

  if (!hasVisitDoc) {
    return getVisitStats();
  }

  try {
    return await runTransaction(db, async (transaction) => {
      const visitSnap = await transaction.get(visitRef);
      const statsSnap = await transaction.get(statsRef);

      if (!visitSnap.exists() || !statsSnap.exists()) {
        return statsSnap.exists()
          ? formatVisitStats(statsSnap.data() as Record<string, unknown>)
          : createEmptyStats();
      }

      const visitData = visitSnap.data() as Record<string, unknown>;
      const statsData = statsSnap.data() as Record<string, unknown>;
      const visitCountry =
        typeof visitData.country === 'string' ? visitData.country.trim() : '';

      const prevTotal =
        typeof statsData.totalExternalVisits === 'number' && statsData.totalExternalVisits > 0
          ? Math.floor(statsData.totalExternalVisits)
          : 0;
      const nextTotal = Math.max(0, prevTotal - 1);
      const nextCountries = sanitizeCountriesMap(statsData.countries);

      if (visitCountry && nextCountries[visitCountry]) {
        const decremented = nextCountries[visitCountry] - 1;
        if (decremented <= 0) {
          delete nextCountries[visitCountry];
        } else {
          nextCountries[visitCountry] = decremented;
        }
      }

      transaction.delete(visitRef);
      transaction.update(statsRef, {
        totalExternalVisits: nextTotal,
        countries: nextCountries,
        lastVisitorId: visitorId,
        updatedAt: serverTimestamp(),
      });

      return formatVisitStats({
        totalExternalVisits: nextTotal,
        countries: nextCountries,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, visitPath);
  }
}
