(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.anime || motion.matches) return;
  const { animate, stagger } = window.anime;
  document.documentElement.classList.add('anime-titles');

  function reveal(elements, { distance = 12, duration = 580, delay = 0, interval = 75 } = {}) {
    if (!elements.length || motion.matches) return;
    animate(elements, {
      y: { from: distance, to: 0 },
      opacity: { from: .25, to: 1 },
      delay: stagger(interval, { start: delay }),
      duration,
      ease: 'outQuart'
    });
  }

  reveal(document.querySelectorAll('#hero-title > span'), { distance: 20, duration: 780 });
  reveal(document.querySelectorAll('.hero-sub, .hero-tagline'), { delay: 220, interval: 110 });

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const group = entry.target;
      const children = group.querySelectorAll('h2, .section-kicker, .section-lede');
      reveal(children.length ? children : [group]);
      observer.unobserve(group);
    }
  }, { threshold: .25 });

  document.querySelectorAll('#view-public :is(.section-head, figcaption, .cause-copy, #countdown-title)')
    .forEach(element => observer.observe(element));

  const carousel = document.getElementById('prize-carousel');
  carousel.addEventListener('prizefront', event => {
    reveal(event.detail.querySelectorAll('.prize-tier, h3, .prize-value'), {
      distance: 8, duration: 400, interval: 55
    });
  });
})();
