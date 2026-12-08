// Piccole utility DOM senza framework.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

export function buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch {} }

let toastTimer;
export function toast(msg) {
  let t = $('#toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

// Pannello dal basso. Ritorna { el, close }.
export function sheet(content, { onClose, className = '' } = {}) {
  const panel = h('div', { class: `sheet ${className}`, role: 'dialog', 'aria-modal': 'true' }, content);
  const back = h('div', { class: 'sheet-back', onclick: (e) => { if (e.target === back) close(); } }, panel);
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  function close() {
    back.classList.remove('open');
    if (document.querySelectorAll('.sheet-back').length <= 1) document.documentElement.classList.remove('locked');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => back.remove(), 180);
    onClose?.();
  }
  document.addEventListener('keydown', onKey);
  document.body.append(back);
  document.documentElement.classList.add('locked');
  requestAnimationFrame(() => back.classList.add('open'));
  return { el: panel, close };
}

export function ask(text, okLabel = 'Conferma', { danger = false, detail = '' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); s.close(); } };
    const s = sheet(h('div', { class: 'ask' },
      h('h3', {}, text),
      detail && h('p', { class: 'muted' }, detail),
      h('div', { class: 'row-btns' },
        h('button', { class: 'btn ghost', onclick: () => finish(false) }, 'Annulla'),
        h('button', { class: `btn ${danger ? 'red' : 'blue'}`, onclick: () => finish(true) }, okLabel)),
    ), { onClose: () => { if (!done) { done = true; resolve(false); } } });
  });
}

export function avatar(p, size = 'md') {
  const initials = `${p.first?.[0] || ''}${p.last?.[0] || ''}`;
  return h('span', { class: `avatar ${size} role-${p.role}` },
    p.photo ? h('img', { src: p.photo, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }) : null,
    h('span', { class: 'initials' }, initials));
}

export function download(name, blob) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const slug = (s) => (s || '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/[\s_]+/g, '-');

// append che ignora null/false (come h()).
export function fill(el, ...kids) {
  el.append(...kids.flat(Infinity).filter((c) => c != null && c !== false));
  return el;
}
export function swap(el, ...kids) { el.replaceChildren(); return fill(el, ...kids); }
