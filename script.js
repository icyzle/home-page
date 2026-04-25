(() => {
  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');

  let W = 0, H = 0, DPR = 1;
  let stars = [];
  let meteors = [];
  let bursts = [];
  let clouds = [];
  let constellations = [];
  let mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let mood = 'midnight';
  let time = 0;
  let running = true;

  const PALETTES = {
    midnight: { top: '#05061a', mid: '#0b0d36', bottom: '#1a1448', aurora: 0.25, meteorRate: 0.004 },
    aurora:   { top: '#04111a', mid: '#0a2340', bottom: '#103254', aurora: 1.0,  meteorRate: 0.005 },
    meteor:   { top: '#06061f', mid: '#0d0f3a', bottom: '#1c1654', aurora: 0.15, meteorRate: 0.06 }
  };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    seed();
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function seed() {
    stars = [];
    const count = Math.floor((W * H) / 2200);
    for (let i = 0; i < count; i++) {
      const layer = Math.random() < 0.6 ? 0 : Math.random() < 0.85 ? 1 : 2;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: layer === 2 ? rand(1.1, 1.9) : layer === 1 ? rand(0.7, 1.3) : rand(0.3, 0.9),
        baseAlpha: rand(0.35, 1),
        twinkleSpeed: rand(0.5, 2.2),
        twinkleOffset: Math.random() * Math.PI * 2,
        layer,
        hue: rand(200, 240)
      });
    }

    clouds = [];
    for (let i = 0; i < 5; i++) {
      clouds.push({
        x: Math.random() * W,
        y: rand(H * 0.05, H * 0.6),
        r: rand(180, 360),
        vx: rand(-0.05, 0.05),
        hue: rand(220, 290),
        alpha: rand(0.05, 0.12)
      });
    }

    constellations = [];
    const bright = stars.filter(s => s.layer === 2);
    for (let c = 0; c < 3 && bright.length > 4; c++) {
      const pts = [];
      let cur = bright[Math.floor(Math.random() * bright.length)];
      pts.push(cur);
      for (let k = 0; k < 4; k++) {
        let near = null, nd = Infinity;
        for (const s of bright) {
          if (pts.includes(s)) continue;
          const d = (s.x - cur.x) ** 2 + (s.y - cur.y) ** 2;
          if (d < nd && d < 240 * 240) { nd = d; near = s; }
        }
        if (!near) break;
        pts.push(near);
        cur = near;
      }
      if (pts.length >= 3) constellations.push({ pts, fade: 0 });
    }
  }

  function spawnMeteor(x, y) {
    const angle = rand(Math.PI * 0.15, Math.PI * 0.45);
    const speed = rand(8, 14);
    meteors.push({
      x: x ?? rand(0, W),
      y: y ?? rand(-20, H * 0.3),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      decay: rand(0.012, 0.022),
      length: rand(140, 260)
    });
  }

  function spawnBurst(x, y) {
    const particles = [];
    const count = 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const v = rand(1.2, 3);
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1 });
    }
    bursts.push({ particles });
    spawnMeteor(x, y);
  }

  function drawBackground() {
    const p = PALETTES[mood];
    const g = ctx.createRadialGradient(W * 0.7, H * 0.2, 0, W * 0.5, H * 0.5, Math.max(W, H));
    g.addColorStop(0, p.mid);
    g.addColorStop(0.5, p.top);
    g.addColorStop(1, p.bottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawClouds() {
    ctx.globalCompositeOperation = 'lighter';
    for (const c of clouds) {
      c.x += c.vx;
      if (c.x < -c.r) c.x = W + c.r;
      if (c.x > W + c.r) c.x = -c.r;
      const g = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
      g.addColorStop(0, `hsla(${c.hue}, 70%, 60%, ${c.alpha})`);
      g.addColorStop(1, `hsla(${c.hue}, 70%, 30%, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawAurora() {
    const intensity = PALETTES[mood].aurora;
    if (intensity <= 0.05) return;
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 3; band++) {
      ctx.beginPath();
      const yBase = H * (0.25 + band * 0.08);
      for (let x = 0; x <= W; x += 12) {
        const y = yBase
          + Math.sin((x * 0.005) + time * 0.0005 + band) * 40
          + Math.sin((x * 0.012) + time * 0.0009 + band * 2) * 18;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, H * 0.2, 0, H * 0.7);
      const hue = band === 0 ? 150 : band === 1 ? 190 : 270;
      g.addColorStop(0, `hsla(${hue}, 90%, 60%, ${0.16 * intensity})`);
      g.addColorStop(1, `hsla(${hue}, 90%, 40%, 0)`);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawConstellations() {
    ctx.strokeStyle = 'rgba(200, 215, 255, 0.18)';
    ctx.lineWidth = 0.6;
    for (const c of constellations) {
      c.fade = Math.min(1, c.fade + 0.002);
      ctx.globalAlpha = c.fade * 0.6;
      ctx.beginPath();
      for (let i = 0; i < c.pts.length; i++) {
        const offset = parallaxOffset(c.pts[i].layer);
        const x = c.pts[i].x + offset.x;
        const y = c.pts[i].y + offset.y;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function parallaxOffset(layer) {
    const strength = [3, 8, 16][layer];
    const dx = (mouse.x - W / 2) / (W / 2);
    const dy = (mouse.y - H / 2) / (H / 2);
    return { x: -dx * strength, y: -dy * strength };
  }

  function drawStars() {
    for (const s of stars) {
      const off = parallaxOffset(s.layer);
      const x = s.x + off.x;
      const y = s.y + off.y;
      const tw = (Math.sin(time * 0.001 * s.twinkleSpeed + s.twinkleOffset) + 1) / 2;
      const a = s.baseAlpha * (0.5 + 0.5 * tw);
      if (s.layer === 2) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, s.r * 6);
        g.addColorStop(0, `hsla(${s.hue}, 80%, 90%, ${a * 0.5})`);
        g.addColorStop(1, `hsla(${s.hue}, 80%, 80%, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(x - s.r * 6, y - s.r * 6, s.r * 12, s.r * 12);
      }
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${s.hue}, 60%, 95%, ${a})`;
      ctx.fill();
    }
  }

  function drawMoon() {
    const cx = W * 0.82, cy = H * 0.22, r = Math.min(W, H) * 0.06;
    const halo = ctx.createRadialGradient(cx, cy, r, cx, cy, r * 6);
    halo.addColorStop(0, 'rgba(230, 235, 255, 0.35)');
    halo.addColorStop(1, 'rgba(230, 235, 255, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(cx - r * 6, cy - r * 6, r * 12, r * 12);
    const body = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(1, '#cdd2ec');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160, 165, 200, 0.25)';
    ctx.beginPath(); ctx.arc(cx + r * 0.2, cy + r * 0.1, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - r * 0.25, cy + r * 0.3, r * 0.1, 0, Math.PI * 2); ctx.fill();
  }

  function drawMeteors() {
    if (Math.random() < PALETTES[mood].meteorRate) spawnMeteor();
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.x += m.vx;
      m.y += m.vy;
      m.life -= m.decay;
      const tailX = m.x - m.vx * (m.length / 14);
      const tailY = m.y - m.vy * (m.length / 14);
      const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${m.life})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
      if (m.life <= 0 || m.x > W + 100 || m.y > H + 100) meteors.splice(i, 1);
    }
  }

  function drawBursts() {
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      let alive = false;
      for (const p of b.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= 0.02;
        if (p.life > 0) {
          alive = true;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 240, 200, ${p.life})`;
          ctx.fill();
        }
      }
      if (!alive) bursts.splice(i, 1);
    }
  }

  function frame() {
    if (!running) return;
    time += 16;
    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;

    drawBackground();
    drawClouds();
    drawAurora();
    drawConstellations();
    drawStars();
    drawMoon();
    drawMeteors();
    drawBursts();

    requestAnimationFrame(frame);
  }

  // Events — ignore clicks on UI elements
  function isUI(target) {
    return target.closest('.moods') || target.closest('.portfolio') || target.closest('.wordmark');
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', e => { mouse.tx = e.clientX; mouse.ty = e.clientY; });
  window.addEventListener('click', e => {
    if (isUI(e.target)) return;
    spawnBurst(e.clientX, e.clientY);
  });
  window.addEventListener('touchstart', e => {
    if (isUI(e.target)) return;
    const t = e.touches[0];
    if (t) { mouse.tx = t.clientX; mouse.ty = t.clientY; spawnBurst(t.clientX, t.clientY); }
  }, { passive: true });

  let autoDrift = 0;
  setInterval(() => {
    autoDrift += 0.01;
    if (mouse.tx === 0 && mouse.ty === 0) {
      mouse.tx = W / 2 + Math.cos(autoDrift) * W * 0.2;
      mouse.ty = H / 2 + Math.sin(autoDrift) * H * 0.2;
    }
  }, 60);

  document.addEventListener('visibilitychange', () => {
    running = !document.hidden;
    if (running) requestAnimationFrame(frame);
  });

  document.querySelectorAll('.moods button').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.moods button').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mood = btn.dataset.mood;
    });
  });

  resize();
  requestAnimationFrame(frame);
})();