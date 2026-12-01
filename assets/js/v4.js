/* Vote Influencers v4 additions: autoplay films, service spotlight + tilt, case-file rail, scroll-fill manifesto, process line. */
(() => {
  const qs = (s, c = document) => c.querySelector(s), qa = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* autoplay muted films with a sound toggle */
  qa('video[data-autoplay]').forEach(v => {
    const box = v.closest('.filmsec, .reel-frame') || v.parentElement;
    const btn = qs('[data-snd]', box);
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; if (!reduce) v.play().catch(() => {}); }
      else v.pause();
    }), { rootMargin: '200px 0px', threshold: .01 });
    io.observe(v);
    btn?.addEventListener('click', () => {
      v.muted = !v.muted; btn.classList.toggle('live', !v.muted);
      btn.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off');
      if (!v.muted) { v.currentTime = v.currentTime; v.play().catch(() => {}); }
    });
  });

  /* services: cursor spotlight across the grid + 3D tilt per card */
  qa('[data-spot]').forEach(g => {
    if (!fine) return;
    g.addEventListener('pointermove', e => { const r = g.getBoundingClientRect(); g.style.setProperty('--mx', (e.clientX - r.left) + 'px'); g.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
    g.addEventListener('pointerleave', () => { g.style.setProperty('--mx', '-999px'); g.style.setProperty('--my', '-999px'); });
    qa('.sv', g).forEach(c => {
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        c.style.transform = `perspective(900px) rotateX(${(.5 - y) * 7}deg) rotateY(${(x - .5) * 9}deg) translateZ(0)`;
        c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%'); });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; });
    });
  });

  /* work: pinned horizontal case-file rail */
  qa('[data-hrail]').forEach(sec => {
    const track = qs('[data-htrack]', sec), bar = qs('[data-hbar]', sec), cnt = qs('[data-hcount]', sec), n = qa('.case2', sec).length;
    let dist = 0;
    const size = () => { dist = Math.max(0, track.scrollWidth - innerWidth + 24); sec.style.height = (innerHeight + dist) + 'px'; };
    size(); addEventListener('resize', size); addEventListener('load', size);
    const loop = () => {
      const r = sec.getBoundingClientRect(), p = dist ? clamp(-r.top / dist, 0, 1) : 0;
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      bar.style.transform = `scaleX(${p})`;
      cnt.textContent = String(Math.min(n, Math.floor(p * n) + 1)).padStart(2, '0');
      requestAnimationFrame(loop);
    };
    loop();
  });

  /* about: manifesto words fill in as you scroll */
  qa('[data-fill]').forEach(el => {
    const red = new Set(['trust.', 'voices', 'action.', 'culture', 'artists,']);
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="wf${red.has(w.toLowerCase()) ? ' red' : ''}">${w}</span>`).join(' ');
    const words = qa('.wf', el);
    const loop = () => {
      const r = el.getBoundingClientRect(), vh = innerHeight;
      const p = clamp((vh * .85 - r.top) / (r.height + vh * .35), 0, 1);
      const k = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < k));
      requestAnimationFrame(loop);
    };
    loop();
  });

  /* services: process line draws as you scroll */
  qa('[data-proc]').forEach(sec => {
    const steps = qa('.pstep', sec);
    const loop = () => {
      const r = sec.getBoundingClientRect(), vh = innerHeight;
      const p = clamp((vh * .75 - r.top) / (r.height * .7), 0, 1);
      sec.style.setProperty('--pf', 100 - p * 100);
      steps.forEach((s, i) => s.classList.toggle('lit', p >= i / steps.length + .02));
      requestAnimationFrame(loop);
    };
    loop();
  });
})();

/* v6: lineup poster + all-access passes */
(() => {
  const qa = (s, c = document) => [...c.querySelectorAll(s)];
  document.querySelectorAll('.lineup').forEach(sec => {
    const names = qa('.lu-name', sec), figs = qa('.lu-fig', sec), bill = sec.querySelector('.lu-bill'), prog = sec.querySelector('.lu-prog');
    let i = 0, hold = false, timer = 0;
    const show = k => { i = (k + figs.length) % figs.length;
      figs.forEach((f, j) => f.classList.toggle('on', j === i)); names.forEach(n => n.classList.toggle('on', +n.dataset.i === i));
      prog.classList.remove('run'); void prog.offsetWidth; if (!hold) prog.classList.add('run'); };
    const loop = () => { clearTimeout(timer); timer = setTimeout(() => { if (!hold) show(i + 1); loop(); }, 3200); };
    names.forEach(n => {
      n.addEventListener('mouseenter', () => { hold = true; bill.classList.add('hover'); show(+n.dataset.i); });
      n.addEventListener('focus', () => { hold = true; show(+n.dataset.i); });
      n.addEventListener('click', () => { hold = true; show(+n.dataset.i); });
    });
    bill.addEventListener('mouseleave', () => { hold = false; bill.classList.remove('hover'); show(i); loop(); });
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { show(i); loop(); } else clearTimeout(timer); }), { threshold: .2 });
    io.observe(sec);
  });
  document.querySelectorAll('.passes').forEach(sec => {
    const rail = sec.querySelector('[data-drag]'); if (!rail) return;
    const step = () => (rail.querySelector('.pass')?.offsetWidth || 280) + 26;
    sec.querySelector('.pnx')?.addEventListener('click', () => rail.scrollBy({ left: step() * 2, behavior: 'smooth' }));
    sec.querySelector('.ppv')?.addEventListener('click', () => rail.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
    let down = false, sx = 0, sl = 0, moved = 0;
    rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = rail.scrollLeft; rail.classList.add('drag'); });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.abs(dx); rail.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; rail.classList.remove('drag'); });
    rail.addEventListener('dragstart', e => e.preventDefault());
  });
})();
