document.addEventListener('DOMContentLoaded', () => {
  const slots = document.querySelectorAll('[data-offers-updated]');
  if (!slots.length) return;

  function apply(iso) {
    const parsed = Date.parse(iso || '');
    const label = Number.isFinite(parsed)
      ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }).format(new Date(parsed))
      : 'date indisponible';
    slots.forEach((slot) => {
      slot.textContent = label;
      if (Number.isFinite(parsed)) slot.setAttribute('datetime', new Date(parsed).toISOString());
    });
  }

  fetch('/api/status')
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => apply(data?.offersUpdatedAt))
    .catch(() => apply(null));
});
