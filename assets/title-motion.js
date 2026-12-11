(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.anime || motion.matches) return;
  const { animate, stagger } = window.anime;
  document.documentElement.classList.add('anime-titles');

  function ignite(element) {
    if (!element || motion.matches) return;
    const rect = element.getBoundingClientRect();
    window.__hero3d?.burstAtScreen(rect.left + rect.width * .46, rect.top + rect.height * .62);
  }

  function reveal(elements, {
    distance = 18, duration = 630, delay = 85, interval = 70, scale = .93
  } = {}) {
    if (!elements.length || motion.matches) return;
    animate(elements, {
      y: { from: distance, to: 0 },
      scale: { from: scale, to: 1 },
      opacity: { from: 0, to: 1 },
      filter: {
        from: 'blur(4px) drop-shadow(0 0 18px rgba(255,193,92,.7))',
        to: 'blur(0px) drop-shadow(0 0 0px rgba(255,193,92,0))'
      },
      delay: stagger(interval, { start: delay }),
      duration,
      ease: 'outCubic',
      onComplete: () => elements.forEach(element => element.style.removeProperty('filter'))
    });
  }

  const heroTitle = document.getElementById('hero-title');
  if (heroTitle.getBoundingClientRect().top < innerHeight) {
    requestAnimationFrame(() => ignite(heroTitle.querySelector('.wm-script')));
  }
  reveal(heroTitle.querySelectorAll(':scope > span'), {
    distance: 30, duration: 790, delay: 105, interval: 100, scale: .89
  });
  reveal(document.querySelectorAll('.hero-sub, .hero-tagline'), {
    delay: 320, interval: 110
  });

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const group = entry.target;
      const children = group.querySelectorAll('h2, .section-kicker, .section-lede, .prize-tier, h3, .prize-value');
      if (group.classList.contains('section-head')) ignite(group.querySelector('h2'));
      reveal(children.length ? children : [group]);
      observer.unobserve(group);
    }
  }, { threshold: .25 });

  document.querySelectorAll('#view-public :is(.section-head, figcaption, .cause-copy, #countdown-title, .featured-prizes .prize, .remaining-prizes-heading)')
    .forEach(element => observer.observe(element));

  const carousel = document.getElementById('prize-carousel');
  carousel.addEventListener('prizefront', event => {
    reveal(event.detail.querySelectorAll('.prize-tier, h3, .prize-value'), {
      distance: 12, duration: 460, delay: 0, interval: 55, scale: .95
    });
  });
})();
