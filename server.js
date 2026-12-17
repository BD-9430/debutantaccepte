import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { countOffers, deleteOffersByIds, getOffersUpdatedAt, insertOffers, listCachedOffers, markOffersStillPublished, searchOffers } from './db.js';
import {
  CONTRACT_OPTIONS,
  hoursToHhmm,
  parseCsvParam,
  parseOptionalNumber
} from './filters.js';
import { classifyOfferCheck, isOfferOlderThanOneMonth, planFreshness } from './freshness.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const [key, ...values] = trimmed.split('=');
    const val = values.join('=').trim().replace(/^["'](.*)["']$/, '$1');
    if (key && !process.env[key.trim()]) {
      process.env[key.trim()] = val;
    }
  }
}
loadEnv();

const PORT = parseInt(process.env.PORT || process.env.SERVER_PORT || '3500', 10);
const HOST = process.env.HOST || '0.0.0.0';
const CLIENT_ID = process.env.FT_CLIENT_ID || '';
const CLIENT_SECRET = process.env.FT_CLIENT_SECRET || '';
const MAINTENANCE_MODE = process.env.MAINTENANCE_MODE === 'true';
const MAINTENANCE_MESSAGE = process.env.MAINTENANCE_MESSAGE
  || 'L’API France Travail est temporairement suspendue. Les offres affichées proviennent du cache local.';

let cachedToken = null;
let tokenExpiresAt = 0;

async function getAccessToken() {
  if (MAINTENANCE_MODE) return null;
  if (!CLIENT_ID || !CLIENT_SECRET) return null;

  const now = Date.now();
  if (cachedToken && tokenExpiresAt > now + 60000) {
    return cachedToken;
  }

  const tokenUrl = 'https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=/partenaire';
  const bodyParams = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    scope: 'api_offresdemploiv2 o2dsoffre'
  });

  try {
    const res = await fetch(tokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: bodyParams.toString()
    });

    if (!res.ok) {
      console.error('Erreur authentification France Travail:', res.status);
      return null;
    }

    const data = await res.json();
    cachedToken = data.access_token;
    tokenExpiresAt = now + (data.expires_in ? data.expires_in * 1000 : 1400 * 1000);
    return cachedToken;
  } catch (err) {
    console.error('Exception réseau token OAuth2:', err.message);
    return null;
  }
}

const REGIONS_MAP = {
  'ile-de-france': '11', 'ile de france': '11', 'idf': '11', 'paris': '11',
  'centre-val de loire': '24', 'centre val de loire': '24', 'centre': '24',
  'bourgogne-franche-comte': '27', 'bourgogne franche comte': '27', 'bourgogne': '27', 'franche-comte': '27',
  'normandie': '28',
  'hauts-de-france': '32', 'hauts de france': '32',
  'grand est': '44', 'alsace': '44', 'lorraine': '44', 'champagne': '44',
  'pays de la loire': '52',
  'bretagne': '53',
  'nouvelle-aquitaine': '75', 'nouvelle aquitaine': '75', 'aquitaine': '75',
  'occitanie': '76', 'midi-pyrenees': '76', 'languedoc': '76',
  'auvergne-rhone-alpes': '84', 'auvergne rhone alpes': '84', 'ara': '84', 'rhone-alpes': '84',
  'provence-alpes-cote d\'azur': '93', 'provence alpes cote d azur': '93', 'paca': '93',
  'corse': '94',
  'guadeloupe': '01', 'martinique': '02', 'guyane': '03', 'la reunion': '04', 'reunion': '04', 'mayotte': '06'
};

const DEPARTEMENTS_MAP = {
  'ain': '01', 'aisne': '02', 'allier': '03', 'alpes-de-haute-provence': '04', 'hautes-alpes': '05',
  'alpes-maritimes': '06', 'ardeche': '07', 'ardennes': '08', 'ariege': '09', 'aube': '10',
  'aude': '11', 'aveyron': '12', 'bouches-du-rhone': '13', 'calvados': '14', 'cantal': '15',
  'charente': '16', 'charente-maritime': '17', 'cher': '18', 'correze': '19', 'cote-d\'or': '21',
  'cotes-d\'armor': '22', 'creuse': '23', 'dordogne': '24', 'doubs': '25', 'drome': '26',
  'eure': '27', 'eure-et-loir': '28', 'finistere': '29', 'corse-du-sud': '2A', 'haute-corse': '2B',
  'gard': '30', 'haute-garonne': '31', 'gers': '32', 'gironde': '33', 'herault': '34',
  'ille-et-vilaine': '35', 'indre': '36', 'indre-et-loire': '37', 'isere': '38', 'jura': '39',
  'landes': '40', 'loir-et-cher': '41', 'loire': '42', 'haute-loire': '43', 'loire-atlantique': '44',
  'loiret': '45', 'lot': '46', 'lot-et-garonne': '47', 'lozere': '48', 'maine-et-loire': '49',
  'manche': '50', 'marne': '51', 'haute-marne': '52', 'mayenne': '53', 'meurthe-et-moselle': '54',
  'meuse': '55', 'morbihan': '56', 'moselle': '57', 'nievre': '58', 'nord': '59',
  'oise': '60', 'orne': '61', 'pas-de-calais': '62', 'puy-de-dome': '63', 'pyrenees-atlantiques': '64',
  'hautes-pyrenees': '65', 'pyrenees-orientales': '66', 'bas-rhin': '67', 'haut-rhin': '68', 'rhone': '69',
  'haute-saone': '70', 'saone-et-loire': '71', 'sarthe': '72', 'savoie': '73', 'haute-savoie': '74',
  'paris': '75', 'seine-maritime': '76', 'seine-et-marne': '77', 'yvelines': '78', 'deux-sevres': '79',
  'somme': '80', 'tarn': '81', 'tarn-et-garonne': '82', 'var': '83', 'vaucluse': '84',
  'vendee': '85', 'vienne': '86', 'haute-vienne': '87', 'vosges': '88', 'yonne': '89',
  'territoire de belfort': '90', 'essonne': '91', 'hauts-de-seine': '92', 'seine-saint-denis': '93',
  'val-de-marne': '94', 'val-d\'oise': '95'
};

function normalizeString(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function clampString(value, maxLen = 120) {
  return String(value || '').trim().slice(0, maxLen);
}

async function resolveLocation(rawLocation) {
  if (!rawLocation) return null;
  const input = clampString(rawLocation, 80);
  const normalized = normalizeString(input);

  if (/^\d{2}$|^2[ab]$|^\d{3}$/i.test(input)) {
    return { type: 'departement', value: input.toUpperCase(), label: `Département ${input.toUpperCase()}` };
  }

  if (REGIONS_MAP[normalized]) {
    return { type: 'region', value: REGIONS_MAP[normalized], label: `Région ${input}` };
  }

  if (DEPARTEMENTS_MAP[normalized]) {
    return { type: 'departement', value: DEPARTEMENTS_MAP[normalized], label: `Département ${input}` };
  }

  if (/^\d{5}$/.test(input)) {
    try {
      const geoUrl = `https://geo.api.gouv.fr/communes?codePostal=${input}&fields=nom,code,codeDepartement,centre,codesPostaux&limit=1`;
      const res = await fetch(geoUrl);
      if (res.ok) {
        const data = await res.json();
        if (data?.length) {
          return {
            type: 'commune',
            value: data[0].code,
            nom: data[0].nom,
            dept: data[0].codeDepartement,
            lat: data[0].centre?.coordinates ? data[0].centre.coordinates[1] : null,
            lon: data[0].centre?.coordinates ? data[0].centre.coordinates[0] : null,
            label: `${data[0].nom} (${input})`
          };
        }
      }
    } catch (e) {
      console.warn('Erreur geo.api.gouv.fr (code postal):', e.message);
    }
  }

  try {
    const geoUrl = `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(input)}&boost=population&limit=1&fields=nom,code,codeDepartement,centre,codesPostaux`;
    const res = await fetch(geoUrl);
    if (res.ok) {
      const data = await res.json();
      if (data?.length) {
        return {
          type: 'commune',
          value: data[0].code,
          nom: data[0].nom,
          dept: data[0].codeDepartement,
          codePostal: data[0].codesPostaux ? data[0].codesPostaux[0] : '',
          lat: data[0].centre?.coordinates ? data[0].centre.coordinates[1] : null,
          lon: data[0].centre?.coordinates ? data[0].centre.coordinates[0] : null,
          label: `${data[0].nom} (${data[0].codeDepartement})`
        };
      }
    }
  } catch (e) {
    console.warn('Erreur geo.api.gouv.fr (nom de ville):', e.message);
  }

  return { type: 'motsCles', value: input, label: input };
}

function parseSearchFilters(queryParams) {
  const typeContrats = parseCsvParam(queryParams.get('typeContrat'));
  const validContracts = new Set(CONTRACT_OPTIONS.map((c) => c.value));
  const safeContracts = typeContrats.filter((code) => validContracts.has(code));

  const dureeHebdoValues = parseCsvParam(queryParams.get('dureeHebdo'))
    .filter((v) => ['any', '1', '2'].includes(v));

  const distanceRaw = queryParams.get('distance') || '10';
  const distance = ['0', '10', '20', '30', '50', '100'].includes(distanceRaw) ? distanceRaw : '10';

  const dureeConservationRaw = (queryParams.get('dureeConservation') || '').trim();
  const dureeConservation = ['1', '3', '7', '14', '30'].includes(dureeConservationRaw)
    ? dureeConservationRaw
    : '';

  const origineOffreRaw = (queryParams.get('origineOffre') || '').trim();
  const origineOffre = ['1', '2'].includes(origineOffreRaw) ? origineOffreRaw : '';

  const salaireMin = parseOptionalNumber(queryParams.get('salaireMin'));
  const periodeSalaireRaw = (queryParams.get('periodeSalaire') || '').trim().toUpperCase();
  const periodeSalaire = salaireMin == null
    ? ''
    : (['M', 'A', 'H', 'C'].includes(periodeSalaireRaw) ? periodeSalaireRaw : 'M');

  return {
    motsCles: clampString(queryParams.get('motsCles'), 100),
    typeContrats: safeContracts,
    typeContrat: safeContracts.join(','),
    distance,
    dureeHebdoValues,
    dureeHebdo: dureeHebdoValues.join(','),
    origineOffre,
    accessibleTH: queryParams.get('accessibleTH') === 'true',
    employeursHandiEngages: queryParams.get('employeursHandiEngages') === 'true',
    entreprisesAdaptees: queryParams.get('entreprisesAdaptees') === 'true',
    offresManqueCandidats: queryParams.get('offresManqueCandidats') === 'true',
    dureeConservation,
    dureeContratMin: parseOptionalNumber(queryParams.get('dureeContratMin')),
    dureeContratMax: parseOptionalNumber(queryParams.get('dureeContratMax')),
    dureeHebdoMin: parseOptionalNumber(queryParams.get('dureeHebdoMin')),
    dureeHebdoMax: parseOptionalNumber(queryParams.get('dureeHebdoMax')),
    salaireMin,
    periodeSalaire,
    range: (() => {
      const range = queryParams.get('range') || '0-49';
      const rangeMatch = range.match(/^(\d+)-(\d+)$/);
      if (!rangeMatch) return '0-49';
      const start = Math.max(0, parseInt(rangeMatch[1], 10));
      const end = parseInt(rangeMatch[2], 10);
      const safeEnd = Math.min(start + 49, Math.max(start, end));
      return `${start}-${safeEnd}`;
    })()
  };
}

async function probeOfferStillOnline(id, token) {
  try {
    const res = await fetch(`https://api.francetravail.io/partenaire/offresdemploi/v2/offres/${encodeURIComponent(id)}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });
    return classifyOfferCheck(res.status);
  } catch {
    return 'unknown';
  }
}

async function enforceOfferFreshness() {
  const cached = listCachedOffers();
  let canVerify = !MAINTENANCE_MODE && Boolean(CLIENT_ID && CLIENT_SECRET);
  const checks = new Map();

  if (canVerify) {
    const token = await getAccessToken();
    if (!token) {
      canVerify = false;
    } else {
      for (const offer of cached) {
        if (!isOfferOlderThanOneMonth(offer.dateCreation)) continue;
        checks.set(offer.id, await probeOfferStillOnline(offer.id, token));
      }
    }
  }

  const plan = planFreshness(cached, { canVerify, checks });
  const removed = deleteOffersByIds(plan.deleteIds);
  markOffersStillPublished(plan.keepIds);
  if (removed) console.log(`Offres de plus d'un mois retirées : ${removed}`);
  if (plan.keepIds.length) console.log(`Offres anciennes toujours en ligne : ${plan.keepIds.length}`);
}

async function searchOffresFranceTravail(filters, resolvedGeo) {
  const token = await getAccessToken();
  if (!token) return null;

  const ftUrl = new URL('https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search');
  ftUrl.searchParams.set('experienceExigence', 'D');
  ftUrl.searchParams.set('sort', '1');
  ftUrl.searchParams.set('range', filters.range);

  if (filters.motsCles) ftUrl.searchParams.set('motsCles', filters.motsCles);

  if (filters.origineOffre) ftUrl.searchParams.set('origineOffre', filters.origineOffre);
  const scheduleCodes = filters.dureeHebdoValues.filter((v) => v === '1' || v === '2');
  if (scheduleCodes.length === 1 && !filters.dureeHebdoValues.includes('any')) {
    ftUrl.searchParams.set('dureeHebdo', scheduleCodes[0]);
  }
  if (filters.accessibleTH) ftUrl.searchParams.set('accessibleTH', 'true');
  if (filters.employeursHandiEngages) ftUrl.searchParams.set('employeursHandiEngages', 'true');
  if (filters.entreprisesAdaptees) ftUrl.searchParams.set('entreprisesAdaptees', 'true');
  if (filters.offresManqueCandidats) ftUrl.searchParams.set('offresManqueCandidats', 'true');
  if (filters.dureeConservation) ftUrl.searchParams.set('publieeDepuis', filters.dureeConservation);
  if (filters.dureeContratMin != null) ftUrl.searchParams.set('dureeContratMin', String(filters.dureeContratMin));
  if (filters.dureeContratMax != null) ftUrl.searchParams.set('dureeContratMax', String(filters.dureeContratMax));

  const minHhmm = hoursToHhmm(filters.dureeHebdoMin);
  const maxHhmm = hoursToHhmm(filters.dureeHebdoMax);
  if (minHhmm) ftUrl.searchParams.set('dureeHebdoMin', minHhmm);
  if (maxHhmm) ftUrl.searchParams.set('dureeHebdoMax', maxHhmm);

  if (filters.salaireMin != null) {
    ftUrl.searchParams.set('salaireMin', String(filters.salaireMin));
    ftUrl.searchParams.set('periodeSalaire', filters.periodeSalaire || 'M');
  }

  if (resolvedGeo) {
    if (resolvedGeo.type === 'commune') {
      ftUrl.searchParams.set('commune', resolvedGeo.value);
      ftUrl.searchParams.set('distance', filters.distance);
    } else if (resolvedGeo.type === 'departement') {
      ftUrl.searchParams.set('departement', resolvedGeo.value);
    } else if (resolvedGeo.type === 'region') {
      ftUrl.searchParams.set('region', resolvedGeo.value);
    } else if (resolvedGeo.type === 'motsCles') {
      const existing = ftUrl.searchParams.get('motsCles') || '';
      ftUrl.searchParams.set('motsCles', existing ? `${existing} ${resolvedGeo.value}` : resolvedGeo.value);
    }
  }

  try {
    const res = await fetch(ftUrl.toString(), {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json'
      }
    });

    if (res.status === 204) {
      return {
        total: 0,
        resultats: [],
        geoResolue: resolvedGeo,
        source: 'api',
        message: 'Aucune offre trouvée pour ces critères.'
      };
    }

    if (!res.ok) {
      console.error('Erreur API France Travail:', res.status);
      return null;
    }

    const contentRange = res.headers.get('Content-Range') || '';
    const totalMatch = contentRange.match(/\/(\d+)/);
    const totalCount = totalMatch ? parseInt(totalMatch[1], 10) : 0;
    const data = await res.json();
    const resultats = data.resultats || [];

    if (resultats.length) {
      try {
        insertOffers(resultats);
      } catch (err) {
        console.warn('Cache SQLite non mis à jour:', err.message);
      }
    }

    return {
      total: totalCount || resultats.length,
      resultats,
      geoResolue: resolvedGeo,
      filtresPossibles: data.filtresPossibles || [],
      source: 'api'
    };
  } catch (err) {
    console.error('Exception réseau recherche France Travail:', err.message);
    return null;
  }
}

async function searchOffres(queryParams) {
  const rawLocation = clampString(
    queryParams.get('localisation') || queryParams.get('departement') || '',
    80
  );
  const resolvedGeo = await resolveLocation(rawLocation);
  const filters = parseSearchFilters(queryParams);
  const localFilters = { ...filters, resolvedGeo };

  if (!MAINTENANCE_MODE) {
    const live = await searchOffresFranceTravail(filters, resolvedGeo);
    if (live) return live;
  }

  return searchOffers(localFilters);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 120;

setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of rateLimitMap.entries()) {
    if (now - record.startTime > RATE_LIMIT_WINDOW_MS * 2) {
      rateLimitMap.delete(ip);
    }
  }
}, 5 * 60 * 1000).unref();

function getClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

function checkRateLimit(ip) {
  const now = Date.now();
  const record = rateLimitMap.get(ip);

  if (!record || now - record.startTime > RATE_LIMIT_WINDOW_MS) {
    rateLimitMap.set(ip, { count: 1, startTime: now });
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1 };
  }

  record.count += 1;
  if (record.count > MAX_REQUESTS_PER_WINDOW) {
    return { allowed: false, remaining: 0 };
  }

  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - record.count };
}

const FORBIDDEN_BOT_PATTERNS = [
  /python/i, /scrapy/i, /aiohttp/i, /httpx/i, /wget/i,
  /bot\b/i, /crawl/i, /spider/i, /ahrefs/i, /semrush/i,
  /go-http-client/i, /java\//i, /postman/i, /insomnia/i
];

function isScraperRequest(req, ip) {
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1') return false;

  const userAgent = (req.headers['user-agent'] || '').trim();
  if (!userAgent) return true;

  for (const pattern of FORBIDDEN_BOT_PATTERNS) {
    if (pattern.test(userAgent)) return true;
  }

  const origin = req.headers['origin'];
  const secFetchSite = req.headers['sec-fetch-site'];

  if (secFetchSite === 'cross-site') return true;

  if (origin) {
    try {
      const originHost = new URL(origin).hostname;
      const isAllowed = originHost === 'debutantaccepte.fr'
        || originHost.endsWith('.debutantaccepte.fr')
        || originHost === 'localhost'
        || originHost === '127.0.0.1';
      if (!isAllowed) return true;
    } catch {
      return true;
    }
  }

  return false;
}

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache'
  });
  res.end(JSON.stringify(payload));
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;
  const clientIp = getClientIp(req);

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (pathname.startsWith('/api/')) {
    if (isScraperRequest(req, clientIp)) {
      sendJson(res, 403, { error: 'Accès API non autorisé.' });
      return;
    }

    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      res.writeHead(429, {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': '60'
      });
      res.end(JSON.stringify({
        error: 'Trop de requêtes. Veuillez patienter avant d\'effectuer une nouvelle recherche.'
      }));
      return;
    }
  }

  if (pathname === '/api/status' && req.method === 'GET') {
    sendJson(res, 200, {
      isLiveConfigured: Boolean(CLIENT_ID && CLIENT_SECRET),
      maintenanceMode: MAINTENANCE_MODE,
      maintenanceMessage: MAINTENANCE_MESSAGE,
      offersCached: countOffers(),
      offersUpdatedAt: getOffersUpdatedAt(),
      uptime: process.uptime()
    });
    return;
  }

  if (pathname === '/api/geo-suggest' && req.method === 'GET') {
    const q = clampString(parsedUrl.searchParams.get('q'), 80);
    if (!q || q.length < 2) {
      sendJson(res, 200, []);
      return;
    }

    try {
      const suggestions = [];

      for (const [nomReg, codeReg] of Object.entries(REGIONS_MAP)) {
        if (nomReg.includes(normalizeString(q))) {
          suggestions.push({
            type: 'Région',
            nom: nomReg.charAt(0).toUpperCase() + nomReg.slice(1),
            code: codeReg,
            valeur: nomReg
          });
        }
      }

      const geoUrl = /^\d+$/.test(q)
        ? `https://geo.api.gouv.fr/communes?codePostal=${q}&fields=nom,code,codeDepartement,codesPostaux&limit=5`
        : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&boost=population&fields=nom,code,codeDepartement,codesPostaux&limit=6`;

      const geoRes = await fetch(geoUrl);
      if (geoRes.ok) {
        const communes = await geoRes.json();
        communes.forEach((c) => {
          const cp = c.codesPostaux ? c.codesPostaux[0] : c.codeDepartement;
          suggestions.push({
            type: 'Ville',
            nom: c.nom,
            dept: c.codeDepartement,
            codePostal: cp,
            valeur: `${c.nom} (${cp})`
          });
        });
      }

      sendJson(res, 200, suggestions.slice(0, 8));
    } catch {
      sendJson(res, 200, []);
    }
    return;
  }

  if (pathname === '/api/offres' && req.method === 'GET') {
    try {
      const result = await searchOffres(parsedUrl.searchParams);
      sendJson(res, 200, result);
    } catch (e) {
      console.error('Erreur /api/offres:', e.message);
      sendJson(res, 500, { error: 'Erreur serveur' });
    }
    return;
  }

  let filePath = path.join(__dirname, 'public', pathname === '/' ? 'index.html' : pathname);
  const normalizedPath = path.normalize(filePath);
  const publicRoot = path.join(__dirname, 'public');
  if (!normalizedPath.startsWith(publicRoot)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Accès interdit');
    return;
  }

  fs.stat(normalizedPath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Non Trouvé');
      return;
    }

    const ext = path.extname(normalizedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });
    fs.createReadStream(normalizedPath).pipe(res);
  });
});

const FRESHNESS_INTERVAL_MS = 12 * 60 * 60 * 1000;

server.listen(PORT, HOST, () => {
  console.log(`Serveur démarré sur http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`Mode maintenance: ${MAINTENANCE_MODE ? 'ON (SQLite)' : 'OFF'} — offres en cache: ${countOffers()}`);
  enforceOfferFreshness().catch((err) => {
    console.error('Contrôle de fraîcheur des offres impossible :', err.message);
  });
  setInterval(() => {
    enforceOfferFreshness().catch((err) => {
      console.error('Contrôle de fraîcheur des offres impossible :', err.message);
    });
  }, FRESHNESS_INTERVAL_MS).unref();
});
