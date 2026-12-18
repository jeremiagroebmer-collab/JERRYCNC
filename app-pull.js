/* Rohling: Runterziehen zum Neuladen. Nur in der App auf dem Home-Bildschirm (dort fehlt der Neu-laden-Knopf des Browsers).
   Nie bei offenem Fenster, im Chat-Verlauf, in Eingabefeldern oder in scrollbaren Bereichen, damit nichts verloren geht. */
(() => {
  'use strict';
  const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  if (!standalone || !navigator.maxTouchPoints) return;
  const THRESHOLD = 90, root = document.documentElement;
  const top = () => (document.scrollingElement?.scrollTop ?? window.scrollY) <= 1;
  const busy = () => document.querySelector('dialog[open]') || (document.getElementById('cloudAuth') && !document.getElementById('cloudAuth').hidden);
  let g = null, badge, label, loading = false;
  function show(state, d) {
    if (!badge) {
      badge = document.createElement('div'); badge.className = 'app-pull'; badge.setAttribute('aria-hidden', 'true');
      const img = document.createElement('img'); img.src = 'logo.svg'; img.alt = ''; img.width = 26; img.height = 26;
      label = document.createElement('span'); badge.append(img, label); document.body.append(badge);
    }
    badge.dataset.state = state;
    badge.style.setProperty('--pull', Math.min(96, Math.round(d * .6)) + 'px');
    badge.style.setProperty('--fill', Math.min(100, Math.round(d / THRESHOLD * 100)) + '%');
    label.textContent = state === 'ready' ? 'Loslassen zum Neuladen' : state === 'loading' ? 'Wird neu geladen …' : 'Zum Neuladen ziehen';
  }
  function hide() { if (badge) badge.dataset.state = 'idle'; }
  function cancel() { g = null; if (!loading) hide(); }
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || loading || !top() || busy()) { cancel(); return; }
    const el = e.target, p = e.touches[0];
    if (!el.closest || el.closest('input,textarea,select,[contenteditable],.chat-log,.chat-list,dialog,.cloud-auth,.profile-menu')) return;
    for (let n = el; n && n !== document.body; n = n.parentElement)
      if (n.scrollHeight > n.clientHeight + 1 && /^(auto|scroll)$/.test(getComputedStyle(n).overflowY)) return;
    g = { x: p.clientX, y: p.clientY, id: p.identifier, d: 0, locked: false };
  }, { passive: true });
  document.addEventListener('touchmove', e => {
    if (!g || loading) return;
    const p = e.touches[0];
    if (e.touches.length !== 1 || p.identifier !== g.id || !top() || !e.cancelable) { cancel(); return; }
    const dy = p.clientY - g.y, dx = Math.abs(p.clientX - g.x);
    if (!g.locked) {
      if (dy < -6 || (dx > 12 && dx >= Math.abs(dy))) { cancel(); return; }
      if (dy < 14 || dy < dx * 1.25) return;
      g.locked = true;
    }
    e.preventDefault();
    g.d = Math.max(0, dy);
    show(dy >= THRESHOLD ? 'ready' : 'pull', dy);
  }, { passive: false });
  document.addEventListener('touchend', () => {
    const c = g; g = null;
    if (!c || !c.locked || c.d < THRESHOLD || !top() || busy()) { cancel(); return; }
    loading = true; show('loading', c.d);
    setTimeout(() => location.reload(), 150);
    setTimeout(() => { loading = false; hide(); }, 6000);
  }, { passive: true });
  document.addEventListener('touchcancel', cancel, { passive: true });
  root.classList.add('app-pull-on');
})();
