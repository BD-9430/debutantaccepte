document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');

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

  const form = document.getElementById('home-search-form');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    const motsCles = document.getElementById('home-keywords')?.value.trim();
    const localisation = document.getElementById('home-location')?.value.trim();
    const distance = document.getElementById('home-distance')?.value || '10';
    if (motsCles) params.set('motsCles', motsCles);
    if (localisation) params.set('localisation', localisation);
    if (localisation || distance !== '10') params.set('distance', distance);
    const query = params.toString();
    window.location.href = query ? `/recherche.html?${query}` : '/recherche.html';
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
});
