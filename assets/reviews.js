export function pageCount(total, perPage) {
  return Math.ceil(total / perPage);
}
export function wrappedPage(page, count) {
  return ((page % count) + count) % count;
}

export function initReviews(root) {
  if (!root) return;
  const cards = [...root.querySelectorAll('.carousel-review')];
  const controls = root.querySelector('.review-controls');
  const dots = root.querySelector('.review-dots');
  const toggle = root.querySelector('.review-toggle');
  const status = root.querySelector('.review-status');
  const mobile = matchMedia('(max-width: 639px)');
  const tablet = matchMedia('(max-width: 1023px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let perPage = mobile.matches ? 1 : tablet.matches ? 2 : 3;
  let page = 0;
  let playing = !reduced.matches;
  let hovering = false;
  let visible = false;
  let timer;
  let pointerIntent;
  if (cards.length < 2) return;
  const totalPages = () => pageCount(cards.length, perPage);
  function updateToggle() {
    toggle.textContent = playing ? 'Pause rotation' : 'Resume rotation';
  }
  function schedule() {
    clearTimeout(timer);
    if (playing && visible && !hovering && !document.hidden &&
        !root.querySelector('details[open]') && totalPages() > 1) {
      timer = setTimeout(() => render(page + 1, false), 10000);
    }
  }
  function stop() {
    playing = false;
    updateToggle();
    schedule();
  }
  function render(next, announce) {
    page = wrappedPage(next, totalPages());
    const first = page * perPage;
    const end = Math.min(first + perPage, cards.length);
    cards.forEach((card, i) => { card.hidden = i < first || i >= end; });
    [...dots.children].forEach((dot, i) => {
      if (i === page) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    status.setAttribute('aria-live', announce ? 'polite' : 'off');
    status.textContent = first + 1 === end
      ? `Review ${end} of ${cards.length}`
      : `Reviews ${first + 1}–${end} of ${cards.length}`;
    schedule();
  }
  function navigate(next) {
    stop();
    root.querySelectorAll('details[open]').forEach(detail => { detail.open = false; });
    render(next, true);
  }
  function rebuildDots() {
    dots.replaceChildren();
    for (let i = 0; i < totalPages(); i++) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'review-dot';
      button.setAttribute('aria-label', `Show review page ${i+1} of ${totalPages()}`);
      button.setAttribute('aria-controls', 'review-cards');
      button.addEventListener('click', () => navigate(i));
      dots.append(button);
    }
  }
  function resize() {
    const newSize = mobile.matches ? 1 : tablet.matches ? 2 : 3;
    if (perPage === newSize) return;
    const focusedCard = cards.findIndex(card => card.contains(document.activeElement));
    const first = focusedCard >= 0 ? focusedCard : page * perPage;
    const dotFocused = dots.contains(document.activeElement);
    perPage = newSize;
    rebuildDots();
    render(Math.floor(first / perPage), false);
    if (dotFocused) dots.children[page]?.focus();
  }
  controls.hidden = false;
  root.querySelector('.review-prev').addEventListener('click', () => navigate(page - 1));
  root.querySelector('.review-next').addEventListener('click', () => navigate(page + 1));
  toggle.addEventListener('pointerdown', () => { pointerIntent = !playing; });
  toggle.addEventListener('pointercancel', () => { pointerIntent = undefined; });
  toggle.addEventListener('click', event => {
    playing = event.detail && pointerIntent !== undefined ? pointerIntent : !playing;
    pointerIntent = undefined;
    if (playing) root.querySelectorAll('details[open]').forEach(detail => { detail.open = false; });
    updateToggle();
    schedule();
  });
  root.addEventListener('focusin', event => {
    if (!root.contains(event.relatedTarget) || event.target !== toggle) stop();
  });
  root.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { hovering = true; schedule(); } });
  root.addEventListener('pointerleave', () => { hovering = false; schedule(); });
  root.querySelectorAll('details').forEach(detail => detail.addEventListener('toggle', () => { if (detail.open) stop(); else schedule(); }));
  document.addEventListener('visibilitychange', schedule);
  reduced.addEventListener('change', event => { if (event.matches) stop(); });
  mobile.addEventListener('change', resize);
  tablet.addEventListener('change', resize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      schedule();
    }, {threshold: 0.1}).observe(root);
  } else visible = true;
  rebuildDots();
  updateToggle();
  render(0, false);
}
if (typeof document !== 'undefined') initReviews(document.querySelector('[data-review-carousel]'));
