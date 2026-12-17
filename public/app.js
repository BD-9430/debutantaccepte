document.addEventListener('DOMContentLoaded', () => {
  const themeToggle = document.getElementById('theme-toggle');
  const root = document.documentElement;

  function syncThemeLabel() {
    const dark = root.getAttribute('data-theme') === 'dark';
    if (themeToggle) {
      themeToggle.setAttribute('aria-label', dark ? 'Activer le thème clair' : 'Activer le thème sombre');
    }
  }

  syncThemeLabel();
  themeToggle?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    syncThemeLabel();
  });

  const searchForm = document.getElementById('search-form');
  const inputKeywords = document.getElementById('search-keywords');
  const inputLocation = document.getElementById('search-location');
  const selectDistance = document.getElementById('search-distance');
  const geoSuggestions = document.getElementById('geo-suggestions');

  const filterDropdowns = document.getElementById('filter-dropdowns');
  const checkFtOnly = document.getElementById('search-ft-only');
  const inputContratMin = document.getElementById('search-contrat-min');
  const inputContratMax = document.getElementById('search-contrat-max');
  const inputHeuresMin = document.getElementById('search-heures-min');
  const inputHeuresMax = document.getElementById('search-heures-max');
  const inputSalaire = document.getElementById('search-salaire');
  const selectPeriodeSalaire = document.getElementById('search-periode-salaire');
  const salaryPeriodBtn = document.getElementById('salary-period-btn');
  const salaryPeriodLabel = document.getElementById('salary-period-label');
  const salaryPeriodMenu = document.getElementById('salary-period-menu');
  const salaryNetHint = document.getElementById('salary-net-hint');
  const checkPremiers = document.getElementById('search-premiers');
  const SALARY_PERIODS = {
    M: 'Mensuel',
    A: 'Annuel',
    H: 'Horaire',
    C: 'Cachet'
  };
  const checkHandiEngage = document.getElementById('search-handi-engage');
  const checkEntrepriseAdaptee = document.getElementById('search-entreprise-adaptee');
  const checkTH = document.getElementById('search-th');

  const jobsLoadingGrid = document.getElementById('jobs-loading-grid');
  const jobsContainer = document.getElementById('jobs-container');
  const emptyState = document.getElementById('empty-state');
  const resultsCountText = document.getElementById('results-count-text');
  const btnResetFilters = document.getElementById('btn-reset-filters');
  const geoResolvedBadge = document.getElementById('geo-resolved-badge');

  const jobModal = document.getElementById('job-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const btnModalCancel = document.getElementById('btn-modal-cancel');
  const modalTitle = document.getElementById('modal-title');
  const modalCompany = document.getElementById('modal-company');
  const modalTagContrat = document.getElementById('modal-tag-contrat');
  const modalTagLieu = document.getElementById('modal-tag-lieu');
  const modalTagOrigine = document.getElementById('modal-tag-origine');
  const modalSalary = document.getElementById('modal-salary');
  const modalHours = document.getElementById('modal-hours');
  const modalDate = document.getElementById('modal-date');
  const modalRef = document.getElementById('modal-ref');
  const modalDesc = document.getElementById('modal-description');
  const modalApplyBtn = document.getElementById('modal-apply-btn');

  let currentOffers = [];
  let suggestTimeout = null;
  let jobsFetchTimer = null;
  let jobsFetchController = null;
  let lastGeo = null;

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDate(dateStr) {
    if (!dateStr) return 'Récemment';
    try {
      const diff = Date.now() - new Date(dateStr).getTime();
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(hours / 24);
      if (hours < 1) return "À l'instant";
      if (hours < 24) return `Il y a ${hours}h`;
      if (days === 1) return 'Hier';
      if (days < 7) return `Il y a ${days} jours`;
      return new Date(dateStr).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    } catch {
      return 'Récemment';
    }
  }

  function renderMarkdown(raw) {
    const escaped = esc(raw || '');
    const lines = escaped.split(/\r?\n/);
    const html = [];
    let inList = false;

    const flushList = () => {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
    };

    const inline = (text) => text
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>');

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushList();
        html.push('<br>');
        continue;
      }
      if (/^###\s+/.test(trimmed)) {
        flushList();
        html.push(`<h4>${inline(trimmed.replace(/^###\s+/, ''))}</h4>`);
        continue;
      }
      if (/^##\s+/.test(trimmed)) {
        flushList();
        html.push(`<h3>${inline(trimmed.replace(/^##\s+/, ''))}</h3>`);
        continue;
      }
      if (/^#\s+/.test(trimmed)) {
        flushList();
        html.push(`<h3>${inline(trimmed.replace(/^#\s+/, ''))}</h3>`);
        continue;
      }
      if (/^[-*]\s+/.test(trimmed)) {
        if (!inList) {
          html.push('<ul>');
          inList = true;
        }
        html.push(`<li>${inline(trimmed.replace(/^[-*]\s+/, ''))}</li>`);
        continue;
      }
      flushList();
      html.push(`<p>${inline(trimmed)}</p>`);
    }
    flushList();
    return html.join('');
  }

  function checkedValues(name) {
    return Array.from(document.querySelectorAll(`input[name="${name}"]:checked`))
      .map((el) => el.value)
      .filter((v) => v !== undefined && v !== null);
  }

  function setCheckedValues(name, values) {
    const set = new Set(values || []);
    document.querySelectorAll(`input[name="${name}"]`).forEach((el) => {
      el.checked = set.has(el.value);
    });
  }

  function selectedContracts() {
    return checkedValues('typeContrat');
  }

  function selectedDureeConservation() {
    const checked = document.querySelector('input[name="dureeConservation"]:checked');
    return checked ? checked.value : '';
  }

  function readFiltersFromForm() {
    return {
      motsCles: inputKeywords.value.trim(),
      localisation: inputLocation.value.trim(),
      distance: selectDistance.value || '10',
      typeContrat: selectedContracts(),
      dureeHebdo: checkedValues('dureeHebdo'),
      dureeConservation: selectedDureeConservation(),
      origineOffre: checkFtOnly?.checked ? '1' : '',
      dureeContratMin: inputContratMin?.value || '',
      dureeContratMax: inputContratMax?.value || '',
      dureeHebdoMin: inputHeuresMin?.value || '',
      dureeHebdoMax: inputHeuresMax?.value || '',
      salaireMin: String(inputSalaire?.value || '').trim(),
      periodeSalaire: ensureSalaryPeriod(selectPeriodeSalaire?.value || 'M'),
      offresManqueCandidats: Boolean(checkPremiers?.checked),
      employeursHandiEngages: Boolean(checkHandiEngage?.checked),
      entreprisesAdaptees: Boolean(checkEntrepriseAdaptee?.checked),
      accessibleTH: Boolean(checkTH?.checked)
    };
  }

  function applyFiltersToForm(filters) {
    inputKeywords.value = filters.motsCles || '';
    inputLocation.value = filters.localisation || '';
    selectDistance.value = filters.distance || '10';
    setCheckedValues('typeContrat', filters.typeContrat || []);
    setCheckedValues('dureeHebdo', filters.dureeHebdo || []);
    const periode = filters.dureeConservation ?? '';
    const radio = document.querySelector(`input[name="dureeConservation"][value="${periode}"]`);
    if (radio) radio.checked = true;
    else {
      const all = document.querySelector('input[name="dureeConservation"][value=""]');
      if (all) all.checked = true;
    }
    if (checkFtOnly) checkFtOnly.checked = filters.origineOffre === '1';
    if (inputContratMin) inputContratMin.value = filters.dureeContratMin || '';
    if (inputContratMax) inputContratMax.value = filters.dureeContratMax || '';
    if (inputHeuresMin) inputHeuresMin.value = filters.dureeHebdoMin || '';
    if (inputHeuresMax) inputHeuresMax.value = filters.dureeHebdoMax || '';
    if (inputSalaire) inputSalaire.value = filters.salaireMin || '';
    ensureSalaryPeriod(filters.periodeSalaire);
    updateSalaryNetHint();
    if (checkPremiers) checkPremiers.checked = Boolean(filters.offresManqueCandidats);
    if (checkHandiEngage) checkHandiEngage.checked = Boolean(filters.employeursHandiEngages);
    if (checkEntrepriseAdaptee) checkEntrepriseAdaptee.checked = Boolean(filters.entreprisesAdaptees);
    if (checkTH) checkTH.checked = Boolean(filters.accessibleTH);

    updateFilterDropdownBadges(filters);
  }

  function countTruthy(values) {
    return values.filter(Boolean).length;
  }

  function updateFilterDropdownBadges(filters = readFiltersFromForm()) {
    const counts = {
      date: filters.dureeConservation ? 1 : 0,
      contrat: countTruthy([
        ...(filters.typeContrat || []),
        filters.dureeContratMin,
        filters.dureeContratMax
      ]),
      temps: countTruthy([
        ...(filters.dureeHebdo || []),
        filters.dureeHebdoMin,
        filters.dureeHebdoMax
      ]),
      salaire: filters.salaireMin ? 1 : 0,
      autres: countTruthy([
        filters.origineOffre,
        filters.offresManqueCandidats,
        filters.employeursHandiEngages,
        filters.entreprisesAdaptees,
        filters.accessibleTH
      ])
    };

    Object.entries(counts).forEach(([key, count]) => {
      const badge = document.getElementById(`dd-badge-${key}`);
      const btn = document.getElementById(`dd-btn-${key}`);
      if (badge) {
        badge.textContent = String(count);
        badge.hidden = count === 0;
      }
      btn?.classList.toggle('has-value', count > 0);
    });
  }

  function closeAllFilterDropdowns() {
    document.querySelectorAll('.filter-dd-btn').forEach((btn) => {
      btn.setAttribute('aria-expanded', 'false');
    });
    document.querySelectorAll('.filter-dd-panel').forEach((panel) => {
      panel.hidden = true;
    });
  }

  function placeFilterPanel(btn, panel) {
    const margin = 8;
    const rect = btn.getBoundingClientRect();
    panel.style.visibility = 'hidden';
    panel.hidden = false;
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - margin - width);
    }
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - margin) {
      const above = rect.top - height - 6;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - margin - height);
    }
    panel.style.left = `${Math.round(left)}px`;
    panel.style.top = `${Math.round(top)}px`;
    panel.style.visibility = '';
  }

  function repositionOpenFilter() {
    const btn = document.querySelector('.filter-dd-btn[aria-expanded="true"]');
    if (!btn) return;
    const panel = document.getElementById(btn.getAttribute('aria-controls') || '');
    if (panel && !panel.hidden) placeFilterPanel(btn, panel);
  }

  function toggleFilterDropdown(key) {
    const btn = document.getElementById(`dd-btn-${key}`);
    const panel = document.getElementById(`dd-panel-${key}`);
    if (!btn || !panel) return;
    const willOpen = btn.getAttribute('aria-expanded') !== 'true';
    closeAllFilterDropdowns();
    if (willOpen) {
      btn.setAttribute('aria-expanded', 'true');
      placeFilterPanel(btn, panel);
    }
  }

  function hasActiveFilters(filters) {
    return Boolean(
      filters.motsCles
      || filters.localisation
      || (filters.distance && filters.distance !== '10')
      || filters.typeContrat?.length
      || filters.dureeHebdo?.length
      || filters.dureeConservation
      || filters.origineOffre
      || filters.dureeContratMin
      || filters.dureeContratMax
      || filters.dureeHebdoMin
      || filters.dureeHebdoMax
      || filters.salaireMin
      || filters.offresManqueCandidats
      || filters.employeursHandiEngages
      || filters.entreprisesAdaptees
      || filters.accessibleTH
    );
  }

  function filtersToParams(filters) {
    const params = new URLSearchParams();
    if (filters.motsCles) params.set('motsCles', filters.motsCles);
    if (filters.localisation) params.set('localisation', filters.localisation);
    if (filters.distance && (filters.distance !== '10' || filters.localisation)) {
      params.set('distance', filters.distance);
    }
    if (filters.typeContrat?.length) params.set('typeContrat', filters.typeContrat.join(','));
    if (filters.dureeHebdo?.length) params.set('dureeHebdo', filters.dureeHebdo.join(','));
    if (filters.dureeConservation) params.set('dureeConservation', filters.dureeConservation);
    if (filters.origineOffre) params.set('origineOffre', filters.origineOffre);
    if (filters.dureeContratMin) params.set('dureeContratMin', filters.dureeContratMin);
    if (filters.dureeContratMax) params.set('dureeContratMax', filters.dureeContratMax);
    if (filters.dureeHebdoMin) params.set('dureeHebdoMin', filters.dureeHebdoMin);
    if (filters.dureeHebdoMax) params.set('dureeHebdoMax', filters.dureeHebdoMax);
    if (filters.salaireMin) {
      params.set('salaireMin', filters.salaireMin);
      params.set('periodeSalaire', filters.periodeSalaire || 'M');
    }
    if (filters.offresManqueCandidats) params.set('offresManqueCandidats', 'true');
    if (filters.employeursHandiEngages) params.set('employeursHandiEngages', 'true');
    if (filters.entreprisesAdaptees) params.set('entreprisesAdaptees', 'true');
    if (filters.accessibleTH) params.set('accessibleTH', 'true');
    return params;
  }

  function paramsToFilters(params) {
    const bool = (key) => params.get(key) === 'true';
    const csv = (key) => {
      const raw = params.get(key);
      return raw ? raw.split(',').map((v) => v.trim()).filter(Boolean) : [];
    };
    return {
      motsCles: params.get('motsCles') || '',
      localisation: params.get('localisation') || '',
      distance: params.get('distance') || '10',
      typeContrat: csv('typeContrat'),
      dureeHebdo: csv('dureeHebdo'),
      dureeConservation: params.get('dureeConservation') || '',
      origineOffre: params.get('origineOffre') || '',
      dureeContratMin: params.get('dureeContratMin') || '',
      dureeContratMax: params.get('dureeContratMax') || '',
      dureeHebdoMin: params.get('dureeHebdoMin') || '',
      dureeHebdoMax: params.get('dureeHebdoMax') || '',
      salaireMin: params.get('salaireMin') || '',
      periodeSalaire: params.get('periodeSalaire') || 'M',
      offresManqueCandidats: bool('offresManqueCandidats'),
      employeursHandiEngages: bool('employeursHandiEngages'),
      entreprisesAdaptees: bool('entreprisesAdaptees'),
      accessibleTH: bool('accessibleTH')
    };
  }

  function syncUrl(filters, replace = false) {
    const params = hasActiveFilters(filters) ? filtersToParams(filters) : new URLSearchParams();
    const path = window.location.pathname.endsWith('recherche.html')
      ? window.location.pathname
      : '/recherche.html';
    const next = params.toString() ? `${path}?${params.toString()}` : path;
    const current = `${window.location.pathname}${window.location.search}`;
    if (next === current) return;
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method]({}, '', next);
  }

  function normalizeString(str) {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function getPartnerLogoUrl(partner) {
    if (!partner || typeof partner !== 'object') return '';
    const candidates = [partner.logo, partner.logoUrl, partner.urlLogo, partner.lienLogo];
    for (const value of candidates) {
      if (typeof value === 'string' && /^https?:\/\//i.test(value.trim())) {
        return value.trim();
      }
    }
    return '';
  }

  function getCompanyLogoUrl(offer) {
    const logo = offer?.entreprise?.logo;
    return typeof logo === 'string' && /^https?:\/\//i.test(logo.trim()) ? logo.trim() : '';
  }

  function getOriginDetails(offer) {
    const orig = offer.origineOffre;
    const partner = orig?.partenaires?.[0];
    const isPartner = orig?.origine === '2' || Boolean(partner);
    const partnerName = partner?.nom;
    const partnerLogo = getPartnerLogoUrl(partner);
    if (isPartner) {
      return {
        label: partnerName ? `Partenaire (${partnerName})` : 'Offre partenaire',
        className: 'tag-partner',
        logoSrc: partnerLogo,
        logoAlt: partnerName ? `Logo du diffuseur ${partnerName}` : 'Logo du diffuseur'
      };
    }
    return {
      label: 'France Travail',
      className: 'tag-direct',
      logoSrc: '/assets/france-travail-mark.svg',
      logoAlt: 'Offre diffusée par France Travail'
    };
  }

  function plainText(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function collectCompanyFacts(offer) {
    const company = offer?.entreprise && typeof offer.entreprise === 'object' ? offer.entreprise : {};
    const facts = [];
    const push = (label, value) => {
      const text = plainText(value);
      if (!text) return;
      facts.push({
        label,
        text,
        href: /^https?:\/\//i.test(text) ? text : ''
      });
    };

    push('Enseigne', company.enseigne);
    push('Présentation', company.description);
    push('Site', company.url);
    push('Secteur', offer.secteurActiviteLibelle || company.secteurActiviteLibelle);
    if (company.entrepriseAdaptee === true) push('Statut', 'Entreprise adaptée');
    if (company.employeurHandiEngage === true || offer.employeurHandiEngage === true) {
      push('Handicap', 'Employeur handi-engagé');
    }

    const partner = offer.origineOffre?.partenaires?.[0];
    if (partner?.nom && plainText(partner.nom) !== plainText(company.nom || '')) {
      push('Diffuseur', partner.nom);
    }
    if (!company.url) push('Site du diffuseur', partner?.url);
    return facts;
  }

  function logoHtml(logo, className = 'job-card-logo') {
    if (!logo?.src) return '';
    return `<div class="${className}"><img src="${esc(logo.src)}" alt="${esc(logo.alt)}" loading="lazy" decoding="async"></div>`;
  }

  function getLocationStatus(offer, inputLocationVal, geo, selectDistanceVal) {
    const rawLieu = offer.lieuTravail?.libelle || 'France';
    if (!inputLocationVal || !inputLocationVal.trim()) {
      return {
        badgeText: '',
        badgeClass: 'tag',
        status: 'neutral',
        hidden: true
      };
    }

    const inputNorm = normalizeString(inputLocationVal);
    const lieuNorm = normalizeString(rawLieu);
    const maxDist = parseInt(selectDistanceVal || '10', 10);

    if (offer.lieuTravail && typeof offer.lieuTravail.distance === 'number') {
      const dist = offer.lieuTravail.distance;
      if (dist === 0) {
        return {
          badgeText: `✔ ${rawLieu}`,
          badgeClass: 'tag tag-contract-match',
          status: 'exact'
        };
      }
      if (dist <= maxDist) {
        return {
          badgeText: `👀 ${rawLieu} (+${dist} km)`,
          badgeClass: 'tag tag-nearby',
          status: 'nearby'
        };
      }
      return {
        badgeText: `❌ ${rawLieu} (+${dist} km)`,
        badgeClass: 'tag tag-contract-mismatch',
        status: 'out'
      };
    }

    const isExact =
      lieuNorm.includes(inputNorm)
      || inputNorm.includes(lieuNorm)
      || (geo && geo.type === 'commune' && offer.lieuTravail?.commune === geo.value)
      || (geo && geo.type === 'departement' && offer.lieuTravail?.dept === geo.value);

    if (isExact) {
      return {
        badgeText: `✔ ${rawLieu}`,
        badgeClass: 'tag tag-contract-match',
        status: 'exact'
      };
    }

    return {
      badgeText: `❌ ${rawLieu}`,
      badgeClass: 'tag tag-contract-mismatch',
      status: 'out'
    };
  }

  function controlLabel(input) {
    if (!input) return '';
    const label = input.closest('label');
    return (label ? label.textContent : input.value).replace(/\s+/g, ' ').trim();
  }

  function mismatchSelectionLabel(labels, severalLabel) {
    const clean = labels.map((label) => String(label || '').trim()).filter(Boolean);
    if (clean.length <= 1) return clean[0] || severalLabel;
    return severalLabel;
  }

  function choiceBadge(text, matched) {
    if (!text) return null;
    return {
      text: `${matched ? '✔' : '❌'} ${text}`,
      className: matched ? 'tag tag-contract-match' : 'tag tag-contract-mismatch'
    };
  }

  function parseLooseNumber(value) {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function contractTypeMatches(offer, code) {
    if (offer.typeContrat === code) return true;
    if (code === 'CCE' && (offer.typeContrat === 'CCE' || offer.typeContrat === 'LIB')) return true;
    const lib = String(offer.typeContratLibelle || '').toLowerCase();
    return lib.includes(String(code).toLowerCase());
  }

  function contractMonths(offer) {
    const label = `${offer.dureeContratLibelle || ''}`;
    const months = label.match(/(\d+(?:[.,]\d+)?)\s*mois/i);
    if (months) return Number(months[1].replace(',', '.'));
    return null;
  }

  function contractBadge(offer, filters) {
    const selected = filters.typeContrat || [];
    const rawContrat = offer.typeContratLibelle || offer.typeContrat || 'CDI';
    const min = parseLooseNumber(filters.dureeContratMin);
    const max = parseLooseNumber(filters.dureeContratMax);
    const durationActive = min != null || max != null;
    if (!selected.length && !durationActive) {
      return { text: rawContrat, className: 'tag' };
    }
    const typeMatch = !selected.length || selected.some((code) => contractTypeMatches(offer, code));
    const months = contractMonths(offer);
    const durationMatch = !durationActive
      || (months != null && (min == null || months >= min) && (max == null || months <= max));
    if (typeMatch && durationMatch) {
      return { text: `✔ ${rawContrat}`, className: 'tag tag-contract-match' };
    }
    const misses = [];
    if (!typeMatch) selected.forEach((code) => {
      const input = document.querySelector(`input[name="typeContrat"][value="${code}"]`);
      misses.push(controlLabel(input) || code);
    });
    if (!durationMatch) misses.push('Durée du contrat souhaitée');
    return choiceBadge(mismatchSelectionLabel(misses, 'Type de contrat souhaité'), false);
  }

  function weeklyScheduleMatches(offer, value) {
    if (value === 'any') return true;
    const label = String(offer.dureeTravailLibelle || offer.dureeTravailLibelleConverti || '').toLowerCase();
    const hasLabel = Boolean(label.trim());
    if (value === '1') return hasLabel && !label.includes('partiel');
    if (value === '2') return hasLabel && label.includes('partiel');
    return false;
  }

  function weeklyHours(offer) {
    const match = String(offer.dureeTravailLibelle || offer.dureeTravailLibelleConverti || '').match(/(\d+(?:[.,]\d+)?)\s*h/i);
    if (!match) return null;
    return Number(match[1].replace(',', '.'));
  }

  function weeklyBadge(offer, filters) {
    const selected = filters.dureeHebdo || [];
    const min = parseLooseNumber(filters.dureeHebdoMin);
    const max = parseLooseNumber(filters.dureeHebdoMax);
    const rangeActive = min != null || max != null;
    const scheduleActive = selected.length > 0 && !selected.includes('any');
    if (!scheduleActive && !rangeActive) return null;
    const typeMatch = !scheduleActive || selected.some((value) => weeklyScheduleMatches(offer, value));
    const hours = weeklyHours(offer);
    const rangeMatch = !rangeActive
      || (hours != null && (min == null || hours >= min) && (max == null || hours <= max));
    if (typeMatch && rangeMatch) {
      return choiceBadge(offer.dureeTravailLibelle || 'Temps de travail', true);
    }
    const misses = [];
    if (!typeMatch) {
      selected.filter((value) => value !== 'any').forEach((value) => {
        const input = document.querySelector(`input[name="dureeHebdo"][value="${value}"]`);
        misses.push(controlLabel(input) || value);
      });
    }
    if (!rangeMatch) misses.push('Plage d\'heures souhaitée');
    return choiceBadge(mismatchSelectionLabel(misses, 'Temps de travail souhaité'), false);
  }

  function dateBadge(offer, filters) {
    const value = filters.dureeConservation;
    if (!value) return null;
    const input = document.querySelector(`input[name="dureeConservation"][value="${value}"]`);
    const created = Date.parse(offer.dateCreation);
    const ageDays = (Date.now() - created) / (24 * 60 * 60 * 1000);
    const matched = Number.isFinite(created) && ageDays <= Number(value);
    return choiceBadge(controlLabel(input) || value, matched);
  }

  function salaryAmount(libelle) {
    if (!libelle) return null;
    const normalized = String(libelle)
      .replace(/\u00a0/g, ' ')
      .replace(/(\d)\s+(?=\d{3}\b)/g, '$1')
      .replace(/,/g, '.');
    const match = normalized.match(/(\d+(?:\.\d+)?)\s*(?:€|euros?)/i)
      || normalized.match(/(\d+(?:\.\d+)?)/);
    return match ? Number(match[1]) : null;
  }

  function salaryPeriodUnit(code) {
    if (code === 'A') return 'an';
    if (code === 'H') return 'heure';
    if (code === 'C') return 'cachet';
    return 'mois';
  }

  function closeSalaryPeriodMenu() {
    if (!salaryPeriodMenu || !salaryPeriodBtn) return;
    salaryPeriodMenu.hidden = true;
    salaryPeriodBtn.setAttribute('aria-expanded', 'false');
  }

  function ensureSalaryPeriod(preferred) {
    const next = Object.prototype.hasOwnProperty.call(SALARY_PERIODS, preferred) ? preferred : 'M';
    if (selectPeriodeSalaire) selectPeriodeSalaire.value = next;
    if (salaryPeriodLabel) salaryPeriodLabel.textContent = SALARY_PERIODS[next];
    salaryPeriodMenu?.querySelectorAll('[role="option"]').forEach((option) => {
      option.setAttribute('aria-selected', option.getAttribute('data-value') === next ? 'true' : 'false');
    });
    return next;
  }

  function salaryBadge(offer, filters) {
    const min = parseLooseNumber(filters.salaireMin);
    if (min == null) return null;
    const libelle = offer.salaire?.libelle || '';
    const amount = salaryAmount(libelle);
    const period = filters.periodeSalaire || 'M';
    const detected = (() => {
      const text = String(libelle).toLowerCase();
      if (/horaire|\/\s*h\b|heure/.test(text)) return 'H';
      if (/annuel|\/\s*an\b|par an/.test(text)) return 'A';
      if (/cachet/.test(text)) return 'C';
      if (/mensuel|\/\s*mois\b|par mois/.test(text)) return 'M';
      return null;
    })();
    const amountOk = amount != null && amount >= min;
    const periodOk = !detected || detected === period;
    if (amountOk && periodOk) return choiceBadge(libelle || 'Salaire', true);
    return choiceBadge(`${filters.salaireMin} € brut / ${salaryPeriodUnit(period)}`, false);
  }

  function updateSalaryNetHint() {
    if (!salaryNetHint) return;
    const period = ensureSalaryPeriod(selectPeriodeSalaire?.value || 'M');
    const raw = String(inputSalaire?.value || '').trim();
    const brut = Number.parseFloat(raw.replace(',', '.'));
    if (!raw || !Number.isFinite(brut) || brut <= 0) {
      salaryNetHint.hidden = true;
      salaryNetHint.textContent = '';
      return;
    }
    const net = Math.round(brut * 0.78);
    salaryNetHint.textContent = `≈ ${net.toLocaleString('fr-FR')} € net / ${salaryPeriodUnit(period)} (estimation)`;
    salaryNetHint.hidden = false;
  }

  function otherBadges(offer, filters) {
    const badges = [];
    if (filters.origineOffre === '1') {
      const direct = offer.origineOffre?.origine === '1' || !offer.origineOffre?.partenaires?.length;
      if (!direct) badges.push(choiceBadge('Uniquement France Travail', false));
    }
    if (filters.offresManqueCandidats) {
      badges.push(choiceBadge('Parmi les 1ers à postuler', Boolean(offer.offresManqueCandidats)));
    }
    const handicap = [];
    if (filters.employeursHandiEngages) {
      handicap.push(['Employeur handi-engagé', Boolean(offer.entreprise?.employeurHandiEngage || offer.employeurHandiEngage)]);
    }
    if (filters.entreprisesAdaptees) {
      handicap.push(['Entreprise adaptée', Boolean(offer.entreprise?.entrepriseAdaptee || offer.entrepriseAdaptee)]);
    }
    if (filters.accessibleTH) {
      handicap.push(['Accessible TH', offer.accessibleTH === true]);
    }
    if (handicap.length) {
      const hit = handicap.find((item) => item[1]);
      if (hit) badges.push(choiceBadge(hit[0], true));
      else badges.push(choiceBadge(mismatchSelectionLabel(handicap.map((item) => item[0]), 'Handicap souhaité'), false));
    }
    return badges;
  }

  function extraFilterBadges(offer, filters) {
    return [
      weeklyBadge(offer, filters),
      dateBadge(offer, filters),
      salaryBadge(offer, filters),
      ...otherBadges(offer, filters)
    ].filter(Boolean);
  }

  function badgesHtml(badges) {
    return badges.map((item) => `<span class="${item.className}">${esc(item.text)}</span>`).join('');
  }

  function scheduleFetchJobs(options = {}) {
    clearTimeout(jobsFetchTimer);
    jobsFetchTimer = setTimeout(() => fetchJobs(options), 300);
  }

  async function fetchJobs({ pushUrl = true } = {}) {
    clearTimeout(jobsFetchTimer);
    jobsFetchController?.abort();
    const controller = new AbortController();
    jobsFetchController = controller;

    jobsLoadingGrid.style.display = 'flex';
    jobsContainer.style.display = 'none';
    emptyState.style.display = 'none';
    geoResolvedBadge.style.display = 'none';
    resultsCountText.textContent = 'Recherche en cours…';

    const filters = readFiltersFromForm();
    const params = filtersToParams(filters);
    if (pushUrl) syncUrl(filters);

    try {
      const res = await fetch(`/api/offres?${params}`, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.error) {
        jobsLoadingGrid.style.display = 'none';
        emptyState.style.display = 'block';
        emptyState.innerHTML = `
          <div class="empty-icon">⏳</div>
          <h3>Actualisation en cours</h3>
          <p>Le service se met à jour, réessayez dans un instant.</p>
          <button type="button" class="btn-reset" id="btn-retry-search">Réessayer</button>
        `;
        resultsCountText.textContent = "Service en cours d'actualisation";
        document.getElementById('btn-retry-search')?.addEventListener('click', () => fetchJobs());
        return;
      }

      currentOffers = data.resultats || [];
      lastGeo = data.geoResolue || null;
      renderJobs(currentOffers, data.total || currentOffers.length, lastGeo, filters);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      jobsLoadingGrid.style.display = 'none';
      emptyState.style.display = 'block';
      emptyState.innerHTML = `
        <div class="empty-icon">📡</div>
        <h3>Connexion momentanément indisponible</h3>
        <p>Veuillez rafraîchir la page.</p>
        <button type="button" class="btn-reset" id="btn-retry-search">Réessayer</button>
      `;
      resultsCountText.textContent = 'Erreur de connexion';
      document.getElementById('btn-retry-search')?.addEventListener('click', () => fetchJobs());
    }
  }

  function renderJobs(offers, totalCount, geo, filters) {
    jobsLoadingGrid.style.display = 'none';
    const activeFilters = filters || readFiltersFromForm();

    if (geo?.label) {
      const distVal = selectDistance?.value;
      const dist = (distVal && distVal !== '0') ? ` (+${distVal} km)` : '';
      geoResolvedBadge.textContent = `📍 ${geo.label}${geo.type === 'commune' ? dist : ''}`;
      geoResolvedBadge.style.display = 'inline-block';
    } else if (activeFilters.localisation) {
      geoResolvedBadge.textContent = `📍 ${activeFilters.localisation}`;
      geoResolvedBadge.style.display = 'inline-block';
    }

    if (!offers.length) {
      emptyState.innerHTML = `
        <div class="empty-icon">🔍</div>
        <h3>Aucune offre ne correspond à ces critères</h3>
        <p>Essayez d'élargir la recherche géographique ou de retirer des filtres.</p>
        <button type="button" class="btn-reset" id="btn-reset-filters">Voir toutes les offres</button>
      `;
      emptyState.style.display = 'block';
      jobsContainer.style.display = 'none';
      jobsContainer.innerHTML = '';
      resultsCountText.textContent = '0 offre trouvée';
      document.getElementById('btn-reset-filters')?.addEventListener('click', resetFilters);
      return;
    }

    emptyState.style.display = 'none';
    jobsContainer.innerHTML = '';
    jobsContainer.style.display = 'flex';

    const formattedCount = totalCount.toLocaleString('fr-FR');
    resultsCountText.textContent = `${formattedCount} offre${totalCount > 1 ? 's' : ''} disponible${totalCount > 1 ? 's' : ''}`;

    offers.forEach((offer) => {
      const card = document.createElement('article');
      const entreprise = offer.entreprise?.nom ? esc(offer.entreprise.nom) : '';
      const origin = getOriginDetails(offer);
      const originLogo = origin.logoSrc ? { src: origin.logoSrc, alt: origin.logoAlt } : null;
      card.className = originLogo ? 'job-card' : 'job-card job-card--no-logo';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Voir l'offre : ${offer.intitule}`);
      const locStatus = getLocationStatus(offer, activeFilters.localisation, geo, activeFilters.distance);
      const contrat = contractBadge(offer, activeFilters);
      const extraBadges = extraFilterBadges(offer, activeFilters);
      const salaire = offer.salaire?.libelle || 'Rémunération selon profil';

      const locBadge = locStatus.hidden
        ? ''
        : `<span class="${locStatus.badgeClass}">${esc(locStatus.badgeText)}</span>`;

      card.innerHTML = `
        ${logoHtml(originLogo)}
        <div class="job-card-body">
          <div class="card-tags">
            <span class="${contrat.className}">${esc(contrat.text)}</span>
            ${badgesHtml(extraBadges)}
            ${locBadge}
            <span class="tag ${origin.className}">${esc(origin.label)}</span>
          </div>
          <h3 class="card-title">${esc(offer.intitule)}</h3>
          ${entreprise ? `<p class="card-company">${entreprise}</p>` : ''}
          ${offer.toujoursPubliee ? `<p class="offer-age-warning">Cette offre a plus d'un mois. Elle est toujours en ligne, mais ce n'est plus une annonce de première jeunesse.</p>` : ''}
        </div>
        <div class="job-card-side">
          <span class="card-date">${formatDate(offer.dateCreation)}</span>
          <span class="card-salary">${esc(salaire)}</span>
          <span class="card-cta">Consulter →</span>
        </div>
      `;

      card.addEventListener('click', () => openModal(offer, activeFilters, geo));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(offer, activeFilters, geo);
        }
      });

      jobsContainer.appendChild(card);
    });
  }

  function openModal(offer, filters, geo) {
    const activeFilters = filters || readFiltersFromForm();
    const origin = getOriginDetails(offer);
    const locStatus = getLocationStatus(offer, activeFilters.localisation, geo || lastGeo, activeFilters.distance);
    const contrat = contractBadge(offer, activeFilters);
    const extraHost = document.getElementById('modal-filter-tags');
    if (extraHost) extraHost.innerHTML = badgesHtml(extraFilterBadges(offer, activeFilters));

    modalTitle.textContent = offer.intitule;
    const ageWarning = document.getElementById('modal-age-warning');
    if (ageWarning) ageWarning.hidden = !offer.toujoursPubliee;
    modalCompany.textContent = offer.entreprise?.nom
      ? `${offer.entreprise.nom} · ${offer.lieuTravail?.libelle || 'France'}`
      : (offer.lieuTravail?.libelle || 'France');

    modalTagContrat.textContent = contrat.text;
    modalTagContrat.className = contrat.className;
    const hasLieu = Boolean(locStatus.badgeText);
    modalTagLieu.hidden = !hasLieu;
    modalTagLieu.textContent = hasLieu ? locStatus.badgeText : '';
    modalTagLieu.className = hasLieu ? locStatus.badgeClass : 'tag';
    if (modalTagOrigine) {
      modalTagOrigine.textContent = origin.label;
      modalTagOrigine.className = `tag ${origin.className}`;
    }
    const modalOriginLogo = document.getElementById('modal-origin-logo');
    if (modalOriginLogo) {
      if (origin.logoSrc) {
        modalOriginLogo.hidden = false;
        modalOriginLogo.innerHTML = `<img src="${esc(origin.logoSrc)}" alt="${esc(origin.logoAlt)}" loading="lazy" decoding="async">`;
      } else {
        modalOriginLogo.hidden = true;
        modalOriginLogo.innerHTML = '';
      }
    }
    modalSalary.textContent = offer.salaire?.libelle || 'Non précisé';
    modalHours.textContent = offer.dureeTravailLibelle || 'Temps plein';
    modalDate.textContent = formatDate(offer.dateCreation);
    modalRef.textContent = offer.id || 'N/A';
    modalDesc.innerHTML = renderMarkdown(offer.description || '');

    const isDirect = offer.origineOffre?.origine === '1' || !offer.origineOffre?.partenaires?.length;
    const applyUrl = offer.urlPostuler || (isDirect
      ? `https://candidat.francetravail.fr/offres/recherche/detail.detailstandalone.postuler.contact:chargercontact?t:ac=${offer.id}`
      : (offer.origineOffre?.urlOrigine || `https://candidat.francetravail.fr/offres/recherche/detail/${offer.id}`));
    modalApplyBtn.href = applyUrl;

    const companyNameEl = document.getElementById('modal-company-name');
    const companyPlaceEl = document.getElementById('modal-company-place');
    const companyLogoEl = document.getElementById('modal-company-logo');
    const companyName = offer.entreprise?.nom || 'Entreprise non communiquée';
    const companyPlace = offer.lieuTravail?.libelle || 'Localisation non précisée';
    if (companyNameEl) companyNameEl.textContent = companyName;
    if (companyPlaceEl) companyPlaceEl.textContent = companyPlace;

    const companyLogoUrl = getCompanyLogoUrl(offer);
    if (companyLogoEl) {
      if (companyLogoUrl) {
        companyLogoEl.hidden = false;
        companyLogoEl.innerHTML = `<img src="${esc(companyLogoUrl)}" alt="Logo ${esc(companyName)}" loading="lazy" decoding="async">`;
      } else {
        companyLogoEl.hidden = true;
        companyLogoEl.innerHTML = '';
      }
    }

    const factsEl = document.getElementById('modal-company-facts');
    if (factsEl) {
      const facts = collectCompanyFacts(offer);
      factsEl.innerHTML = facts.map((fact) => {
        const value = fact.href
          ? `<a href="${esc(fact.href)}" target="_blank" rel="noopener noreferrer">${esc(fact.text)}</a>`
          : esc(fact.text);
        return `<div><dt>${esc(fact.label)}</dt><dd>${value}</dd></div>`;
      }).join('');
      factsEl.hidden = facts.length === 0;
    }

    const mapPlaceholder = document.getElementById('modal-map-placeholder');
    if (mapPlaceholder) {
      const mapText = document.getElementById('modal-map-placeholder-text');
      mapPlaceholder.dataset.lat = offer.lieuTravail?.latitude || '';
      mapPlaceholder.dataset.lon = offer.lieuTravail?.longitude || '';
      mapPlaceholder.dataset.address = offer.lieuTravail?.libelle || '';
      if (mapText) {
        mapText.textContent = offer.lieuTravail?.libelle
          ? `Emplacement : ${offer.lieuTravail.libelle}`
          : 'Emplacement de l’entreprise';
      }
    }

    jobModal.style.display = 'grid';
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    jobModal.style.display = 'none';
    document.body.style.overflow = '';
  }

  function resetFilters() {
    inputKeywords.value = '';
    inputLocation.value = '';
    selectDistance.value = '10';
    setCheckedValues('typeContrat', []);
    setCheckedValues('dureeHebdo', []);
    const allDates = document.querySelector('input[name="dureeConservation"][value=""]');
    if (allDates) allDates.checked = true;
    if (checkFtOnly) checkFtOnly.checked = false;
    if (inputContratMin) inputContratMin.value = '';
    if (inputContratMax) inputContratMax.value = '';
    if (inputHeuresMin) inputHeuresMin.value = '';
    if (inputHeuresMax) inputHeuresMax.value = '';
    if (inputSalaire) inputSalaire.value = '';
    ensureSalaryPeriod('M');
    updateSalaryNetHint();
    if (checkPremiers) checkPremiers.checked = false;
    if (checkHandiEngage) checkHandiEngage.checked = false;
    if (checkEntrepriseAdaptee) checkEntrepriseAdaptee.checked = false;
    if (checkTH) checkTH.checked = false;
    emptyState.style.display = 'none';
    geoResolvedBadge.style.display = 'none';
    closeAllFilterDropdowns();
    updateFilterDropdownBadges();
    fetchJobs();
  }

  inputLocation.addEventListener('input', () => {
    clearTimeout(suggestTimeout);
    const q = inputLocation.value.trim();
    if (q.length < 2) {
      geoSuggestions.style.display = 'none';
      return;
    }

    suggestTimeout = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geo-suggest?q=${encodeURIComponent(q)}`);
        if (!res.ok) return;
        const items = await res.json();
        if (!items.length) {
          geoSuggestions.style.display = 'none';
          return;
        }

        geoSuggestions.innerHTML = '';
        items.forEach((item) => {
          const row = document.createElement('div');
          row.className = 'suggestion-item';
          row.setAttribute('role', 'option');
          row.innerHTML = `
            <span class="suggestion-title">${esc(item.valeur || item.nom)}</span>
            <span class="suggestion-badge ${item.type === 'Région' ? 'region' : ''}">${esc(item.type)}</span>
          `;
          row.addEventListener('click', () => {
            inputLocation.value = item.nom;
            geoSuggestions.style.display = 'none';
            fetchJobs();
          });
          geoSuggestions.appendChild(row);
        });
        geoSuggestions.style.display = 'flex';
      } catch {
        geoSuggestions.style.display = 'none';
      }
    }, 250);
  });

  document.addEventListener('click', (e) => {
    if (!inputLocation.contains(e.target) && !geoSuggestions.contains(e.target)) {
      geoSuggestions.style.display = 'none';
    }
  });

  modalCloseBtn.addEventListener('click', closeModal);
  btnModalCancel.addEventListener('click', closeModal);
  jobModal.addEventListener('click', (e) => {
    if (e.target === jobModal) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const openFilter = document.querySelector('.filter-dd-btn[aria-expanded="true"]');
    if (openFilter) {
      closeAllFilterDropdowns();
      return;
    }
    closeModal();
  });

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    geoSuggestions.style.display = 'none';
    fetchJobs();
  });

  inputSalaire?.addEventListener('input', () => {
    updateSalaryNetHint();
    updateFilterDropdownBadges();
    scheduleFetchJobs();
  });
  inputSalaire?.addEventListener('change', () => {
    updateSalaryNetHint();
  });

  salaryPeriodBtn?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!salaryPeriodMenu) return;
    const willOpen = salaryPeriodMenu.hidden;
    closeSalaryPeriodMenu();
    if (willOpen) {
      salaryPeriodMenu.hidden = false;
      salaryPeriodBtn.setAttribute('aria-expanded', 'true');
    }
  });

  salaryPeriodMenu?.querySelectorAll('[role="option"]').forEach((option) => {
    option.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      ensureSalaryPeriod(option.getAttribute('data-value') || 'M');
      closeSalaryPeriodMenu();
      updateSalaryNetHint();
      if (String(inputSalaire?.value || '').trim()) {
        updateFilterDropdownBadges();
        scheduleFetchJobs();
      }
    });
  });

  filterDropdowns?.querySelectorAll('.filter-dd-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.id.replace(/^dd-btn-/, '');
      closeSalaryPeriodMenu();
      toggleFilterDropdown(key);
      if (key === 'salaire') {
        ensureSalaryPeriod(selectPeriodeSalaire?.value || 'M');
        updateSalaryNetHint();
      }
    });
  });

  document.addEventListener('click', (e) => {
    if (!salaryPeriodBtn?.contains(e.target) && !salaryPeriodMenu?.contains(e.target)) {
      closeSalaryPeriodMenu();
    }
    if (!filterDropdowns?.contains(e.target)) {
      closeAllFilterDropdowns();
    }
  });

  window.addEventListener('resize', repositionOpenFilter);
  window.addEventListener('scroll', repositionOpenFilter, true);

  const liveFilterSelectors = [
    '#search-distance',
    '#filter-dropdowns input',
    '#filter-dropdowns select'
  ].join(',');
  document.querySelectorAll(liveFilterSelectors).forEach((el) => {
    el.addEventListener('change', () => {
      updateFilterDropdownBadges();
      scheduleFetchJobs();
    });
  });

  btnResetFilters?.addEventListener('click', resetFilters);

  window.addEventListener('popstate', () => {
    const filters = paramsToFilters(new URLSearchParams(window.location.search));
    applyFiltersToForm(filters);
    fetchJobs({ pushUrl: false });
  });

  fetch('/api/status')
    .then((r) => r.json())
    .then((data) => {
      const banner = document.getElementById('maintenance-banner');
      const bannerText = document.getElementById('maintenance-text');
      const bannerClose = document.getElementById('maintenance-close-btn');
      if (data?.maintenanceMode && banner && bannerText) {
        bannerText.textContent = data.maintenanceMessage
          || 'L’API France Travail est temporairement suspendue. Les offres affichées proviennent du cache local.';
        banner.style.display = 'block';
        bannerClose?.addEventListener('click', () => {
          banner.style.display = 'none';
        });
      }
    })
    .catch(() => {});

  ensureSalaryPeriod('M');
  const initialFilters = paramsToFilters(new URLSearchParams(window.location.search));
  applyFiltersToForm(initialFilters);
  if (hasActiveFilters(initialFilters)) {
    syncUrl(initialFilters, true);
  } else if (window.location.search) {
    window.history.replaceState({}, '', window.location.pathname);
  }
  fetchJobs({ pushUrl: false });
});
