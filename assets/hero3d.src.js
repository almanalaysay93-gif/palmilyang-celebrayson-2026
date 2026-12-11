import * as THREE from './vendor/three.module.min.js';

const canvas = document.getElementById('fx');
const hero = document.querySelector('.hero');
const reduce = document.documentElement.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (canvas && hero) init();

function init() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    canvas.style.display = 'none';
    return;
  }

  const mobile = window.matchMedia('(max-width: 760px)').matches;
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 80);
  camera.position.set(0, 0, 9.6);

  scene.add(new THREE.AmbientLight(0x2a3d6b, 1.15));
  const key = new THREE.DirectionalLight(0xffd489, 2.4);
  key.position.set(-4, 6, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x86b0ff, 1.5);
  rim.position.set(5, -3, -4);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);

  /* ---------------- gold dust ---------------- */
  const DUST = mobile ? 380 : 1000;
  const dustPos = new Float32Array(DUST * 3);
  const dustSize = new Float32Array(DUST);
  const dustAlpha = new Float32Array(DUST);
  const dustPhase = new Float32Array(DUST);
  const dustColor = new Float32Array(DUST * 3);
  const dustVel = new Float32Array(DUST);
  const palette = [new THREE.Color(0xffe9b8), new THREE.Color(0xffcf7a), new THREE.Color(0xfff6e0), new THREE.Color(0xa9c8ff)];

  for (let i = 0; i < DUST; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 30;
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
    dustPos[i * 3 + 2] = -14 + Math.random() * 15;
    dustSize[i] = 0.05 + Math.random() * 0.14;
    dustAlpha[i] = 0.18 + Math.random() * 0.55;
    dustPhase[i] = Math.random() * Math.PI * 2;
    dustVel[i] = 0.08 + Math.random() * 0.22;
    const c = palette[(Math.random() * palette.length) | 0];
    dustColor[i * 3] = c.r;
    dustColor[i * 3 + 1] = c.g;
    dustColor[i * 3 + 2] = c.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));
  dustGeo.setAttribute('aColor', new THREE.BufferAttribute(dustColor, 3));

  const pointShader = {
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScale;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aPhase;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (uScale / max(0.1, -mv.z));
        float twinkle = 0.72 + 0.28 * sin(uTime * 1.25 + aPhase);
        vAlpha = aAlpha * twinkle;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float a = pow(1.0 - d * 2.0, 1.7);
        gl_FragColor = vec4(vColor, a * vAlpha);
      }
    `,
  };

  const dustMat = new THREE.ShaderMaterial({
    ...pointShader,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: renderer.getPixelRatio() }, uScale: { value: 420 } },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  world.add(dust);

  /* ---------------- fireworks ---------------- */
  const MAX = mobile ? 1100 : 2600;
  const fwPos = new Float32Array(MAX * 3);
  const fwSize = new Float32Array(MAX);
  const fwAlpha = new Float32Array(MAX);
  const fwColor = new Float32Array(MAX * 3);
  const fw = [];
  for (let i = 0; i < MAX; i++) {
    fw.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, size: 0.1, flash: false, gravity: 1.1, drag: 0.985 });
    fwSize[i] = 0;
  }

  const fwGeo = new THREE.BufferGeometry();
  fwGeo.setAttribute('position', new THREE.BufferAttribute(fwPos, 3));
  fwGeo.setAttribute('aSize', new THREE.BufferAttribute(fwSize, 1));
  fwGeo.setAttribute('aAlpha', new THREE.BufferAttribute(fwAlpha, 1));
  fwGeo.setAttribute('aColor', new THREE.BufferAttribute(fwColor, 3));

  const fwMat = new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      uniform float uPixelRatio;
      uniform float uScale;
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aSize * uPixelRatio * (uScale / max(0.1, -mv.z));
        vAlpha = aAlpha;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float a = pow(1.0 - d * 2.0, 1.45);
        gl_FragColor = vec4(vColor, a * vAlpha);
      }
    `,
    uniforms: { uPixelRatio: { value: renderer.getPixelRatio() }, uScale: { value: 420 } },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });

  const fireworks = new THREE.Points(fwGeo, fwMat);
  fireworks.frustumCulled = false;
  world.add(fireworks);

  let cursor = 0;
  const burstColors = [
    new THREE.Color(0xffe3a0), new THREE.Color(0xffc75e), new THREE.Color(0xfff6e0),
    new THREE.Color(0xbfd7ff), new THREE.Color(0xffd489),
  ];

  function spawnBurst(x, y, z, gold = false) {
    const count = gold ? (mobile ? 65 : 105) : (mobile ? 110 : 190);
    const base = gold ? burstColors[0] : burstColors[(Math.random() * burstColors.length) | 0];
    const tint = !gold && Math.random() > 0.6 ? burstColors[(Math.random() * burstColors.length) | 0] : base;
    const speed = 2.2 + Math.random() * 2.6;

    // flash
    let i = cursor++ % MAX;
    fw[i] = { life: 0.34, max: 0.34, vx: 0, vy: 0, vz: 0, size: 3.4, flash: true, gravity: 0, drag: 1 };
    fwPos[i * 3] = x; fwPos[i * 3 + 1] = y; fwPos[i * 3 + 2] = z;
    fwColor[i * 3] = 1; fwColor[i * 3 + 1] = 0.94; fwColor[i * 3 + 2] = 0.78;
    fwSize[i] = 3.4; fwAlpha[i] = 0.95;

    for (let n = 0; n < count; n++) {
      i = cursor++ % MAX;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const s = speed * (0.35 + Math.random() * 0.75);
      const life = 1.3 + Math.random() * 1.5;
      fw[i] = {
        life, max: life,
        vx: Math.sin(phi) * Math.cos(theta) * s,
        vy: Math.cos(phi) * s,
        vz: Math.sin(phi) * Math.sin(theta) * s * 0.4,
        size: 0.42 + Math.random() * 0.34,
        flash: false, gravity: 1.05, drag: 0.978,
      };
      fwPos[i * 3] = x; fwPos[i * 3 + 1] = y; fwPos[i * 3 + 2] = z;
      const c = Math.random() > 0.82 ? tint : base;
      fwColor[i * 3] = c.r; fwColor[i * 3 + 1] = c.g; fwColor[i * 3 + 2] = c.b;
      fwSize[i] = fw[i].size;
      fwAlpha[i] = 1;
    }
  }

  function randomBurst() {
    const x = burstSide * (mobile ? 2.3 + Math.random() * 1.3 : (5 + Math.random() * 4) * Math.min(1, camera.aspect));
    burstSide *= -1;
    const y = 1 + Math.random() * 5.4;
    const z = -12 + Math.random() * 6;
    spawnBurst(x, y, z);
  }

  /* ---------------- gold foil ---------------- */
  const foilGeo = new THREE.PlaneGeometry(0.1, 0.27);
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xffdf9e, metalness: 1, roughness: 0.38, side: THREE.DoubleSide,
    transparent: true, opacity: 0.62, emissive: 0x2a1800, emissiveIntensity: 0.2,
  });
  const foils = [];
  const FOIL = mobile ? 10 : 22;
  for (let i = 0; i < FOIL; i++) {
    const m = new THREE.Mesh(foilGeo, foilMat);
    m.position.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 14, -10 + Math.random() * 10);
    m.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI * 2);
    m.userData = {
      rx: (Math.random() - 0.5) * 0.5,
      ry: (Math.random() - 0.5) * 0.6,
      rz: (Math.random() - 0.5) * 0.4,
      amp: 0.3 + Math.random() * 0.7,
      ph: Math.random() * Math.PI * 2,
      baseY: m.position.y,
    };
    foils.push(m);
    world.add(m);
  }

  /* ---------------- camera rig ---------------- */
  let px = 0, py = 0, tx = 0, ty = 0, scrollP = 0;
  if (!reduce) {
    window.addEventListener('pointermove', (e) => {
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
    }, { passive: true });
  }

  const readScroll = () => {
    const r = hero.getBoundingClientRect();
    scrollP = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  };

  function resize() {
    const w = canvas.clientWidth || hero.clientWidth;
    const h = canvas.clientHeight || hero.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dustMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    fwMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    const scale = Math.max(300, (h / 900) * 430);
    dustMat.uniforms.uScale.value = scale;
    fwMat.uniforms.uScale.value = scale;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  /* ---------------- loop ---------------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  let nextBurst = 0.16;
  let burstSide = -1;
  let frameId;
  let running = false;

  function frame() {
    if (!running) return;
    const dt = Math.min(0.05, clock.getDelta());
    elapsed += dt;

    // dust drift
    for (let i = 0; i < DUST; i++) {
      dustPos[i * 3 + 1] += dustVel[i] * dt;
      dustPos[i * 3] += Math.sin(elapsed * 0.25 + dustPhase[i]) * 0.012 * dt * 60;
      if (dustPos[i * 3 + 1] > 9.5) {
        dustPos[i * 3 + 1] = -9.5;
        dustPos[i * 3] = (Math.random() - 0.5) * 30;
      }
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.uniforms.uTime.value = elapsed;

    // fireworks
    if (elapsed > nextBurst) {
      randomBurst();
      nextBurst = elapsed + 2.1 + Math.random() * 2.6;
    }
    for (let i = 0; i < MAX; i++) {
      const p = fw[i];
      if (p.life <= 0) { if (fwAlpha[i] !== 0) { fwAlpha[i] = 0; } continue; }
      p.life -= dt;
      if (p.life <= 0) { fwAlpha[i] = 0; continue; }
      if (!p.flash) {
        p.vy -= p.gravity * dt;
        p.vx *= p.drag; p.vy *= p.drag; p.vz *= p.drag;
        fwPos[i * 3] += p.vx * dt;
        fwPos[i * 3 + 1] += p.vy * dt;
        fwPos[i * 3 + 2] += p.vz * dt;
      }
      const k = Math.min(1, p.life / p.max);
      fwAlpha[i] = p.flash ? k * 0.9 : Math.pow(k, 1.25);
      fwSize[i] = p.flash ? p.size * (1.6 + (1 - k) * 5) : p.size * (0.5 + k * 0.7);
    }
    fwGeo.attributes.position.needsUpdate = true;
    fwGeo.attributes.aAlpha.needsUpdate = true;
    fwGeo.attributes.aSize.needsUpdate = true;
    fwGeo.attributes.aColor.needsUpdate = true;

    // foil
    for (const m of foils) {
      const u = m.userData;
      m.rotation.x += u.rx * dt;
      m.rotation.y += u.ry * dt;
      m.rotation.z += u.rz * dt;
      m.position.y = u.baseY + Math.sin(elapsed * 0.5 + u.ph) * u.amp;
    }

    // camera parallax
    px += (tx - px) * 0.045;
    py += (ty - py) * 0.045;
    readScroll();
    const camX = px * (mobile ? 0.28 : 0.7);
    const camY = -py * (mobile ? 0.2 : 0.45) + scrollP * 0.9;
    camera.position.x += (camX - camera.position.x) * 0.06;
    camera.position.y += (camY - camera.position.y) * 0.06;
    camera.position.z = 9.6 + scrollP * 2.2;
    camera.lookAt(px * 0.35, -py * 0.25, 0);

    world.rotation.y = px * 0.035;
    world.rotation.x = -py * 0.02;
    world.position.y = -scrollP * 1.2;

    renderer.render(scene, camera);
    frameId = requestAnimationFrame(frame);
  }

  function start() {
    if (running || reduce) return;
    running = true;
    clock.start();
    frameId = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(frameId);
    clock.stop();
  }

  function burstAtScreen(x, y) {
    if (!running || y < 0 || y > innerHeight) return;
    camera.updateMatrixWorld();
    world.updateMatrixWorld();
    const point = new THREE.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5)
      .unproject(camera);
    const ray = point.sub(camera.position);
    const z = -8;
    const origin = camera.position.clone().addScaledVector(ray, (z - camera.position.z) / ray.z);
    world.worldToLocal(origin);
    spawnBurst(origin.x, origin.y, origin.z, true);
    nextBurst = Math.max(nextBurst, elapsed + 1.8);
  }

  window.__hero3d = { renderer, scene, camera, fw, fireworks, spawnBurst, burstAtScreen, clockNow: () => elapsed };

  if (reduce) {
    // one quiet, static composition
    dustMat.uniforms.uTime.value = 1.2;
    renderer.render(scene, camera);
  } else {
    new MutationObserver(() => document.body.classList.contains("organizer-open") ? stop() : start()).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || document.body.classList.contains("organizer-open")) stop();
      else start();
    });
    start();
  }
}
