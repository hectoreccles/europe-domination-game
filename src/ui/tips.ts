// Explanations on hover or tap.
import { $ } from './core.ts';

/** The explanation showing (the element it explains), and whether the last pointer was a touch. */
export const QT: { at: Element | null; touch: boolean } = { at: null, touch: false };
export function tipShow(t: Element) {
  const el = $('qtip'),
    host: Element = t.closest('dialog') || document.body;
  if (el.parentNode !== host) host.appendChild(el);
  el.textContent = t.getAttribute('data-tip');
  el.hidden = false;
  QT.at = t;
  const r = t.getBoundingClientRect(),
    w = el.offsetWidth,
    h = el.offsetHeight;
  let x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)),
    y = r.bottom + 8;
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 8);
  el.style.left = x + 'px';
  el.style.top = y + 'px';
}
export function tipHide() {
  $('qtip').hidden = true;
  QT.at = null;
}
export function initTips() {
  document.addEventListener(
    'pointerdown',
    function (e) {
      QT.touch = e.pointerType !== 'mouse';
    },
    true,
  );
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    const t = (e.target as Element).closest && (e.target as Element).closest('[data-tip]');
    if (t) {
      if (t !== QT.at) tipShow(t);
    } else if (QT.at) tipHide();
  });
  // A tap on an explanation shows it instead of pressing the button it sits in; so does a click on a ?.
  document.addEventListener(
    'click',
    function (e) {
      const t = (e.target as Element).closest && (e.target as Element).closest('[data-tip]');
      if (t && (QT.touch || t.classList.contains('qm') || !t.closest('button'))) {
        e.preventDefault();
        e.stopPropagation();
        if (QT.at === t && QT.touch) tipHide();
        else tipShow(t);
        return;
      }
      if (QT.at) tipHide();
    },
    true,
  );
  document.addEventListener('focusin', function (e) {
    const t = e.target as Element;
    if (t.getAttribute && t.getAttribute('data-tip')) tipShow(t);
  });
  document.addEventListener('focusout', function (e) {
    if (e.target === QT.at) tipHide();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && QT.at) tipHide();
  });
  window.addEventListener(
    'scroll',
    function () {
      if (QT.at) tipHide();
    },
    true,
  );
  window.addEventListener('resize', function () {
    if (QT.at) tipHide();
  });
}
