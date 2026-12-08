import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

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

  app.get('/api/geo', (req: Request, res: Response) => {
    res.json({ country: resolveCountryFromRequest(req) });
  });

  app.post('/api/geo', (req: Request, res: Response) => {
    const body = req.body as {
      timeZone?: unknown;
      language?: unknown;
    };
    const timeZone = typeof body?.timeZone === 'string' ? body.timeZone : undefined;
    const language = typeof body?.language === 'string' ? body.language : undefined;
    res.json({ country: resolveCountryFromRequest(req, timeZone, language) });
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
