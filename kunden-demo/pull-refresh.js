/* Pull-to-refresh only starts with one finger at the top of a touch viewport. */
(() => {
  'use strict';
  if (!navigator.maxTouchPoints || !CSS.supports('overscroll-behavior-y','contain')) return;
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const protect = Boolean(document.querySelector('#inquiry, #status-form'));
  const THRESHOLD = 92;
  const top = () => (document.scrollingElement?.scrollTop ?? window.scrollY) <= 1;
  let gesture = null, badge, label, loading = false, finishTimer, fallbackTimer, settleTimer;
  function show(state, distance) {
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'rh-refresh';
      badge.setAttribute('aria-hidden', 'true');
      const icon = document.createElement('img');
      icon.src = 'logo.svg';
      icon.alt = '';
      icon.width = 35;
      icon.height = 35;
      label = document.createElement('span');
      badge.append(icon,label);
      document.body.append(badge);
    }
    clearTimeout(settleTimer);
    const offset = Math.min(104, Math.round(distance <= THRESHOLD ? distance * .78 : THRESHOLD * .78 + (distance-THRESHOLD)*.27));
    root.dataset.rhPull = state;
    root.style.setProperty('--rh-pull-offset', offset+'px');
    root.style.setProperty('--rh-band-offset', offset+'px');
    badge.dataset.state = state;
    badge.toggleAttribute('data-room', offset >= 26);
    const message = {
      pull:(window.RohLang?RohLang.t('Zum Neuladen ziehen'):'Zum Neuladen ziehen'),
      ready:(window.RohLang?RohLang.t('Loslassen zum Neuladen'):'Loslassen zum Neuladen'),
      loading:(window.RohLang?RohLang.t('Wird neu geladen …'):'Wird neu geladen …'),
      protected:(window.RohLang?RohLang.t('Deine Eingaben bleiben erhalten'):'Deine Eingaben bleiben erhalten')
    }[state];
    if (label.textContent !== message) label.textContent = message;
    badge.style.setProperty('--rh-pull-fill', Math.min(100,Math.round(distance/THRESHOLD*100))+'%');
  }
  function hide(settle = true) {
    if (!badge) return;
    clearTimeout(settleTimer);
    badge.dataset.state = 'idle';
    root.style.removeProperty('--rh-pull-offset');
    const clear = () => {
      delete root.dataset.rhPull;
      root.style.removeProperty('--rh-band-offset');
    };
    if (settle && !reduced.matches && root.dataset.rhPull) {
      root.dataset.rhPull = 'settling';
      settleTimer = setTimeout(clear,215);
    } else clear();
  }
  function cancel() {
    gesture = null;
    if (!loading) hide();
  }
  root.classList.add('rh-touch-refresh');
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || loading || !top()) { cancel(); return; }
    const p = e.touches[0];
    const el = e.target;
    if (!el.closest || el.closest('a,button,input,textarea,select,summary,label,[contenteditable],[role="button"],.skip') ||
        p.clientX < 24 || p.clientX > innerWidth-24 ||
        (window.visualViewport?.scale ?? 1) > 1.01) return;
    if (getSelection()?.type === 'Range') return;
    for (let node = el; node && node !== document.body; node = node.parentElement) {
      if (node.scrollHeight > node.clientHeight+1 && /^(auto|scroll)$/.test(getComputedStyle(node).overflowY)) return;
    }
    gesture = {x:p.clientX,y:p.clientY,id:p.identifier,distance:0,locked:false};
  }, {passive:true});
  document.addEventListener('touchmove', e => {
    if (!gesture || loading) return;
    const p = e.touches[0];
    if (e.touches.length !== 1 || p.identifier !== gesture.id || !top() || !e.cancelable) { cancel(); return; }
    const dy = p.clientY-gesture.y;
    const dx = Math.abs(p.clientX-gesture.x);
    if (!gesture.locked) {
      if (dy < -6 || (dx > 12 && dx >= Math.abs(dy))) { cancel(); return; }
      if (dy < 12 || dy < dx*1.25) return;
      gesture.locked = true;
    }
    e.preventDefault();
    gesture.distance = Math.max(0,dy);
    if (dy < 8) hide(false);
    else show(protect?'protected':dy>=THRESHOLD?'ready':'pull',dy);
  }, {passive:false});
  document.addEventListener('touchend', e => {
    const current = gesture;
    if (!current) return;
    const finger = Array.from(e.changedTouches).find(p => p.identifier === current.id);
    // Browser may merge the final coordinates into touchend. Re-check the threshold.
    const distance = finger ? Math.min(current.distance, finger.clientY-current.y) : 0;
    if (protect || !current.locked || distance < THRESHOLD || !top()) { cancel(); return; }
    gesture = null;
    loading = true;
    show('loading', Math.max(THRESHOLD,current.distance));
    finishTimer = setTimeout(() => location.reload(), reduced.matches ? 80 : 160);
    fallbackTimer = setTimeout(() => { loading = false; hide(); }, 6500);
  }, {passive:true});
  document.addEventListener('touchcancel',cancel,{passive:true});
  window.addEventListener('pagehide', () => {
    clearTimeout(finishTimer);
    clearTimeout(fallbackTimer);
    loading = false;
    gesture = null;
    hide(false);
  });
})();
