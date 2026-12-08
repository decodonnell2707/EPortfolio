(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
  const rand = (a, b) => a + Math.random() * (b - a);

  const safe = (name, fn) => {
    try {
      return fn();
    } catch (err) {
      console.error("[portfolio:" + name + "]", err);
      return null;
    }
  };

  // Shared per-frame state
  const S = {
    t: 0,
    y: window.scrollY,
    dy: 0,
    vy: 0,
    vw: window.innerWidth,
    vh: window.innerHeight,
    docH: root.scrollHeight,
    mx: -999,
    my: -999,
    mOn: false
  };

  const reads = [];
  const writes = [];
  const layouts = [];
  const onFrame = (read, write) => {
    if (read) reads.push(read);
    if (write) writes.push(write);
  };
  const onLayout = (fn) => layouts.push(fn);

  const relayout = () => {
    S.vw = window.innerWidth;
    S.vh = window.innerHeight;
    layouts.forEach((fn) => safe("layout", fn));
    S.docH = root.scrollHeight;
  };

  // 1. Split hero display text into characters without altering text content
  safe("split", () => {
    document.querySelectorAll(".hero [data-split]").forEach((el) => {
      const host = el.closest("h1, h2, h3") || el;
      if (!host.hasAttribute("aria-label")) {
        host.setAttribute("aria-label", host.textContent.replace(/\s+/g, " ").trim());
      }
      const raw = el.textContent;
      el.textContent = "";
      let idx = 0;
      raw.split(/(\s+)/).forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          el.appendChild(document.createTextNode(part));
          return;
        }
        const word = document.createElement("span");
        word.className = "word";
        word.setAttribute("aria-hidden", "true");
        Array.from(part).forEach((ch) => {
          const span = document.createElement("span");
          span.className = "ch";
          span.textContent = ch;
          span.style.setProperty("--i", idx++);
          word.appendChild(span);
        });
        el.appendChild(word);
      });
      el.style.setProperty("--stagger", Math.round(clamp(540 / Math.max(idx, 1), 20, 52)) + "ms");
    });
  });

  // 2. Scroll progress bar & ambient aura
  safe("progress-aura", () => {
    const bar = document.createElement("div");
    bar.className = "progress";
    bar.setAttribute("aria-hidden", "true");
    bar.appendChild(document.createElement("i"));
    body.appendChild(bar);

    const aura = document.querySelector(".aura");
    let flare = 0;

    onFrame(null, (dt) => {
      const maxY = Math.max(1, S.docH - S.vh);
      const p = clamp(S.y / maxY);
      bar.style.setProperty("--p", p.toFixed(4));

      if (aura) {
        flare = reduceMotion ? 0 : damp(flare, clamp(Math.abs(S.vy) / 2800), 4, dt);
        aura.style.setProperty("--ap", p.toFixed(4));
        aura.style.setProperty("--av", flare.toFixed(3));
      }
    });
  });

  // 3. Floating motes reacting to scroll and pointer
  safe("motes", () => {
    if (reduceMotion) return;
    const canvas = document.createElement("canvas");
    canvas.className = "motes";
    canvas.setAttribute("aria-hidden", "true");
    body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      canvas.remove();
      return;
    }

    let W = 1;
    let H = 1;
    let count = 0;
    const particles = [];

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      count = Math.round(clamp((W * H) / 52000, 10, 26));
    };

    const makeMote = (fresh) => {
      const z = Math.random();
      return {
        x: rand(0, W),
        y: rand(0, H),
        z,
        vx: rand(-6, 6),
        vy: -rand(5, 14) * (0.5 + z),
        r: 2 + z * 5,
        a: rand(0.12, 0.28) * (1.1 - z * 0.35),
        life: fresh ? rand(0, 8) : 0,
        max: rand(10, 18),
        ph: rand(0, Math.PI * 2)
      };
    };

    size();
    onLayout(size);

    onFrame(null, (dt) => {
      ctx.clearRect(0, 0, W, H);
      while (particles.length < count) particles.push(makeMote(true));
      if (particles.length > count) particles.length = count;

      for (let i = 0; i < particles.length; i++) {
        let p = particles[i];
        p.life += dt;
        if (p.life >= p.max) {
          p = particles[i] = makeMote(false);
        }
        p.x += (p.vx + Math.sin(S.t * 0.6 + p.ph) * 5) * dt;
        p.y += p.vy * dt - S.dy * (0.12 + p.z * 0.55);

        if (S.mOn) {
          const dx = p.x - S.mx;
          const dy = p.y - S.my;
          const d2 = dx * dx + dy * dy;
          if (d2 < 26000 && d2 > 1) {
            const d = Math.sqrt(d2);
            const force = ((1 - d / 161) * 65 * dt) / d;
            p.x += dx * force;
            p.y += dy * force;
          }
        }

        if (p.y < -24) p.y += H + 48;
        else if (p.y > H + 24) p.y -= H + 48;
        if (p.x < -24) p.x += W + 48;
        else if (p.x > W + 24) p.x -= W + 48;

        const env = Math.min(1, p.life / 2) * Math.min(1, (p.max - p.life) / 3);
        ctx.globalAlpha = clamp(p.a * env);
        ctx.fillStyle = "#d94e14";
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  });

  // 4. Cursor spotlight & card spotlight
  safe("pointer", () => {
    if (!finePointer || reduceMotion) return;

    const glow = document.createElement("div");
    glow.className = "cursor-glow";
    glow.setAttribute("aria-hidden", "true");
    body.appendChild(glow);

    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    let seen = false;

    window.addEventListener("pointermove", (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      tx = S.mx = e.clientX;
      ty = S.my = e.clientY;
      S.mOn = true;
      if (!seen) {
        seen = true;
        cx = tx;
        cy = ty;
      }
      glow.classList.add("on");
    }, { passive: true });

    window.addEventListener("pointerout", (e) => {
      if (!e.relatedTarget) {
        S.mOn = false;
        glow.classList.remove("on");
      }
    }, { passive: true });

    onFrame(null, (dt) => {
      if (!seen) return;
      cx = damp(cx, tx, 8, dt);
      cy = damp(cy, ty, 8, dt);
      glow.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    });

    document.querySelectorAll(".spot").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", Math.round(e.clientX - r.left) + "px");
        el.style.setProperty("--my", Math.round(e.clientY - r.top) + "px");
      });
      el.addEventListener("pointerleave", () => {
        el.style.setProperty("--mx", "-999px");
        el.style.setProperty("--my", "-999px");
      });
    });

    document.querySelectorAll(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.22;
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transform = "";
      });
    });

    const frame = document.getElementById("tiltFrame");
    if (frame) {
      const glare = frame.querySelector(".tilt-glare");
      frame.addEventListener("pointermove", (e) => {
        const r = frame.getBoundingClientRect();
        const px = clamp((e.clientX - r.left) / r.width);
        const py = clamp((e.clientY - r.top) / r.height);
        frame.style.transform = `rotateY(${((px - 0.5) * 12).toFixed(2)}deg) rotateX(${((0.5 - py) * 12).toFixed(2)}deg)`;
        if (glare) {
          glare.style.setProperty("--gx", (px * 100).toFixed(1) + "%");
          glare.style.setProperty("--gy", (py * 100).toFixed(1) + "%");
        }
      });
      frame.addEventListener("pointerleave", () => {
        frame.style.transform = "";
      });
    }
  });

  // 5. Nav sliding pill, scroll state & solar mode toggle
  safe("nav", () => {
    const nav = document.querySelector(".nav");
    const list = nav && nav.querySelector(".nav-list");
    if (!list) return;

    const links = [...list.querySelectorAll("a")];
    const active = list.querySelector("a.active") || links[0];
    const pill = document.createElement("span");
    pill.className = "nav-pill";
    pill.setAttribute("aria-hidden", "true");
    list.prepend(pill);

    let current = null;
    const place = (link, instant) => {
      if (current) current.classList.remove("pill-on");
      current = link;
      if (!link) return;
      if (instant) pill.style.transition = "none";
      pill.style.opacity = "1";
      pill.style.width = link.offsetWidth + "px";
      pill.style.transform = `translateX(${link.offsetLeft}px)`;
      link.classList.add("pill-on");
      if (instant) {
        void pill.offsetWidth;
        pill.style.transition = "";
      }
    };

    place(active, true);
    links.forEach((a) => {
      a.addEventListener("pointerenter", () => place(a, false));
      a.addEventListener("focus", () => place(a, false));
    });
    list.addEventListener("pointerleave", () => place(active, false));
    onLayout(() => place(current || active, true));

    let scrolled = false;
    onFrame(null, () => {
      const s = S.y > 28;
      if (s !== scrolled) {
        scrolled = s;
        nav.classList.toggle("scrolled", s);
      }
    });

    const toggleBtn = document.getElementById("themeToggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        const next = !body.classList.contains("solar-mode");
        body.classList.toggle("solar-mode", next);
        toggleBtn.setAttribute("aria-pressed", String(next));
        toggleBtn.querySelector(".tt-label").textContent = next ? "Solar Active" : "Solar Mode";
      });
    }
  });

  // 6. Scroll reveals, counters, pinned horizontal rail & timeline fuse
  safe("scroll-choreography", () => {
    const hero = document.querySelector(".hero");
    let heroH = 1;
    onLayout(() => {
      heroH = hero ? hero.offsetHeight || 1 : 1;
    });
    onFrame(null, () => {
      if (hero && !reduceMotion) {
        hero.style.setProperty("--hp", clamp(S.y / heroH).toFixed(4));
      }
    });

    const revealEls = [...document.querySelectorAll(".dcard, .section-head, .lab-grid, .rail-card, .tl-item")];
    revealEls.forEach((el, idx) => {
      el.classList.add("reveal");
      el.style.setProperty("--d", ((idx % 4) * 0.08).toFixed(2) + "s");
    });

    const show = (el) => {
      el.classList.add("in");
      el.dispatchEvent(new CustomEvent("revealed"));
    };

    const sections = [...document.querySelectorAll("section")];

    if (!("IntersectionObserver" in window) || reduceMotion) {
      revealEls.forEach(show);
      sections.forEach((s) => s.classList.add("lit"));
    } else {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          show(entry.target);
          io.unobserve(entry.target);
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
      revealEls.forEach((el) => io.observe(el));

      const ioSec = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("lit");
        });
      }, { rootMargin: "0px 0px -15% 0px" });
      sections.forEach((s) => ioSec.observe(s));
    }

    // Count-up numbers
    document.querySelectorAll("[data-count]").forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      if (Number.isNaN(target) || reduceMotion) return;

      const run = () => {
        const start = performance.now();
        const dur = 1200;
        const step = (now) => {
          const k = clamp((now - start) / dur);
          const eased = 1 - Math.pow(1 - k, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (k < 1) requestAnimationFrame(step);
          else el.textContent = target + suffix;
        };
        requestAnimationFrame(step);
      };

      const host = el.closest(".reveal");
      if (host && !host.classList.contains("in")) {
        host.addEventListener("revealed", run, { once: true });
      } else {
        setTimeout(run, 350);
      }
    });

    // Pinned horizontal scroll rail
    const track = document.querySelector(".pin-track");
    if (track) {
      const sticky = track.querySelector(".pin-sticky");
      const row = track.querySelector(".hscroll");
      const meter = track.querySelector(".pin-meter");
      const cards = [...row.children];
      let enabled = false;
      let dist = 0;
      let top = 0;
      let centers = [];

      onLayout(() => {
        enabled = !reduceMotion && window.innerWidth > 960;
        if (!enabled) {
          track.style.height = "";
          row.style.transform = "";
          return;
        }
        const pad = parseFloat(getComputedStyle(row).paddingLeft) || 28;
        const last = cards[cards.length - 1];
        dist = Math.max(0, last.offsetLeft + last.offsetWidth - (window.innerWidth - pad));
        track.style.height = Math.round(sticky.offsetHeight + dist) + "px";
        top = track.getBoundingClientRect().top + window.scrollY;
        centers = cards.map((c) => c.offsetLeft + c.offsetWidth / 2);
      });

      onFrame(null, () => {
        if (!enabled) return;
        const k = dist > 0 ? clamp((S.y - top) / dist) : 0;
        const x = -k * dist;
        row.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`;
        if (meter) meter.style.setProperty("--sp", k.toFixed(4));
        const mid = S.vw / 2;
        cards.forEach((c, i) => {
          const focus = 1 - clamp(Math.abs(centers[i] + x - mid) / (S.vw * 0.65));
          c.style.setProperty("--focus", focus.toFixed(3));
        });
      });
    }

    // Timeline fuse fill
    const tl = document.querySelector(".timeline");
    if (tl) {
      const items = [...tl.querySelectorAll(".tl-item")];
      let offs = [];
      onLayout(() => {
        offs = items.map((it) => it.offsetTop + 10);
      });
      onFrame(null, () => {
        const rect = tl.getBoundingClientRect();
        const mark = S.vh * 0.65;
        const k = reduceMotion ? 1 : clamp((mark - rect.top) / Math.max(1, rect.height));
        tl.style.setProperty("--fp", k.toFixed(4));
        tl.style.setProperty("--fo", k > 0.01 && k < 0.99 ? "1" : "0");
        items.forEach((it, i) => {
          it.classList.toggle("lit", reduceMotion || rect.top + offs[i] < mark);
        });
      });
    }
  });

  // 7. Interactive Portfolio Tabs & Expandable Drawers
  safe("workspace-deck", () => {
    const tabs = [...document.querySelectorAll(".vtab")];
    const cards = [...document.querySelectorAll("#dossierGrid .dcard")];

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const view = tab.dataset.view;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", String(active));
        });
        cards.forEach((card) => {
          const match = view === "all" || card.dataset.category === view;
          card.classList.toggle("hidden-card", !match);
        });
        relayout();
      });
    });

    document.querySelectorAll(".detail-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.expand;
        const drawer = id && document.getElementById(id);
        if (!drawer) return;
        const open = drawer.hasAttribute("hidden");
        if (open) drawer.removeAttribute("hidden");
        else drawer.setAttribute("hidden", "");
        btn.textContent = open ? "Hide details" : "Inspect details";
        relayout();
      });
    });
  });

  // 8. Live Hero Scope Canvas + Interactive Lab Simulator
  safe("simulators", () => {
    const scope = document.getElementById("heroScope");
    const sctx = scope && scope.getContext("2d");
    const roPhase = document.getElementById("roPhase");
    const roEff = document.getElementById("roEff");
    const roLat = document.getElementById("roLat");

    if (sctx) {
      onFrame(null, () => {
        const w = scope.width;
        const h = scope.height;
        sctx.clearRect(0, 0, w, h);
        sctx.fillStyle = "#121720";
        sctx.fillRect(0, 0, w, h);

        // Grid lines
        sctx.strokeStyle = "rgba(255,255,255,0.07)";
        sctx.lineWidth = 1;
        for (let x = 0; x <= w; x += 44) {
          sctx.beginPath();
          sctx.moveTo(x, 0);
          sctx.lineTo(x, h);
          sctx.stroke();
        }
        for (let y = 0; y <= h; y += 40) {
          sctx.beginPath();
          sctx.moveTo(0, y);
          sctx.lineTo(w, y);
          sctx.stroke();
        }

        // Primary harmonic wave
        sctx.strokeStyle = "#f59e0b";
        sctx.lineWidth = 2.5;
        sctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const nx = x / w;
          const y = h * 0.5 + Math.sin(nx * Math.PI * 4 - S.t * 2.4) * (h * 0.24);
          if (x === 0) sctx.moveTo(x, y);
          else sctx.lineTo(x, y);
        }
        sctx.stroke();

        // Secondary phase envelope
        sctx.strokeStyle = "rgba(240, 125, 26, 0.55)";
        sctx.lineWidth = 1.5;
        sctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const nx = x / w;
          const y = h * 0.5 + Math.cos(nx * Math.PI * 2 + S.t * 1.4) * (h * 0.34);
          if (x === 0) sctx.moveTo(x, y);
          else sctx.lineTo(x, y);
        }
        sctx.stroke();

        const phaseMod = ((S.t * 1.2) % (Math.PI * 2)).toFixed(2);
        const effVal = (93.5 + Math.sin(S.t * 0.8) * 1.4).toFixed(1);
        if (roPhase) roPhase.textContent = phaseMod + " rad";
        if (roEff) roEff.textContent = effVal + "%";
        if (roLat) roLat.textContent = "0.9 ms";
      });
    }

    const labLoad = document.getElementById("labLoad");
    const labRec = document.getElementById("labRec");
    const labRes = document.getElementById("labRes");
    const labChart = document.getElementById("labChart");
    const lctx = labChart && labChart.getContext("2d");

    if (labLoad && labRec && labRes && lctx) {
      const updateLab = () => {
        const load = +labLoad.value;
        const rec = +labRec.value;
        const res = +labRes.value;

        document.getElementById("labLoadOut").textContent = load + "%";
        document.getElementById("labRecOut").textContent = rec + "%";
        document.getElementById("labResOut").textContent = res + "%";

        const effectiveDemand = load * (1 - rec / 150);
        const margin = +(100 - effectiveDemand - res).toFixed(1);
        const stint = +(clamp((100 + rec * 1.2) / Math.max(25, load), 0.5, 3.5)).toFixed(2);

        const marginEl = document.getElementById("labMargin");
        const stintEl = document.getElementById("labStint");
        const statusEl = document.getElementById("labStatus");

        marginEl.textContent = (margin >= 0 ? "+" : "") + margin + "%";
        stintEl.textContent = stint + "x";

        statusEl.classList.remove("status-ok", "status-warn", "status-bad");
        if (margin >= 6) {
          statusEl.textContent = "WITHIN ENVELOPE";
          statusEl.classList.add("status-ok");
        } else if (margin >= -2) {
          statusEl.textContent = "NEAR BOUNDARY";
          statusEl.classList.add("status-warn");
        } else {
          statusEl.textContent = "DEFICIT RISK";
          statusEl.classList.add("status-bad");
        }

        const w = labChart.width;
        const h = labChart.height;
        lctx.clearRect(0, 0, w, h);

        // Reserve floor line
        const floorY = h - (res / 100) * (h - 32) - 16;
        lctx.strokeStyle = "rgba(180, 83, 9, 0.55)";
        lctx.setLineDash([5, 5]);
        lctx.beginPath();
        lctx.moveTo(16, floorY);
        lctx.lineTo(w - 16, floorY);
        lctx.stroke();
        lctx.setLineDash([]);

        // Available headroom curve across load sweep
        lctx.strokeStyle = "#d94e14";
        lctx.lineWidth = 3;
        lctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const xFrac = i / 40;
          const x = 16 + xFrac * (w - 32);
          const sweepLoad = 20 + xFrac * 80;
          const avail = clamp(100 - sweepLoad * (1 - rec / 150), 0, 100);
          const y = h - (avail / 100) * (h - 32) - 16;
          if (i === 0) lctx.moveTo(x, y);
          else lctx.lineTo(x, y);
        }
        lctx.stroke();

        // Active operating point marker
        const curFrac = clamp((load - 20) / 80);
        const curX = 16 + curFrac * (w - 32);
        const curAvail = clamp(100 - effectiveDemand, 0, 100);
        const curY = h - (curAvail / 100) * (h - 32) - 16;

        lctx.fillStyle = "#14181f";
        lctx.beginPath();
        lctx.arc(curX, curY, 6, 0, Math.PI * 2);
        lctx.fill();
      };

      [labLoad, labRec, labRes].forEach((inp) => inp.addEventListener("input", updateLab));

      document.querySelectorAll(".preset-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          const p = btn.dataset.preset;
          if (p === "sprint") {
            labLoad.value = 84;
            labRec.value = 32;
            labRes.value = 14;
          } else if (p === "endurance") {
            labLoad.value = 52;
            labRec.value = 36;
            labRes.value = 28;
          } else {
            labLoad.value = 68;
            labRec.value = 24;
            labRes.value = 20;
          }
          updateLab();
        });
      });

      updateLab();
    }
  });

  // 9. Keyboard-accessible Lightbox
  safe("lightbox", () => {
    const box = document.getElementById("lightbox");
    const inner = document.getElementById("lbInner");
    const closeBtn = document.getElementById("lbClose");
    if (!box || !inner || !closeBtn) return;

    let opener = null;
    const close = () => {
      if (box.hasAttribute("hidden")) return;
      box.setAttribute("hidden", "");
      if (opener) opener.focus({ preventScroll: true });
    };

    closeBtn.addEventListener("click", close);
    box.addEventListener("click", (e) => {
      if (e.target === box) close();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") close();
    });
  });

  // Layout & animation loop
  let resizeTimer = 0;
  const scheduleLayout = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(relayout, 100);
  };

  window.addEventListener("resize", scheduleLayout, { passive: true });
  window.addEventListener("load", relayout);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(relayout);
  }
  relayout();

  let lastNow = performance.now();
  const tick = (now) => {
    const dt = clamp((now - lastNow) / 1000, 0.001, 0.05);
    lastNow = now;
    S.t += dt;

    const y = window.scrollY;
    S.dy = y - S.y;
    S.y = y;
    S.vy = damp(S.vy, S.dy / dt, 10, dt);

    for (let i = 0; i < reads.length; i++) reads[i](dt);
    for (let i = 0; i < writes.length; i++) writes[i](dt);

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add("loaded")));
  root.classList.add("fx-ready");
})();
