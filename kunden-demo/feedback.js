/* Feedback zu Aktionen ergänzen; Navigation und Bedienung bleiben nativ. */
(() => {
  'use strict';
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  if (!Element.prototype.animate) return;
  const animations = new Map();
  const enter = [{opacity:.74, transform:'translateY(4px)'},{opacity:1,transform:'none'}];
  const pulse = [{boxShadow:'0 0 0 0 #357b5666'},{boxShadow:'0 0 0 5px #357b5600'}];
  function cue(el, frames = enter, duration = 200) {
    if (!el || el.hidden || preference.matches || !el.getClientRects().length) return;
    animations.get(el)?.cancel();
    const animation = el.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)'});
    animations.set(el,animation);
    const clear = () => { if (animations.get(el) === animation) animations.delete(el); };
    animation.finished.then(clear,clear);
  }
  preference.addEventListener?.('change', () => {
    if (preference.matches) for (const animation of animations.values()) animation.cancel();
  });
  document.addEventListener('toggle', e => {
    const details = e.target;
    if (details instanceof HTMLDetailsElement && details.open) {
      cue(details.querySelector(':scope > summary + *'));
    }
  }, true);
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('select')) cue(el,pulse,280);
    if (el.matches('fieldset.mode input[type="radio"]')) cue(el.closest('label'),pulse,280);
  });
  for (const result of document.querySelectorAll('.result[role="status"]')) {
    let last = result.textContent.trim();
    const observer = new MutationObserver(() => {
      const current = result.textContent.trim();
      if (current && current !== last) cue(result);
      last = current;
    });
    observer.observe(result,{childList:true,subtree:true,characterData:true});
  }
})();
