export const DISTANCE_OPTIONS = ['0', '10', '20', '30', '50', '100'];

export const DUREE_CONSERVATION_OPTIONS = [
  { value: '1', label: 'Un jour' },
  { value: '3', label: 'Trois jours' },
  { value: '7', label: 'Une semaine' },
  { value: '14', label: 'Deux semaines' },
  { value: '30', label: 'Un mois' },
  { value: '', label: 'Toutes les offres' }
];

export const CONTRACT_OPTIONS = [
  { value: 'CDI', label: 'CDI', typeContrat: 'CDI' },
  { value: 'CDD', label: 'CDD', typeContrat: 'CDD' },
  { value: 'MIS', label: 'Intérim', typeContrat: 'MIS' },
  { value: 'DIN', label: 'CDI Intérimaire', typeContrat: 'DIN', labels: ['cdi intérimaire', 'cdi interim'] },
  { value: 'SAI', label: 'Saisonnier', typeContrat: 'SAI' },
  { value: 'FA', label: 'Contrat apprentissage', natureContrat: 'FA', labels: ['apprentissage', 'apprenti'] },
  { value: 'FS', label: 'Contrat de professionnalisation', natureContrat: 'FS', labels: ['professionnalisation'] },
  { value: 'FO', label: 'Préparation opérationnelle à l\'emploi', natureContrat: 'FO', labels: ['préparation opérationnelle', 'poe'] },
  { value: 'CC', label: 'CDI de chantier ou d\'opération', natureContrat: 'CC', labels: ['chantier', 'opération'] },
  { value: 'CEE', label: 'Contrat d\'Engagement Éducatif', natureContrat: 'CEE', labels: ['engagement éducatif'] },
  { value: 'CI', label: 'Contrat intermittent', natureContrat: 'CI', labels: ['intermittent'] },
  { value: 'CP', label: 'Contrat pacte', natureContrat: 'CP', labels: ['pacte'] },
  { value: 'CU', label: 'Contrat d\'usage', natureContrat: 'CU', labels: ['usage'] },
  { value: 'CAE', label: 'CUI - CAE', natureContrat: 'CAE', labels: ['cui - cae', 'cui-cae', 'cae'] },
  { value: 'CIE', label: 'CUI - CIE', natureContrat: 'CIE', labels: ['cui - cie', 'cui-cie', 'cie'] },
  { value: 'ER', label: 'Engagement à servir dans la réserve', natureContrat: 'ER', labels: ['réserve'] },
  { value: 'FRA', label: 'Franchise', typeContrat: 'FRA', labels: ['franchise'] },
  { value: 'IAE', label: 'Insertion par l\'activité économique', natureContrat: 'IAE', labels: ['insertion', 'iae'] },
  { value: 'PS', label: 'Portage salarial', natureContrat: 'PS', labels: ['portage'] },
  { value: 'CCE', label: 'Profession commerciale', typeContrat: 'CCE', labels: ['commerciale', 'freelance'] },
  { value: 'LIB', label: 'Profession libérale', typeContrat: 'LIB', labels: ['libérale', 'liberale'] },
  { value: 'REP', label: 'Reprise d\'entreprise', typeContrat: 'REP', labels: ['reprise'] }
];

export const SALAIRE_PERIODES = [
  { value: 'M', label: 'Mensuel' },
  { value: 'A', label: 'Annuel' },
  { value: 'H', label: 'Horaire' },
  { value: 'C', label: 'Cachet' }
];

export function parseCsvParam(value) {
  if (!value) return [];
  return String(value)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
}

export function parseOptionalNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function hoursToHhmm(hours) {
  if (hours == null || !Number.isFinite(hours)) return null;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}`;
}

export function extractSalaryAmount(libelle) {
  if (!libelle) return null;
  const normalized = String(libelle)
    .replace(/\u00a0/g, ' ')
    .replace(/(\d)\s+(?=\d{3}\b)/g, '$1')
    .replace(/,/g, '.');
  const match = normalized.match(/(\d+(?:\.\d+)?)\s*(?:€|euros?)/i)
    || normalized.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  return Number(match[1]);
}

export function detectSalaryPeriod(libelle) {
  const text = String(libelle || '').toLowerCase();
  if (/horaire|\/\s*h\b|heure/.test(text)) return 'H';
  if (/annuel|\/\s*an\b|par an/.test(text)) return 'A';
  if (/cachet/.test(text)) return 'C';
  if (/mensuel|\/\s*mois\b|par mois/.test(text)) return 'M';
  return null;
}

export function extractWeeklyHours(libelle) {
  if (!libelle) return null;
  const match = String(libelle).match(/(\d+(?:[.,]\d+)?)\s*h/i);
  if (!match) return null;
  return Number(match[1].replace(',', '.'));
}

export function extractContractMonths(offer) {
  if (offer.dureeContratMois != null && Number.isFinite(Number(offer.dureeContratMois))) {
    return Number(offer.dureeContratMois);
  }
  if (offer.dureeContratJours != null && Number.isFinite(Number(offer.dureeContratJours))) {
    return Number(offer.dureeContratJours) / 30;
  }
  const label = offer.dureeContratLibelle || '';
  const months = label.match(/(\d+(?:[.,]\d+)?)\s*mois/i);
  if (months) return Number(months[1].replace(',', '.'));
  const years = label.match(/(\d+(?:[.,]\d+)?)\s*ans?/i);
  if (years) return Number(years[1].replace(',', '.')) * 12;
  return null;
}

export function matchContractOption(offer, option) {
  const type = String(offer.typeContrat || '');
  const nature = String(offer.natureContrat || '');
  const libelle = `${offer.typeContratLibelle || ''} ${offer.natureContrat || ''}`.toLowerCase();

  if (option.typeContrat && type === option.typeContrat) return true;
  if (option.natureContrat && nature === option.natureContrat) return true;
  if (option.value === 'CCE' && (type === 'CCE' || type === 'LIB')) return true;
  if (option.labels?.some((label) => libelle.includes(label))) return true;
  return false;
}

export function offerMatchesContracts(offer, selectedValues) {
  if (!selectedValues.length) return true;
  const options = CONTRACT_OPTIONS.filter((opt) => selectedValues.includes(opt.value));
  if (!options.length) return true;
  return options.some((opt) => matchContractOption(offer, opt));
}

export function mismatchSelectionLabel(labels, severalLabel) {
  const clean = (labels || []).map((label) => String(label || '').trim()).filter(Boolean);
  if (clean.length <= 1) return clean[0] || severalLabel;
  return severalLabel;
}

export function matchesWeeklySchedule(offer, values) {
  if (!values?.length) return true;
  if (values.includes('any')) return true;
  const label = String(offer.dureeTravailLibelle || offer.dureeTravailLibelleConverti || '').toLowerCase();
  const hasLabel = Boolean(label.trim());
  return values.some((value) => {
    if (value === '1') return hasLabel && !label.includes('partiel');
    if (value === '2') return hasLabel && label.includes('partiel');
    return false;
  });
}

export function estimateNetFromBrut(brut) {
  if (brut == null || !Number.isFinite(brut) || brut <= 0) return null;
  return Math.round(brut * 0.78);
}

export function matchesSalaryFloor(offer, salaireMin, periodeSalaire) {
  if (salaireMin == null) return true;
  const libelle = offer.salaire?.libelle || '';
  const amount = extractSalaryAmount(libelle);
  if (amount == null || amount < salaireMin) return false;
  if (periodeSalaire) {
    const detected = detectSalaryPeriod(libelle);
    if (detected && detected !== periodeSalaire) return false;
  }
  return true;
}

export function matchesContractDuration(offer, min, max) {
  if (min == null && max == null) return true;
  const months = extractContractMonths(offer);
  if (months == null) return false;
  if (min != null && months < min) return false;
  if (max != null && months > max) return false;
  return true;
}

export function matchesWeeklyHoursRange(offer, min, max) {
  if (min == null && max == null) return true;
  const hours = extractWeeklyHours(offer.dureeTravailLibelle || offer.dureeTravailLibelleConverti || '');
  if (hours == null) return false;
  if (min != null && hours < min) return false;
  if (max != null && hours > max) return false;
  return true;
}

export function matchesPublishedWithin(dateValue, days, now = Date.now()) {
  if (days == null) return true;
  const created = Date.parse(dateValue);
  if (!Number.isFinite(created)) return false;
  return (now - created) / (24 * 60 * 60 * 1000) <= days;
}
