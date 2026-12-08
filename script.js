/* ==========================================================================
   FRUTIGER AERO ENGINEERING PORTFOLIO — INTERACTION & TELEMETRY ENGINE
   File: script.js
   Two-way communication with styles.css:
     1. Writes real-time CSS variables (--scroll-progress, --scroll-velocity,
        --mouse-x, --mouse-y, --tilt-x, --tilt-y, --glare-x, --glare-y,
        --aero-hue-shift, --active-accent) directly to :root and card nodes.
     2. Reads computed CSS custom properties from styles.css to synchronize
        animations, gear kinematics, and tab accent palettes.
     3. Broadcasts 'aero:statechange' CustomEvents so any module or widget
        can react to scroll, tab switches, or pointer interactions.
   ========================================================================== */

(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;

  const TAB_PALETTES = {
    about: { accent: "#0ea5e9", secondary: "#10b981", code: "01 // ABOUT ME" },
    "design-project": { accent: "#0284c7", secondary: "#14b8a6", code: "02 // APSC 169 SOLAR AC" },
    reflection: { accent: "#0d9488", secondary: "#22c55e", code: "03 // REFLECTION" },
    experience: { accent: "#2563eb", secondary: "#06b6d4", code: "04 // EXPERIENCE & CAD" },
    skills: { accent: "#059669", secondary: "#0ea5e9", code: "05 // SKILLS & CERTS" },
    contact: { accent: "#0284c7", secondary: "#10b981", code: "06 // CONTACT" },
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

  // Emit state updates for cross-component communication
  function emitAeroState(type, detail = {}) {
    window.dispatchEvent(
      new CustomEvent("aero:statechange", {
        detail: { type, state: { ...state }, ...detail },
      })
    );
  }

  // Read token from styles.css to confirm CSS<->JS handshake
  function readCssToken(name, fallback = "") {
    const val = getComputedStyle(root).getPropertyValue(name).trim();
    return val || fallback;
  }

  // ------------------------------------------------------------------------
  // 1. Initialize Frutiger Aero Atmosphere & Cursor Halo
  // ------------------------------------------------------------------------
  function initAtmosphere() {
    body.classList.add("aero-enhanced");

    // Ensure headshot box stays strictly gear-free
    const headshot = document.getElementById("headshot-frame");
    if (headshot) {
      headshot.querySelectorAll(".aero-frosted-gear, .gear-element").forEach((el) => el.remove());
    }

    // Create ambient liquid glass cursor orb
    if (!document.querySelector(".aero-cursor-orb")) {
      const orb = document.createElement("div");
      orb.className = "aero-cursor-orb";
      orb.setAttribute("aria-hidden", "true");
      body.appendChild(orb);
    }
  }

  // ------------------------------------------------------------------------
  // 2. Smooth 60fps Kinematics Loop (Scroll, Frosted Gears & Cursor Orb)
  // ------------------------------------------------------------------------
  function initKinematicsLoop() {
    const gearLayer = document.getElementById("aero-gear-layer");
    const gears = gearLayer ? Array.from(gearLayer.querySelectorAll(".aero-frosted-gear")) : [];
    const progressBar = document.getElementById("scroll-progress-bar");
    const hudPct = document.getElementById("hud-scroll-pct");
    const hudPill = document.getElementById("aero-telemetry-hud");
    const cursorOrb = document.querySelector(".aero-cursor-orb");

    // Assign interlocking gear ratios & directions
    const gearConfigs = [
      { speed: 0.14, driftY: 0.16, dir: 1 },
      { speed: 0.21, driftY: -0.12, dir: -1 },
      { speed: 0.11, driftY: 0.19, dir: 1 },
      { speed: 0.18, driftY: -0.15, dir: -1 },
    ];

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
        }, 180);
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
      },
      { passive: true }
    );

    function tick() {
      const prevScroll = state.scrollY;
      state.scrollY += (state.targetScrollY - state.scrollY) * 0.12;
      state.velocity = state.scrollY - prevScroll;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      state.progress = Math.min(1, Math.max(0, state.scrollY / maxScroll));

      // Push live scroll variables to styles.css
      root.style.setProperty("--scroll-progress", state.progress.toFixed(4));
      root.style.setProperty("--scroll-velocity", state.velocity.toFixed(2));
      root.style.setProperty("--aero-hue-shift", `${(state.progress * 14).toFixed(2)}deg`);

      if (progressBar) {
        progressBar.style.width = `${(state.progress * 100).toFixed(1)}%`;
      }
      if (hudPct) {
        hudPct.textContent = `${Math.round(state.progress * 100)}%`;
      }

      // Drive background frosted-glass gears with interlocking rotation + parallax drift
      gears.forEach((gear, idx) => {
        const cfg = gearConfigs[idx % gearConfigs.length];
        const angle = state.scrollY * cfg.speed * cfg.dir;
        const translateY = state.scrollY * cfg.driftY;
        const scalePulse = 1 + Math.min(0.05, Math.abs(state.velocity) * 0.0015);
        gear.style.transform = `translate3d(0, ${translateY.toFixed(1)}px, 0) rotate(${angle.toFixed(2)}deg) scale(${scalePulse.toFixed(4)})`;
      });

      // Smooth cursor orb lag
      if (cursorOrb) {
        state.orbX += (state.targetOrbX - state.orbX) * 0.18;
        state.orbY += (state.targetOrbY - state.orbY) * 0.18;
        cursorOrb.style.transform = `translate3d(${(state.orbX - 17).toFixed(1)}px, ${(state.orbY - 17).toFixed(1)}px, 0)`;
      }

      requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------------
  // 3. Interactive 3D Tilt & Cursor Specular Glare on Glass Cards
  // ------------------------------------------------------------------------
  function initGlassCardTilt() {
    const cards = document.querySelectorAll(".aero-glass");
    const cursorOrb = document.querySelector(".aero-cursor-orb");

    cards.forEach((card) => {
      // Skip oversized full-page wrappers so reading long text stays effortless
      if (card.offsetHeight > 900) return;

      card.addEventListener("pointerenter", () => {
        card.dataset.aeroTilt = "active";
        if (cursorOrb) cursorOrb.classList.add("is-hovering");
      });

      card.addEventListener("pointermove", (e) => {
        const rect = card.getBoundingClientRect();
        const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
        const relY = (e.clientY - rect.top) / Math.max(1, rect.height);

        const tiltY = (relX - 0.5) * 6.5;
        const tiltX = (0.5 - relY) * 6.5;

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
  // 4. Liquid Water Ripple Effect on Glossy Aero Buttons
  // ------------------------------------------------------------------------
  function initButtonRipples() {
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
      const interactive = e.target.closest("a, button, [role='button'], input, select");
      cursorOrb.classList.toggle("is-hovering", Boolean(interactive));
    });
  }

  // ------------------------------------------------------------------------
  // 5. Staggered IntersectionObserver Reveals + Metric Count-Up
  // ------------------------------------------------------------------------
  function initScrollReveals() {
    const candidates = document.querySelectorAll(
      ".aero-glass, article, .reveal-up, .reveal-left, .reveal-right, [data-aero-reveal]"
    );

    candidates.forEach((el, idx) => {
      if (!el.hasAttribute("data-aero-reveal")) {
        el.setAttribute("data-aero-reveal", "up");
      }
      el.style.setProperty("--reveal-delay", `${(idx % 5) * 65}ms`);
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const target = entry.target;
          target.classList.add("is-visible");

          // Trigger numeric counter animation if element contains [data-count-target]
          target.querySelectorAll("[data-count-target]").forEach(animateCounter);
          if (target.hasAttribute("data-count-target")) animateCounter(target);

          observer.unobserve(target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -30px 0px" }
    );

    candidates.forEach((el) => observer.observe(el));
  }

  function animateCounter(el) {
    if (el.dataset.counted === "true") return;
    el.dataset.counted = "true";

    const endVal = parseFloat(el.dataset.countTarget);
    if (Number.isNaN(endVal)) return;

    const decimals = (el.dataset.countTarget.split(".")[1] || "").length;
    const prefix = el.dataset.countPrefix || "";
    const suffix = el.dataset.countSuffix || "";
    const duration = 1100;
    const startTime = performance.now();

    function step(now) {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = (endVal * eased).toFixed(decimals);
      el.textContent = `${prefix}${Number(current).toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;

      if (t < 1) requestAnimationFrame(step);
    }

    requestAnimationFrame(step);
  }

  // ------------------------------------------------------------------------
  // 6. Tab Navigation Sync (Updates CSS Accent Tokens & Animates Panels)
  // ------------------------------------------------------------------------
  function initTabSync() {
    const hudSection = document.getElementById("hud-section-label");

    function syncTabVisuals(tabId) {
      const palette = TAB_PALETTES[tabId] || TAB_PALETTES.about;
      state.activeTab = tabId;

      root.style.setProperty("--active-accent", palette.accent);
      root.style.setProperty("--active-accent-secondary", palette.secondary);

      if (hudSection) {
        hudSection.textContent = palette.code;
      }

      const activePanel = document.getElementById(`panel-${tabId}`) || document.getElementById(tabId);
      if (activePanel) {
        activePanel.classList.remove("aero-entering");
        void activePanel.offsetWidth; // trigger reflow for replayable CSS animation
        activePanel.classList.add("aero-entering");
      }

      emitAeroState("tabchange", { tabId, palette });
    }

    document.addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-tab], [data-target]");
      if (!trigger) return;
      const tabId = trigger.dataset.tab || trigger.dataset.target;
      if (tabId) {
        setTimeout(() => syncTabVisuals(tabId), 10);
      }
    });

    window.addEventListener("hashchange", () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && TAB_PALETTES[hash]) {
        syncTabVisuals(hash);
      }
    });

    // Initial handshake log confirming CSS <-> JS link
    const springCurve = readCssToken("--aero-ease-spring", "cubic-bezier(0.22, 1, 0.36, 1)");
    emitAeroState("ready", { springCurve });
  }

  // Boot sequence
  function boot() {
    initAtmosphere();
    initKinematicsLoop();
    initGlassCardTilt();
    initButtonRipples();
    initScrollReveals();
    initTabSync();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
