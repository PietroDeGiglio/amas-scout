import { getRoster, getCurrent, getHistory, persist } from './store.js';
import { homeView, rosterView, archiveView, loadAllArchived } from './views/home.js';
import { setupView } from './views/setup.js';
import { liveView } from './views/live.js';
import { reportView } from './views/report.js';
import { h } from './ui.js';

const app = { roster: getRoster(), match: getCurrent() };
const outlet = document.getElementById('app');

async function route() {
  const hash = location.hash || '#/';
  const [, a, b, c] = hash.split('/');
  document.querySelectorAll('.sheet-back').forEach((el) => el.remove());
  document.documentElement.classList.remove('locked');
  let view;
  try {
    if (a === 'nuova') view = setupView(app);
    else if (a === 'live') view = liveView(app);
    else if (a === 'report') view = app.match ? reportView(app, [app.match], { current: true }) : homeView(app);
    else if (a === 'rosa') view = rosterView(app);
    else if (a === 'archivio') view = await archiveView(app);
    else if (a === 'stagione') view = reportView(app, await loadAllArchived(), { title: 'Stagione', back: '#/archivio' });
    else if (a === 'partita') view = reportView(app, [await loadMatch(b, decodeURIComponent(c || ''))], { back: '#/archivio' });
    else view = homeView(app);
  } catch (e) {
    console.error(e);
    view = h('main', { class: 'page' }, h('p', { class: 'empty' }, 'Non riesco ad aprire questa pagina. Se sei offline, la partita pubblicata non è ancora salvata sul dispositivo.'), h('a', { class: 'btn ghost', href: '#/' }, 'Torna alla home'));
  }
  outlet.replaceChildren(view);
  document.body.dataset.view = a || 'home';
  window.scrollTo(0, 0);
}

async function loadMatch(src, id) {
  if (src === 'local') {
    const m = getHistory().find((x) => x.id === id);
    if (!m) throw new Error('non trovata');
    return m;
  }
  const r = await fetch(`data/matches/${id}`);
  if (!r.ok) throw new Error('non trovata');
  return r.json();
}

window.addEventListener('hashchange', route);
route();
persist();

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
if ('serviceWorker' in navigator && !isLocal) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // Nuova versione installata: ricarica una volta (i dati della partita sono già salvati).
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) location.reload(); });
} else if (isLocal) {
  navigator.serviceWorker?.getRegistrations().then((rs) => rs.forEach((r) => r.unregister()));
}
