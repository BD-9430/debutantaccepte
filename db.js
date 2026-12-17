import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  CONTRACT_OPTIONS,
  matchContractOption,
  matchesContractDuration,
  matchesPublishedWithin,
  matchesSalaryFloor,
  matchesWeeklyHoursRange,
  matchesWeeklySchedule,
  offerMatchesContracts,
  parseCsvParam,
  parseOptionalNumber
} from './filters.js';
import { isOfferOlderThanOneMonth } from './freshness.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'offres.db');
const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS offres (
    id TEXT PRIMARY KEY,
    intitule TEXT NOT NULL,
    description TEXT NOT NULL,
    date_creation TEXT NOT NULL,
    type_contrat TEXT NOT NULL,
    type_contrat_libelle TEXT NOT NULL,
    lieu_libelle TEXT NOT NULL,
    lieu_commune TEXT,
    lieu_code_postal TEXT,
    lieu_dept TEXT,
    lieu_region TEXT,
    lieu_lat REAL,
    lieu_lon REAL,
    entreprise_nom TEXT,
    salaire_libelle TEXT,
    duree_travail_libelle TEXT,
    origine TEXT NOT NULL DEFAULT '1',
    url_origine TEXT NOT NULL,
    url_postuler TEXT,
    experience_exigence TEXT NOT NULL DEFAULT 'D',
    accessible_th INTEGER NOT NULL DEFAULT 0,
    donnees_json TEXT NOT NULL
  );
`);

try { db.exec(`ALTER TABLE offres ADD COLUMN lieu_region TEXT;`); } catch {}
try { db.exec(`ALTER TABLE offres ADD COLUMN url_postuler TEXT;`); } catch {}
try { db.exec(`ALTER TABLE offres ADD COLUMN toujours_publiee INTEGER NOT NULL DEFAULT 0;`); } catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    cle TEXT PRIMARY KEY,
    valeur TEXT NOT NULL
  );
`);

const insertStmt = db.prepare(`
  INSERT OR REPLACE INTO offres (
    id, intitule, description, date_creation, type_contrat, type_contrat_libelle,
    lieu_libelle, lieu_commune, lieu_code_postal, lieu_dept, lieu_region, lieu_lat, lieu_lon,
    entreprise_nom, salaire_libelle, duree_travail_libelle, origine, url_origine, url_postuler,
    experience_exigence, accessible_th, donnees_json
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function buildApplyUrl(offer) {
  const isDirect = offer.origineOffre?.origine === '1' || !offer.origineOffre?.partenaires?.length;
  if (offer.urlPostuler) return offer.urlPostuler;
  if (isDirect && offer.id) {
    return `https://candidat.francetravail.fr/offres/recherche/detail.detailstandalone.postuler.contact:chargercontact?t:ac=${offer.id}`;
  }
  return offer.origineOffre?.urlOrigine
    || (offer.id ? `https://candidat.francetravail.fr/offres/recherche/detail/${offer.id}` : '');
}

export function insertOffer(offer) {
  if (!offer?.id || !offer?.intitule) return false;
  const experienceCode = String(offer.experienceExigence || offer.experienceExige || '').toUpperCase();
  if (experienceCode && experienceCode !== 'D') return false;

  const urlPostuler = buildApplyUrl(offer);
  const enriched = { ...offer, experienceExigence: 'D', experienceExige: 'D', urlPostuler };

  insertStmt.run(
    offer.id,
    offer.intitule,
    offer.description || '',
    offer.dateCreation || new Date().toISOString(),
    offer.typeContrat || '',
    offer.typeContratLibelle || offer.typeContrat || '',
    offer.lieuTravail?.libelle || '',
    offer.lieuTravail?.commune || null,
    offer.lieuTravail?.codePostal || null,
    offer.lieuTravail?.dept || null,
    offer.lieuTravail?.region || null,
    offer.lieuTravail?.latitude ?? null,
    offer.lieuTravail?.longitude ?? null,
    offer.entreprise?.nom || '',
    offer.salaire?.libelle || '',
    offer.dureeTravailLibelle || '',
    offer.origineOffre?.origine || '1',
    offer.origineOffre?.urlOrigine || '',
    urlPostuler,
    'D',
    offer.accessibleTH ? 1 : 0,
    JSON.stringify(enriched)
  );
  if (isOfferOlderThanOneMonth(offer.dateCreation)) {
    db.prepare('UPDATE offres SET toujours_publiee = 1 WHERE id = ?').run(offer.id);
  }
  return true;
}

export function insertOffers(offers = []) {
  let count = 0;
  const tx = db.transaction((items) => {
    for (const offer of items) {
      if (insertOffer(offer)) count += 1;
    }
  });
  tx(offers);
  if (count > 0) rememberOffersUpdate();
  return count;
}

const OFFERS_UPDATED_KEY = 'offres_maj';

export function rememberOffersUpdate(date = new Date().toISOString()) {
  db.prepare(`
    INSERT INTO meta (cle, valeur) VALUES (?, ?)
    ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur
  `).run(OFFERS_UPDATED_KEY, date);
}

export function getOffersUpdatedAt() {
  const stored = db.prepare('SELECT valeur FROM meta WHERE cle = ?').get(OFFERS_UPDATED_KEY);
  if (stored?.valeur && Number.isFinite(Date.parse(stored.valeur))) return stored.valeur;
  const newest = db.prepare('SELECT MAX(date_creation) AS date_creation FROM offres').get();
  if (newest?.date_creation && Number.isFinite(Date.parse(newest.date_creation))) return newest.date_creation;
  return null;
}

export function getOfferById(id) {
  const row = db.prepare('SELECT donnees_json FROM offres WHERE id = ?').get(id);
  if (!row) return null;
  return JSON.parse(row.donnees_json);
}

export function countOffers() {
  return db.prepare('SELECT COUNT(*) AS c FROM offres').get().c;
}

export function listCachedOffers() {
  return db.prepare('SELECT id, date_creation FROM offres').all().map((row) => ({
    id: row.id,
    dateCreation: row.date_creation
  }));
}

export function deleteOffersByIds(ids = []) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return 0;
  const stmt = db.prepare('DELETE FROM offres WHERE id = ?');
  const tx = db.transaction((values) => {
    let removed = 0;
    for (const id of values) removed += stmt.run(id).changes;
    return removed;
  });
  const removed = tx(unique);
  if (removed > 0) rememberOffersUpdate();
  return removed;
}

export function markOffersStillPublished(ids = []) {
  const unique = [...new Set(ids.filter(Boolean))];
  if (!unique.length) return 0;
  const stmt = db.prepare('UPDATE offres SET toujours_publiee = 1 WHERE id = ?');
  const tx = db.transaction((values) => {
    let updated = 0;
    for (const id of values) updated += stmt.run(id).changes;
    return updated;
  });
  return tx(unique);
}

function matchesLocation(row, offer, resolvedGeo, maxDistance) {
  let distKm = null;
  let isExactLoc = false;
  let isNearbyLoc = false;

  if (!resolvedGeo?.value) {
    return { keep: true, distKm: null, isExactLoc: false, isNearbyLoc: false };
  }

  if (resolvedGeo.lat != null && row.lieu_lat != null) {
    distKm = calculateDistanceKm(resolvedGeo.lat, resolvedGeo.lon, row.lieu_lat, row.lieu_lon);
    if (distKm === 0) isExactLoc = true;
    else if (distKm <= maxDistance) isNearbyLoc = true;
  } else if (resolvedGeo.type === 'commune') {
    if (resolvedGeo.value === row.lieu_commune) {
      distKm = 0;
      isExactLoc = true;
    } else if (resolvedGeo.dept && resolvedGeo.dept === row.lieu_dept && maxDistance > 0) {
      distKm = Math.min(15, maxDistance);
      isNearbyLoc = true;
    } else {
      distKm = 999;
    }
  } else if (resolvedGeo.type === 'departement') {
    if (resolvedGeo.value === row.lieu_dept) {
      distKm = 0;
      isExactLoc = true;
    } else {
      distKm = 999;
    }
  } else if (resolvedGeo.type === 'region') {
    if (row.lieu_region && row.lieu_region === resolvedGeo.value) {
      distKm = 0;
      isExactLoc = true;
    } else {
      distKm = 999;
    }
  } else if (resolvedGeo.type === 'motsCles') {
    const geoNorm = resolvedGeo.value.toLowerCase();
    const lieuNorm = (row.lieu_libelle || '').toLowerCase();
    if (lieuNorm.includes(geoNorm) || geoNorm.includes(lieuNorm)) {
      distKm = 0;
      isExactLoc = true;
    } else {
      distKm = 999;
    }
  }

  if (!offer.lieuTravail) offer.lieuTravail = {};
  if (distKm != null && distKm < 900) offer.lieuTravail.distance = distKm;

  return {
    keep: isExactLoc || isNearbyLoc,
    distKm,
    isExactLoc,
    isNearbyLoc
  };
}

function parseDurationDays(value) {
  const n = parseInt(value || '', 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function searchOffers(rawFilters = {}) {
  const motsCles = String(rawFilters.motsCles || '').trim();
  const resolvedGeo = rawFilters.resolvedGeo || null;
  const maxDistance = parseInt(rawFilters.distance || '10', 10);
  const typeContrats = Array.isArray(rawFilters.typeContrats)
    ? rawFilters.typeContrats
    : parseCsvParam(rawFilters.typeContrat);
  const dureeHebdoValues = Array.isArray(rawFilters.dureeHebdoValues)
    ? rawFilters.dureeHebdoValues
    : parseCsvParam(rawFilters.dureeHebdo);
  const origineOffre = String(rawFilters.origineOffre || '').trim();
  const accessibleTH = Boolean(rawFilters.accessibleTH);
  const employeursHandiEngages = Boolean(rawFilters.employeursHandiEngages);
  const entreprisesAdaptees = Boolean(rawFilters.entreprisesAdaptees);
  const offresManqueCandidats = Boolean(rawFilters.offresManqueCandidats);
  const dureeConservation = parseDurationDays(rawFilters.dureeConservation);
  const dureeContratMin = parseOptionalNumber(rawFilters.dureeContratMin);
  const dureeContratMax = parseOptionalNumber(rawFilters.dureeContratMax);
  const dureeHebdoMin = parseOptionalNumber(rawFilters.dureeHebdoMin);
  const dureeHebdoMax = parseOptionalNumber(rawFilters.dureeHebdoMax);
  const salaireMin = parseOptionalNumber(rawFilters.salaireMin);
  const periodeSalaire = salaireMin == null
    ? ''
    : String(rawFilters.periodeSalaire || '').trim().toUpperCase();

  const rows = db.prepare('SELECT * FROM offres').all();
  const results = [];
  const now = Date.now();

  for (const row of rows) {
    let offer;
    try {
      offer = JSON.parse(row.donnees_json);
    } catch {
      continue;
    }

    const experienceCode = row.experience_exigence
      || offer.experienceExigence
      || offer.experienceExige
      || '';
    if (String(experienceCode).toUpperCase() !== 'D') continue;

    if (motsCles) {
      const searchTokens = motsCles.toLowerCase().split(/\s+/).filter(Boolean);
      const haystack = `${row.intitule} ${row.description} ${row.entreprise_nom} ${row.type_contrat_libelle} ${row.lieu_libelle}`.toLowerCase();
      if (!searchTokens.some((tok) => haystack.includes(tok))) continue;
    }

    if (origineOffre && row.origine !== origineOffre) continue;
    if (offresManqueCandidats && !offer.offresManqueCandidats) continue;

    const handicapChecks = [];
    if (employeursHandiEngages) {
      handicapChecks.push(Boolean(offer.entreprise?.employeurHandiEngage || offer.employeurHandiEngage));
    }
    if (entreprisesAdaptees) {
      handicapChecks.push(Boolean(offer.entreprise?.entrepriseAdaptee || offer.entrepriseAdaptee));
    }
    if (accessibleTH) handicapChecks.push(row.accessible_th === 1);
    if (handicapChecks.length && !handicapChecks.some(Boolean)) continue;

    if (!matchesPublishedWithin(row.date_creation, dureeConservation, now)) continue;
    if (!offerMatchesContracts(offer, typeContrats)) continue;
    if (!matchesContractDuration(offer, dureeContratMin, dureeContratMax)) continue;
    if (!matchesWeeklySchedule(offer, dureeHebdoValues)) continue;
    if (!matchesWeeklyHoursRange(offer, dureeHebdoMin, dureeHebdoMax)) continue;
    if (!matchesSalaryFloor(offer, salaireMin, periodeSalaire || null)) continue;

    const loc = matchesLocation(row, offer, resolvedGeo, Number.isFinite(maxDistance) ? maxDistance : 10);
    if (resolvedGeo?.value && !loc.keep) continue;

    if (!offer.urlPostuler) offer.urlPostuler = buildApplyUrl(offer);
    offer.toujoursPubliee = row.toujours_publiee === 1 && isOfferOlderThanOneMonth(row.date_creation, now);
    results.push(offer);
  }

  results.sort((a, b) => {
    const da = Date.parse(a.dateCreation || 0) || 0;
    const dbDate = Date.parse(b.dateCreation || 0) || 0;
    return dbDate - da;
  });

  return {
    total: results.length,
    resultats: results,
    geoResolue: resolvedGeo,
    source: 'sqlite'
  };
}

export function getContractOptions() {
  return CONTRACT_OPTIONS;
}

export { matchContractOption, offerMatchesContracts };
