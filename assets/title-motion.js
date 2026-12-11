(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!window.anime || motion.matches) return;
  const { animate, stagger } = window.anime;
  document.documentElement.classList.add('anime-titles');

  function reveal(elements, {
    distance = 30, duration = 460, delay = 0, interval = 58, scale = .86, tilt = 4
  } = {}) {
    if (!elements.length || motion.matches) return;
    animate(elements, {
      keyframes: [
        { y: distance, scale, rotate: -tilt, opacity: 0, duration: 0 },
        { y: -distance * .13, scale: 1.055, rotate: tilt * .2, opacity: 1,
          duration: duration * .68, ease: 'outExpo' },
        { y: 0, scale: 1, rotate: 0, duration: duration * .32, ease: 'outQuad' }
      ],
      delay: stagger(interval, { start: delay })
    });
  }

  reveal(document.querySelectorAll('#hero-title > span'), {
    distance: 62, duration: 600, interval: 76, scale: .72, tilt: 7
  });
  reveal(document.querySelectorAll('.hero-sub, .hero-tagline'), {
    distance: 34, delay: 170, interval: 80
  });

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
      distance: 22, duration: 370, interval: 42, scale: .8, tilt: 3
    });
  });
})();
