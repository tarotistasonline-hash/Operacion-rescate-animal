import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

interface VisitStore {
  totalExternalVisits: number;
  countedVisitorIds: string[];
  countries: Record<string, number>;
  visitorCountries: Record<string, string>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const VISITS_FILE = path.resolve(DATA_DIR, 'visits.json');
const MAX_STORED_VISITOR_IDS = 10000;

const COUNTRY_CODE_NAMES: Record<string, string> = {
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

const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  'America/Argentina/Buenos_Aires': 'Argentina',
  'America/Argentina/Cordoba': 'Argentina',
  'America/Argentina/Mendoza': 'Argentina',
  'America/Argentina/Rosario': 'Argentina',
  'America/Buenos_Aires': 'Argentina',
  'America/La_Paz': 'Bolivia',
  'America/Sao_Paulo': 'Brasil',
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

function ensureSafeStoragePath(): void {
  if (!VISITS_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ruta de almacenamiento fuera del directorio permitido');
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createEmptyStore(): VisitStore {
  return {
    totalExternalVisits: 0,
    countedVisitorIds: [],
    countries: {},
    visitorCountries: {},
  };
}

function readVisitsStore(): VisitStore {
  ensureSafeStoragePath();
  if (!fs.existsSync(VISITS_FILE)) {
    return createEmptyStore();
  }
  try {
    const raw = fs.readFileSync(VISITS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<VisitStore>;
    return {
      totalExternalVisits:
        typeof parsed.totalExternalVisits === 'number' && parsed.totalExternalVisits >= 0
          ? Math.floor(parsed.totalExternalVisits)
          : 0,
      countedVisitorIds: Array.isArray(parsed.countedVisitorIds)
        ? parsed.countedVisitorIds.filter((id): id is string => typeof id === 'string')
        : [],
      countries:
        parsed.countries && typeof parsed.countries === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.countries).filter(
                ([k, v]) => typeof k === 'string' && typeof v === 'number' && v > 0
              )
            )
          : {},
      visitorCountries:
        parsed.visitorCountries && typeof parsed.visitorCountries === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.visitorCountries).filter(
                ([k, v]) => typeof k === 'string' && typeof v === 'string'
              )
            )
          : {},
    };
  } catch {
    return createEmptyStore();
  }
}

function writeVisitsStore(store: VisitStore): void {
  ensureSafeStoragePath();
  const tempFile = path.resolve(DATA_DIR, `visits.${process.pid}.tmp`);
  if (!tempFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Ruta temporal inválida');
  }
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempFile, VISITS_FILE);
}

function formatSummary(store: VisitStore) {
  const countriesList = Object.entries(store.countries)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));

  return {
    totalExternalVisits: store.totalExternalVisits,
    countriesCount: countriesList.length,
    countries: countriesList,
  };
}

function resolveCountryFromRequest(
  req: Request,
  clientTimeZone?: string,
  clientLanguage?: string
): string {
  const headerCandidates = [
    req.headers['x-appengine-country'],
    req.headers['cf-ipcountry'],
    req.headers['x-country-code'],
  ];

  for (const rawHeader of headerCandidates) {
    if (typeof rawHeader === 'string') {
      const code = rawHeader.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(code) && code !== 'XX' && code !== 'ZZ') {
        return COUNTRY_CODE_NAMES[code] || `País (${code})`;
      }
    }
  }

  if (typeof clientTimeZone === 'string' && clientTimeZone.length <= 64) {
    const cleanTz = clientTimeZone.trim();
    if (TIMEZONE_TO_COUNTRY[cleanTz]) {
      return TIMEZONE_TO_COUNTRY[cleanTz];
    }
    if (cleanTz.startsWith('America/Argentina/')) {
      return 'Argentina';
    }
  }

  const langSources = [
    typeof clientLanguage === 'string' ? clientLanguage : '',
    typeof req.headers['accept-language'] === 'string' ? req.headers['accept-language'] : '',
  ];

  for (const src of langSources) {
    const match = src.match(/[a-z]{2,3}-([A-Z]{2})/);
    if (match && match[1]) {
      const code = match[1].toUpperCase();
      if (COUNTRY_CODE_NAMES[code]) {
        return COUNTRY_CODE_NAMES[code];
      }
    }
  }

  return 'Visitante internacional';
}

function isValidVisitorId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{8,80}$/.test(value);
}

const PAYPAL_ALLOWED_HOSTS = ['paypal.com', 'paypal.me'];
const MERCADOPAGO_ALLOWED_HOSTS = [
  'mercadopago.com',
  'mercadopago.com.ar',
  'mercadopago.com.mx',
  'mercadopago.cl',
  'mercadopago.com.co',
  'mercadopago.com.pe',
  'mercadopago.com.uy',
  'mercadopago.com.br',
  'mpago.la',
];

function sanitizeDonationUrl(rawUrl: string | undefined, allowedHosts: string[]): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    const isAllowed = allowedHosts.some((h) => host === h || host.endsWith('.' + h));
    return isAllowed ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sanitizeAlias(rawAlias: string | undefined): string | null {
  if (!rawAlias) return null;
  const trimmed = rawAlias.trim();
  if (!trimmed) return null;
  return /^[a-zA-Z0-9._-]{3,60}$/.test(trimmed) ? trimmed : null;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '8kb' }));

  app.get('/api/donation-links', (_req: Request, res: Response) => {
    res.json({
      paypalUrl: sanitizeDonationUrl(process.env.PAYPAL_DONATE_URL, PAYPAL_ALLOWED_HOSTS),
      mercadoPagoUrl: sanitizeDonationUrl(
        process.env.MERCADOPAGO_DONATE_URL,
        MERCADOPAGO_ALLOWED_HOSTS
      ),
      mercadoPagoAlias: sanitizeAlias(process.env.MERCADOPAGO_ALIAS),
    });
  });

  app.get('/api/visits', (_req: Request, res: Response) => {
    const store = readVisitsStore();
    res.json(formatSummary(store));
  });

  app.post('/api/visits', (req: Request, res: Response) => {
    const body = req.body as {
      visitorId?: unknown;
      isCreator?: unknown;
      timeZone?: unknown;
      language?: unknown;
    };

    if (!isValidVisitorId(body?.visitorId) || typeof body?.isCreator !== 'boolean') {
      res.status(400).json({ error: 'Datos de visita inválidos' });
      return;
    }

    const store = readVisitsStore();
    const visitorId = body.visitorId;
    const isCreator = body.isCreator;

    if (isCreator) {
      res.json({
        ...formatSummary(store),
        recorded: false,
        reason: 'creator_excluded',
      });
      return;
    }

    if (store.countedVisitorIds.includes(visitorId)) {
      res.json({
        ...formatSummary(store),
        recorded: false,
        reason: 'already_counted',
      });
      return;
    }

    const timeZone = typeof body.timeZone === 'string' ? body.timeZone : undefined;
    const language = typeof body.language === 'string' ? body.language : undefined;
    const country = resolveCountryFromRequest(req, timeZone, language);

    store.totalExternalVisits += 1;
    store.countedVisitorIds.push(visitorId);
    if (store.countedVisitorIds.length > MAX_STORED_VISITOR_IDS) {
      store.countedVisitorIds = store.countedVisitorIds.slice(-MAX_STORED_VISITOR_IDS);
    }
    store.countries[country] = (store.countries[country] || 0) + 1;
    store.visitorCountries[visitorId] = country;

    writeVisitsStore(store);

    res.json({
      ...formatSummary(store),
      recorded: true,
      detectedCountry: country,
    });
  });

  app.post('/api/visits/exclude-self', (req: Request, res: Response) => {
    const body = req.body as { visitorId?: unknown };
    if (!isValidVisitorId(body?.visitorId)) {
      res.status(400).json({ error: 'Identificador inválido' });
      return;
    }

    const store = readVisitsStore();
    const visitorId = body.visitorId;
    const idx = store.countedVisitorIds.indexOf(visitorId);

    if (idx !== -1) {
      store.countedVisitorIds.splice(idx, 1);
      store.totalExternalVisits = Math.max(0, store.totalExternalVisits - 1);
      const prevCountry = store.visitorCountries[visitorId];
      if (prevCountry && store.countries[prevCountry]) {
        const nextCount = store.countries[prevCountry] - 1;
        if (nextCount <= 0) {
          delete store.countries[prevCountry];
        } else {
          store.countries[prevCountry] = nextCount;
        }
      }
      delete store.visitorCountries[visitorId];
      writeVisitsStore(store);
    }

    res.json({
      ...formatSummary(store),
      excluded: true,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Salvando animalitos server listening on port ${port}`);
  });
}

void startServer();
