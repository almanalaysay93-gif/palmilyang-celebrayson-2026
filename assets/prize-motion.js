(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cards = [...document.querySelectorAll('#view-public :is(.prize,.prize-mini,.facts > li:first-child,.cause-stats > div:first-child)')];
  const pointer = new Map();
  let frame = 0;
  const clamp = value => Math.max(-1, Math.min(1, value));

  function render() {
    frame = 0;
    if (document.body.classList.contains('organizer-open')) return;
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
      const point = pointer.get(card);
      const x = point ? clamp((point.clientX - rect.left) / rect.width * 2 - 1) : 0;
      const y = point
        ? clamp((point.clientY - rect.top) / rect.height * 2 - 1)
        : clamp(1 - (rect.top + rect.height / 2) / innerHeight * 2);
      card.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 10}deg)`;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  for (const card of cards) {
    card.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      pointer.set(card, event);
      schedule();
    });
    card.addEventListener('pointerleave', () => {
      pointer.delete(card);
      schedule();
    });
  }
  for (const event of ['scroll', 'resize', 'hashchange']) {
    window.addEventListener(event, schedule, { passive: true });
  }
  schedule();
})();

(() => {
  const track = document.getElementById('prize-carousel');
  const previous = document.querySelector('[data-prize-prev]');
  const next = document.querySelector('[data-prize-next]');
  previous.parentElement.hidden = false;

  function updateButtons() {
    previous.disabled = track.scrollLeft < 2;
    next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
  }

  function move(direction) {
    const [first, second] = track.children;
    track.scrollBy({
      left: (second.offsetLeft - first.offsetLeft) * direction,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  track.addEventListener('scroll', updateButtons, { passive: true });
  window.addEventListener('resize', updateButtons);
  updateButtons();
})();
