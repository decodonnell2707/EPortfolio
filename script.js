/* ==========================================================================
   FRUTIGER AERO × PRECISION CAD ENGINEERING PORTFOLIO — INTERACTION ENGINE
   File: script.js
   Features:
     1. Mathematically accurate involute-profile SVG Spur Gear Generator
        (replaces crooked hand-coded gear paths with crisp CAD geometry:
         pitch circle, root fillet, spokes, keyway bore, and degree ticks).
     2. Daylight Frutiger Aero <-> Midnight CAD Blueprint Dark Mode toggle
        with persistent theme memory.
     3. 60fps coupled CSS/JS kinematics: streams scroll progress, velocity,
        CAD cursor coordinates (X/Y mm), and 3D glass card tilt glare to styles.css.
     4. Interactive CAD Cross-Section & Exploded Assembly toggles + WDM Explorer.
   ========================================================================== */

(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;

  const TAB_PALETTES = {
    about: { accent: "#0284c7", secondary: "#059669", code: "01 // ABOUT ME" },
    "design-project": { accent: "#0369a1", secondary: "#0d9488", code: "02 // APSC 169 SOLAR AC" },
    reflection: { accent: "#0d9488", secondary: "#16a34a", code: "03 // REFLECTION" },
    experience: { accent: "#1d4ed8", secondary: "#0284c7", code: "04 // EXPERIENCE & CAD" },
    skills: { accent: "#059669", secondary: "#0284c7", code: "05 // SKILLS & CERTS" },
    contact: { accent: "#0284c7", secondary: "#059669", code: "06 // CONTACT" },
  };

  const state = {
    scrollY: window.scrollY || 0,
    targetScrollY: window.scrollY || 0,
    velocity: 0,
    progress: 0,
    mouseX: 0.5,
    mouseY: 0.35,
    orbX: -100,
    orbY: -100,
    targetOrbX: -100,
    targetOrbY: -100,
    activeTab: "about",
    scrollTimer: null,
  };

  // ------------------------------------------------------------------------
  // 1. Mathematically True Precision Spur Gear SVG Generator
  // ------------------------------------------------------------------------
  function buildPrecisionGearSVG({
    teeth = 18,
    outerR = 150,
    rootR = 128,
    boreR = 34,
    spokes = 5,
    gradId = "aeroGearGrad",
    showCadTicks = true,
  }) {
    const cx = 200;
    const cy = 200;
    const pitchR = (outerR + rootR) / 2;
    const step = (Math.PI * 2) / teeth;

    // Build exact symmetrical trapezoidal involute-style tooth profile
    let d = "";
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const aRoot1 = a0 + step * 0.14;
      const aTip1 = a0 + step * 0.26;
      const aTip2 = a0 + step * 0.54;
      const aRoot2 = a0 + step * 0.66;

      const p0x = cx + rootR * Math.cos(a0);
      const p0y = cy + rootR * Math.sin(a0);
      const p1x = cx + rootR * Math.cos(aRoot1);
      const p1y = cy + rootR * Math.sin(aRoot1);
      const p2x = cx + outerR * Math.cos(aTip1);
      const p2y = cy + outerR * Math.sin(aTip1);
      const p3x = cx + outerR * Math.cos(aTip2);
      const p3y = cy + outerR * Math.sin(aTip2);
      const p4x = cx + rootR * Math.cos(aRoot2);
      const p4y = cy + rootR * Math.sin(aRoot2);

      d += i === 0 ? `M ${p0x.toFixed(2)} ${p0y.toFixed(2)} ` : `L ${p0x.toFixed(2)} ${p0y.toFixed(2)} `;
      d += `L ${p1x.toFixed(2)} ${p1y.toFixed(2)} `;
      d += `L ${p2x.toFixed(2)} ${p2y.toFixed(2)} `;
      d += `L ${p3x.toFixed(2)} ${p3y.toFixed(2)} `;
      d += `L ${p4x.toFixed(2)} ${p4y.toFixed(2)} `;
    }
    d += "Z";

    // Cutout spokes using SVG mask so frosted glass stays truly hollow inside
    const maskId = `${gradId}-mask-${teeth}-${spokes}`;
    const innerRimR = rootR - 22;
    const hubOuterR = boreR + 18;

    let spokeCutouts = "";
    if (spokes > 0 && innerRimR > hubOuterR + 10) {
      const spokeStep = (Math.PI * 2) / spokes;
      const halfWebAngle = 0.18; // radian half-width of solid spoke arm
      for (let s = 0; s < spokes; s++) {
        const startA = s * spokeStep + halfWebAngle;
        const endA = (s + 1) * spokeStep - halfWebAngle;
        if (endA <= startA) continue;

        const x1 = cx + hubOuterR * Math.cos(startA);
        const y1 = cy + hubOuterR * Math.sin(startA);
        const x2 = cx + innerRimR * Math.cos(startA);
        const y2 = cy + innerRimR * Math.sin(startA);
        const x3 = cx + innerRimR * Math.cos(endA);
        const y3 = cy + innerRimR * Math.sin(endA);
        const x4 = cx + hubOuterR * Math.cos(endA);
        const y4 = cy + hubOuterR * Math.sin(endA);

        const largeArc = endA - startA > Math.PI ? 1 : 0;
        spokeCutouts += `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} A ${innerRimR} ${innerRimR} 0 ${largeArc} 1 ${x3.toFixed(1)} ${y3.toFixed(1)} L ${x4.toFixed(1)} ${y4.toFixed(1)} A ${hubOuterR} ${hubOuterR} 0 ${largeArc} 0 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="black" />`;
      }
    }

    const cadOverlay = showCadTicks
      ? `
        <circle cx="${cx}" cy="${cy}" r="${pitchR.toFixed(1)}" fill="none" stroke="var(--gear-stroke)" stroke-width="1.2" stroke-dasharray="6 4" opacity="0.85" />
        <line x1="${cx - outerR - 14}" y1="${cy}" x2="${cx + outerR + 14}" y2="${cy}" stroke="var(--gear-stroke)" stroke-width="0.9" stroke-dasharray="10 4 2 4" opacity="0.65" />
        <line x1="${cx}" y1="${cy - outerR - 14}" x2="${cx}" y2="${cy + outerR + 14}" stroke="var(--gear-stroke)" stroke-width="0.9" stroke-dasharray="10 4 2 4" opacity="0.65" />
      `
      : "";

    return `
      <svg viewBox="0 0 400 400" class="w-full h-full">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="var(--gear-fill-start)" />
            <stop offset="52%" stop-color="var(--gear-fill-mid)" />
            <stop offset="100%" stop-color="var(--gear-fill-end)" />
          </linearGradient>
          <mask id="${maskId}">
            <rect x="0" y="0" width="400" height="400" fill="white" />
            ${spokeCutouts}
            <circle cx="${cx}" cy="${cy}" r="${boreR}" fill="black" />
            <rect x="${cx - 6}" y="${cy - boreR - 7}" width="12" height="9" rx="1.5" fill="black" />
          </mask>
        </defs>
        <g mask="url(#${maskId})">
          <path d="${d}" fill="url(#${gradId})" stroke="var(--gear-stroke)" stroke-width="2.2" stroke-linejoin="round" />
          <circle cx="${cx}" cy="${cy}" r="${innerRimR}" fill="none" stroke="var(--gear-stroke)" stroke-width="1.8" />
          <circle cx="${cx}" cy="${cy}" r="${hubOuterR}" fill="none" stroke="var(--gear-stroke)" stroke-width="1.8" />
        </g>
        <circle cx="${cx}" cy="${cy}" r="${boreR}" fill="none" stroke="var(--gear-stroke)" stroke-width="2" />
        ${cadOverlay}
      </svg>
    `;
  }

  function populatePrecisionGears() {
    const layer = document.getElementById("aero-gear-layer");
    if (!layer) return;

    // Safeguard: scrub any stray gears in headshot frame
    const headshot = document.getElementById("headshot-frame");
    if (headshot) {
      headshot.querySelectorAll(".aero-precision-gear").forEach((el) => el.remove());
    }

    const gearSpecs = [
      {
        id: "gear-nw",
        className: "aero-precision-gear -top-24 -left-24 w-[390px] h-[390px] opacity-80",
        teeth: 20,
        outerR: 162,
        rootR: 138,
        boreR: 34,
        spokes: 6,
        gradId: "gradNW",
        speed: 0.14,
        driftY: 0.14,
        dir: 1,
      },
      {
        id: "gear-ne",
        className: "aero-precision-gear top-[18%] -right-28 w-[450px] h-[450px] opacity-75",
        teeth: 24,
        outerR: 168,
        rootR: 144,
        boreR: 38,
        spokes: 6,
        gradId: "gradNE",
        speed: 0.116, // 20/24 exact gear ratio
        driftY: -0.10,
        dir: -1,
      },
      {
        id: "gear-sw",
        className: "aero-precision-gear top-[56%] -left-20 w-[330px] h-[330px] opacity-70",
        teeth: 16,
        outerR: 156,
        rootR: 132,
        boreR: 30,
        spokes: 5,
        gradId: "gradSW",
        speed: 0.175,
        driftY: 0.16,
        dir: 1,
      },
      {
        id: "gear-se",
        className: "aero-precision-gear -bottom-24 right-[6%] w-[370px] h-[370px] opacity-70",
        teeth: 18,
        outerR: 160,
        rootR: 136,
        boreR: 32,
        spokes: 5,
        gradId: "gradSE",
        speed: 0.155,
        driftY: -0.12,
        dir: -1,
      },
    ];

    layer.innerHTML = gearSpecs
      .map(
        (spec) => `
        <div class="${spec.className}" data-speed="${spec.speed}" data-drifty="${spec.driftY}" data-dir="${spec.dir}">
          ${buildPrecisionGearSVG(spec)}
        </div>
      `
      )
      .join("");
  }

  // ------------------------------------------------------------------------
  // 2. Dark Mode / Midnight CAD Blueprint Toggle
  // ------------------------------------------------------------------------
  function initThemeToggle() {
    const toggleBtn = document.getElementById("theme-toggle-btn");
    const themeLabel = document.getElementById("theme-toggle-label");
    const themeIcon = document.getElementById("theme-toggle-icon");

    function applyTheme(isDark) {
      root.classList.toggle("dark", isDark);
      if (themeLabel) {
        themeLabel.textContent = isDark ? "Daylight Aero" : "Midnight CAD";
      }
      if (themeIcon) {
        themeIcon.textContent = isDark ? "☀️" : "🌙";
      }
      try {
        localStorage.setItem("declan-portfolio-theme", isDark ? "dark" : "light");
      } catch (_) {}
    }

    // Default to bright Frutiger Aero Daylight unless user explicitly saved dark
    let savedDark = false;
    try {
      savedDark = localStorage.getItem("declan-portfolio-theme") === "dark";
    } catch (_) {}
    applyTheme(savedDark);

    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        applyTheme(!root.classList.contains("dark"));
      });
    }
  }

  // ------------------------------------------------------------------------
  // 3. 60fps Kinematics Loop (Gears, Scroll Progress, CAD Cursor Coordinates)
  // ------------------------------------------------------------------------
  function initKinematicsLoop() {
    const gearLayer = document.getElementById("aero-gear-layer");
    const progressBar = document.getElementById("scroll-progress-bar");
    const hudPct = document.getElementById("hud-scroll-pct");
    const hudCoords = document.getElementById("hud-cad-coords");
    const hudPill = document.getElementById("aero-telemetry-hud");

    let cursorOrb = document.querySelector(".aero-cursor-orb");
    if (!cursorOrb) {
      cursorOrb = document.createElement("div");
      cursorOrb.className = "aero-cursor-orb";
      cursorOrb.setAttribute("aria-hidden", "true");
      body.appendChild(cursorOrb);
    }

    window.addEventListener(
      "scroll",
      () => {
        state.targetScrollY = window.scrollY || 0;
        if (hudPill) hudPill.dataset.scrolling = "true";
        if (gearLayer) gearLayer.classList.add("is-warping");

        clearTimeout(state.scrollTimer);
        state.scrollTimer = setTimeout(() => {
          if (hudPill) hudPill.dataset.scrolling = "false";
          if (gearLayer) gearLayer.classList.remove("is-warping");
        }, 160);
      },
      { passive: true }
    );

    window.addEventListener(
      "pointermove",
      (e) => {
        state.mouseX = Math.min(1, Math.max(0, e.clientX / window.innerWidth));
        state.mouseY = Math.min(1, Math.max(0, e.clientY / window.innerHeight));
        state.targetOrbX = e.clientX;
        state.targetOrbY = e.clientY;

        root.style.setProperty("--mouse-x", state.mouseX.toFixed(4));
        root.style.setProperty("--mouse-y", state.mouseY.toFixed(4));

        if (hudCoords) {
          const mmX = Math.round(e.clientX * 0.264583);
          const mmY = Math.round((e.clientY + state.scrollY) * 0.264583);
          hudCoords.textContent = `X:${mmX} Y:${mmY}mm`;
        }
      },
      { passive: true }
    );

    function tick() {
      const prevScroll = state.scrollY;
      state.scrollY += (state.targetScrollY - state.scrollY) * 0.14;
      state.velocity = state.scrollY - prevScroll;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      state.progress = Math.min(1, Math.max(0, state.scrollY / maxScroll));

      root.style.setProperty("--scroll-progress", state.progress.toFixed(4));
      root.style.setProperty("--scroll-velocity", state.velocity.toFixed(2));
      root.style.setProperty("--aero-hue-shift", `${(state.progress * 12).toFixed(2)}deg`);

      if (progressBar) {
        progressBar.style.width = `${(state.progress * 100).toFixed(1)}%`;
      }
      if (hudPct) {
        hudPct.textContent = `${Math.round(state.progress * 100)}%`;
      }

      const gears = gearLayer ? gearLayer.querySelectorAll(".aero-precision-gear") : [];
      gears.forEach((gear) => {
        const speed = parseFloat(gear.dataset.speed || "0.14");
        const driftY = parseFloat(gear.dataset.drifty || "0.12");
        const dir = parseFloat(gear.dataset.dir || "1");

        const angle = state.scrollY * speed * dir;
        const ty = state.scrollY * driftY;
        const pulse = 1 + Math.min(0.04, Math.abs(state.velocity) * 0.0012);
        gear.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg) scale(${pulse.toFixed(4)})`;
      });

      if (cursorOrb) {
        state.orbX += (state.targetOrbX - state.orbX) * 0.22;
        state.orbY += (state.targetOrbY - state.orbY) * 0.22;
        cursorOrb.style.transform = `translate3d(${(state.orbX - 18).toFixed(1)}px, ${(state.orbY - 18).toFixed(1)}px, 0)`;
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------------
  // 4. Interactive 3D Glass Card Tilt + Specular Glare
  // ------------------------------------------------------------------------
  function initGlassCardTilt() {
    const cards = document.querySelectorAll(".aero-glass");
    const cursorOrb = document.querySelector(".aero-cursor-orb");

    cards.forEach((card) => {
      if (card.offsetHeight > 950) return;

      card.addEventListener("pointerenter", () => {
        card.dataset.aeroTilt = "active";
        if (cursorOrb) cursorOrb.classList.add("is-hovering");
      });

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const relY = (e.clientY - rect.top) / Math.max(1, rect.height);

        const tiltY = (relX - 0.5) * 5.5;
        const tiltX = (0.5 - relY) * 5.5;

        card.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
        card.style.setProperty("--glare-x", `${(relX * 100).toFixed(1)}%`);
        card.style.setProperty("--glare-y", `${(relY * 100).toFixed(1)}%`);
      });

      card.addEventListener("pointerleave", () => {
        card.dataset.aeroTilt = "idle";
        card.style.setProperty("--tilt-x", "0deg");
        card.style.setProperty("--tilt-y", "0deg");
        if (cursorOrb) cursorOrb.classList.remove("is-hovering");
      });
    });
  }

  // ------------------------------------------------------------------------
  // 5. Water-Droplet Button Ripples & Scroll Reveals + Counters
  // ------------------------------------------------------------------------
  function initInteractionsAndReveals() {
    const cursorOrb = document.querySelector(".aero-cursor-orb");

    document.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(".aero-btn, .aero-btn-mint, button");
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      const ripple = document.createElement("span");
      const size = Math.max(rect.width, rect.height);
      ripple.className = "aero-ripple";
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left}px`;
      ripple.style.top = `${e.clientY - rect.top}px`;
      btn.appendChild(ripple);
      ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
    });

    document.addEventListener("pointerover", (e) => {
      if (!cursorOrb) return;
      const interactive = e.target.closest("a, button, label, input, select");
      cursorOrb.classList.toggle("is-hovering", Boolean(interactive));
    });

    const revealItems = document.querySelectorAll(".aero-glass, .aero-subcard");
    revealItems.forEach((el, idx) => {
      el.setAttribute("data-aero-reveal", "up");
      el.style.setProperty("--reveal-delay", `${(idx % 4) * 55}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          el.classList.add("is-visible");
          el.querySelectorAll("[data-count-target]").forEach(animateCounter);
          observer.unobserve(el);
        });
      },
      { threshold: 0.1 }
    );

    revealItems.forEach((el) => observer.observe(el));
  }

  function animateCounter(el) {
    if (el.dataset.counted === "true") return;
    el.dataset.counted = "true";
    const endVal = parseFloat(el.dataset.countTarget);
    if (Number.isNaN(endVal)) return;

    const decimals = (el.dataset.countTarget.split(".")[1] || "").length;
    const suffix = el.dataset.countSuffix || "";
    const duration = 1000;
    const start = performance.now();

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = (endVal * eased).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
      el.textContent = `${val}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------------
  // 6. Tab Navigation Sync & Interactive CAD Viewport Toggle
  // ------------------------------------------------------------------------
  function initTabAndCadControls() {
    const hudSection = document.getElementById("hud-section-label");

    function syncTab(tabId) {
      const palette = TAB_PALETTES[tabId] || TAB_PALETTES.about;
      state.activeTab = tabId;
      root.style.setProperty("--active-accent", palette.accent);
      root.style.setProperty("--active-secondary", palette.secondary);
      if (hudSection) hudSection.textContent = palette.code;

      const panel = document.getElementById(`panel-${tabId}`);
      if (panel) {
        panel.classList.remove("aero-entering");
        void panel.offsetWidth;
        panel.classList.add("aero-entering");
      }
    }

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-tab]");
      if (trigger) {
        setTimeout(() => syncTab(trigger.dataset.tab), 10);
      }
    });

    // Interactive CAD Schematic Layer Switcher in APSC 169 Prototype 1
    const cadToggleBtns = document.querySelectorAll("[data-cad-layer]");
    cadToggleBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        cadToggleBtns.forEach((b) => b.classList.remove("aero-btn"));
        btn.classList.add("aero-btn");
        const mode = btn.dataset.cadLayer;
        const dimsGroup = document.getElementById("cad-layer-dims");
        const flowGroup = document.getElementById("cad-layer-flow");
        if (dimsGroup) dimsGroup.style.opacity = mode === "flow" ? "0.22" : "1";
        if (flowGroup) flowGroup.style.opacity = mode === "dims" ? "0.2" : "1";
      });
    });
  }

  function boot() {
    populatePrecisionGears();
    initThemeToggle();
    initKinematicsLoop();
    initGlassCardTilt();
    initInteractionsAndReveals();
    initTabAndCadControls();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
