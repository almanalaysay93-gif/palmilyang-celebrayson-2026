(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cards = [...document.querySelectorAll('#view-public :is(.prize-mini,.facts > li:first-child,.cause-stats > div:first-child)')];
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
  const cards = [...track.children];
  const previous = document.querySelector('[data-prize-prev]');
  const next = document.querySelector('[data-prize-next]');
  const playback = document.querySelector('[data-prize-playback]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const step = 2 * Math.PI / cards.length;
  const speed = step / 2;
  let playing = !reducedMotion.matches;
  let inView = false;
  let phase = 0;
  let target = 0;
  let lastFrame;
  let frame;
  let pointerStart;
  let dragging = false;

  function paint() {
    cards.forEach((card, index) => {
      const angle = index * step - phase;
      const depth = (Math.cos(angle) + 1) / 2;
      const x = Math.sin(angle) * 46;
      const y = (1 - depth) * -23;
      const scale = .46 + depth * .54;
      card.style.transform = `translate(-50%, -50%) translate(${x}cqw, ${y}px) rotateY(${-Math.sin(angle) * 24}deg) scale(${scale})`;
      card.style.zIndex = String(Math.round(depth * 100));
      card.style.opacity = String(.36 + depth * .64);
    });
  }

  function animate(now) {
    frame = undefined;
    const dt = Math.min((now - (lastFrame ?? now)) / 1000, .05);
    lastFrame = now;
    if (playing && !dragging) target += speed * dt;
    phase += (target - phase) * Math.min(1, dt * 12);
    if (Math.abs(target - phase) < .001) phase = target;
    paint();
    schedule();
  }

  function schedule() {
    if (!inView || document.hidden || reducedMotion.matches ||
        (!playing && Math.abs(target - phase) < .001)) {
      lastFrame = undefined;
      return;
    }
    if (frame === undefined) frame = requestAnimationFrame(animate);
  }

  function move(direction) {
    if (reducedMotion.matches) {
      track.scrollBy({ left: direction * (cards[1].offsetLeft - cards[0].offsetLeft) });
      return;
    }
    target = (Math.round(target / step) + direction) * step;
    schedule();
  }

  function updatePlayback() {
    playback.hidden = reducedMotion.matches;
    playback.textContent = playing ? 'Pause' : 'Play';
    playback.setAttribute('aria-label', playing ? 'Pause prize carousel' : 'Play prize carousel');
    if (!playing && !dragging) target = Math.round(phase / step) * step;
    schedule();
  }

  function updateMotion() {
    track.classList.toggle('is-orbit', !reducedMotion.matches);
    playing = !reducedMotion.matches;
    if (reducedMotion.matches) {
      cancelAnimationFrame(frame);
      frame = undefined;
      cards.forEach(card => {
        card.style.removeProperty('transform');
        card.style.removeProperty('z-index');
        card.style.removeProperty('opacity');
      });
    } else {
      paint();
    }
    updatePlayback();
  }

  previous.parentElement.hidden = false;
  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  playback.addEventListener('click', () => {
    playing = !playing;
    updatePlayback();
  });
  track.addEventListener('keydown', event => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    move(event.key === 'ArrowRight' ? 1 : -1);
  });
  track.addEventListener('pointerdown', event => {
    if (reducedMotion.matches || !event.isPrimary || event.button !== 0) return;
    track.setPointerCapture(event.pointerId);
    pointerStart = { x: event.clientX, phase };
    dragging = true;
    target = phase;
  });
  track.addEventListener('pointermove', event => {
    if (!dragging || !event.isPrimary) return;
    target = pointerStart.phase + (pointerStart.x - event.clientX) / 125 * step;
    schedule();
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    if (!playing) target = Math.round(target / step) * step;
    schedule();
  }
  track.addEventListener('lostpointercapture', endDrag);
  track.addEventListener('pointercancel', endDrag);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }, { threshold: .15 }).observe(track);
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', updateMotion);
  updateMotion();
})();
