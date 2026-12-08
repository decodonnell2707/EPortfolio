/* ==========================================================================
   Declan Joseph O'Donnell — Engineering ePortfolio
   Interactions & motion
   ========================================================================== */

const SECTION_CODES = {
    'about': '01 // ABOUT ME',
    'design-project': '02 // APSC 169 SOLAR AC',
    'reflection': '03 // REFLECTION',
    'experience': '04 // EXPERIENCE & BUILDS',
    'skills': '05 // SKILLS & CERTS'
};
const VALID_TABS = Object.keys(SECTION_CODES);

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

let currentTab = null;
let switchTimer = null;
let revealObserver = null;

document.addEventListener('DOMContentLoaded', () => {
    if (window.lucide) lucide.createIcons();
    document.getElementById('current-year').textContent = new Date().getFullYear();

    const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
    const kbd = document.getElementById('kbd-mod');
    if (kbd) kbd.textContent = mod;

    splitHeadings();
    initReveal();
    initCursor();
    initMagnetic();
    initTiltAndSpotlight();
    initParticles();
    initScrollEffects();
    initRiskMatrix();
    initPalette();
    initKeyboard();
    initDropzone();
    initCadLazy();

    const initialTab = window.location.hash.replace('#', '');
    switchTab(VALID_TABS.includes(initialTab) ? initialTab : 'about', false);

    window.addEventListener('resize', () => {
        moveTabIndicator();
        moveSegIndicator();
    });
    // fonts change tab widths once loaded
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { moveTabIndicator(); moveSegIndicator(); });
});

window.addEventListener('hashchange', () => {
    const tab = window.location.hash.replace('#', '');
    if (VALID_TABS.includes(tab) && tab !== currentTab) switchTab(tab);
});

/* ---------- Split headings into words for masked reveal ---------- */
function splitHeadings() {
    document.querySelectorAll('.split-words').forEach(heading => {
        if (heading.dataset.splitDone) return;
        heading.dataset.splitDone = 'true';
        let i = 0;

        const walk = (node) => {
            if (node.nodeType === Node.TEXT_NODE) {
                const text = node.textContent;
                if (!text.trim()) return document.createTextNode(text.length ? ' ' : '');
                const frag = document.createDocumentFragment();
                text.split(/(\s+)/).forEach(token => {
                    if (!token) return;
                    if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(' ')); return; }
                    const w = document.createElement('span');
                    w.className = 'w';
                    const inner = document.createElement('span');
                    inner.textContent = token;
                    inner.style.setProperty('--wd', `${Math.min(i * 0.055, 0.9).toFixed(3)}s`);
                    w.appendChild(inner);
                    frag.appendChild(w);
                    i++;
                });
                return frag;
            }
            if (node.nodeType === Node.ELEMENT_NODE) {
                const clone = node.cloneNode(false);
                node.childNodes.forEach(c => { const r = walk(c); if (r) clone.appendChild(r); });
                return clone;
            }
            return node.cloneNode(true);
        };

        const nodes = Array.from(heading.childNodes);
        heading.textContent = '';
        nodes.forEach(n => { const r = walk(n); if (r) heading.appendChild(r); });
        // trim leading/trailing whitespace text nodes
        while (heading.firstChild && heading.firstChild.nodeType === 3 && !heading.firstChild.textContent.trim()) heading.removeChild(heading.firstChild);
        while (heading.lastChild && heading.lastChild.nodeType === 3 && !heading.lastChild.textContent.trim()) heading.removeChild(heading.lastChild);
    });
}

/* ---------- Scroll reveal ---------- */
function initReveal() {
    // stagger children inside [data-stagger]
    document.querySelectorAll('[data-stagger]').forEach(group => {
        group.querySelectorAll(':scope > [data-reveal]').forEach((el, idx) => {
            if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${idx * 0.09}s`);
        });
    });

    revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            if (el.matches('.split-words')) el.classList.add('is-split-in');
            else el.classList.add('is-visible');
            onRevealed(el);
            revealObserver.unobserve(el);
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
}

function observeSection(section) {
    if (!revealObserver) return;
    section.querySelectorAll('[data-reveal], .split-words, .svgd, .wdm-track, .count-up').forEach(el => {
        revealObserver.observe(el);
    });
}

function resetSection(section) {
    section.querySelectorAll('[data-reveal]').forEach(el => el.classList.remove('is-visible'));
    section.querySelectorAll('.split-words').forEach(el => el.classList.remove('is-split-in'));
    section.querySelectorAll('.svgd').forEach(resetSvgDraw);
    section.querySelectorAll('.count-up').forEach(el => { delete el.dataset.counted; });
    section.querySelectorAll('.wdm-bar').forEach(bar => { bar.style.width = '0%'; });
}

function onRevealed(el) {
    if (el.matches('.count-up')) animateCountUp(el);
    if (el.matches('.svgd')) drawSvg(el);
    if (el.matches('.wdm-track')) {
        const bar = el.querySelector('.wdm-bar');
        if (bar) bar.style.width = `${bar.dataset.width}%`;
    }
}

/* ---------- Count-up ---------- */
function animateCountUp(el) {
    if (!el || el.dataset.counted === 'true') return;
    const target = parseFloat(el.dataset.target);
    if (isNaN(target)) return;
    el.dataset.counted = 'true';

    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    const useComma = el.dataset.comma === 'true';
    const fmt = n => { const r = Math.round(n); return useComma ? r.toLocaleString('en-US') : String(r); };

    if (prefersReduced) { el.textContent = prefix + fmt(target) + suffix; return; }

    const duration = 1400;
    const start = performance.now();
    const step = now => {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 4);
        el.textContent = prefix + fmt(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = prefix + fmt(target) + suffix;
    };
    requestAnimationFrame(step);
}

/* ---------- SVG draw-on ---------- */
function prepSvg(svg) {
    if (svg.dataset.prepped) return;
    svg.dataset.prepped = 'true';
    svg.querySelectorAll('.draw').forEach((shape, i) => {
        let len = 0;
        try { len = shape.getTotalLength(); } catch (e) { len = 0; }
        if (!len) { shape.classList.remove('draw'); return; }
        shape.style.strokeDasharray = `${len}`;
        shape.style.strokeDashoffset = `${len}`;
        shape.dataset.len = len;
        shape.style.setProperty('--dd', `${i * 0.18}s`);
    });
    svg.querySelectorAll('.fade-in').forEach((t, i) => {
        if (!t.style.getPropertyValue('--dd')) t.style.setProperty('--dd', `${0.5 + i * 0.07}s`);
    });
}
function drawSvg(svg) {
    prepSvg(svg);
    requestAnimationFrame(() => {
        svg.classList.add('is-drawn');
        svg.querySelectorAll('.draw').forEach(s => { s.style.strokeDashoffset = '0'; });
    });
}
function resetSvgDraw(svg) {
    if (!svg.dataset.prepped) return;
    svg.classList.remove('is-drawn');
    svg.querySelectorAll('.draw').forEach(s => {
        s.style.transition = 'none';
        s.style.strokeDashoffset = s.dataset.len;
        void s.getBoundingClientRect();
        s.style.transition = '';
    });
}

/* ---------- Tabs ---------- */
function switchTab(tabId, shouldScroll = true) {
    if (!VALID_TABS.includes(tabId)) tabId = 'about';
    const next = document.getElementById(`section-${tabId}`);
    const prev = currentTab ? document.getElementById(`section-${currentTab}`) : null;
    if (!next) return;

    const activate = () => {
        document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('is-active', 'is-leaving'));
        resetSection(next);
        next.classList.add('is-active');
        if (shouldScroll) window.scrollTo({ top: 0, behavior: 'instant' });
        // let layout settle, then observe
        requestAnimationFrame(() => requestAnimationFrame(() => observeSection(next)));
    };

    clearTimeout(switchTimer);
    const visible = document.querySelector('.tab-section.is-active');
    if (visible && visible !== next && !prefersReduced) {
        visible.classList.add('is-leaving');
        visible.classList.remove('is-active');
        switchTimer = setTimeout(activate, 300);
    } else if (visible !== next) {
        activate();
    } else if (!prev) {
        activate();
    }

    currentTab = tabId;
    document.body.dataset.section = tabId;

    const hudLabel = document.getElementById('hud-section-code');
    if (hudLabel) scrambleText(hudLabel, SECTION_CODES[tabId]);

    document.querySelectorAll('.nav-tab').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.classList.toggle('is-active', active);
        if (active) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
    document.querySelectorAll('.mobile-nav-tab').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.tabMobile === tabId);
    });
    moveTabIndicator();

    if (window.location.hash !== `#${tabId}`) history.replaceState(null, '', `#${tabId}`);
}

function moveTabIndicator() {
    const ind = document.getElementById('tab-indicator');
    const active = document.querySelector('.nav-tab.is-active');
    if (!ind || !active || !active.offsetParent) return;
    ind.style.width = `${active.offsetWidth}px`;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
    ind.style.opacity = '1';
}

/* Decode-style text swap for the HUD label */
function scrambleText(el, finalText) {
    if (prefersReduced) { el.textContent = finalText; return; }
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/&';
    const len = finalText.length;
    let frame = 0;
    const total = 18;
    cancelAnimationFrame(el._scr);
    const tick = () => {
        let out = '';
        for (let i = 0; i < len; i++) {
            const ch = finalText[i];
            if (ch === ' ' || i < (frame / total) * len) out += ch;
            else out += chars[Math.floor(Math.random() * chars.length)];
        }
        el.textContent = out;
        frame++;
        if (frame <= total) el._scr = requestAnimationFrame(tick);
        else el.textContent = finalText;
    };
    tick();
}

/* ---------- Mobile menu ---------- */
function toggleMobileMenu() {
    const menu = document.getElementById('mobile-menu');
    const btn = document.getElementById('mobile-menu-btn');
    const open = !menu.classList.contains('is-open');
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
}

/* ---------- Theme ---------- */
function toggleTheme(event) {
    const html = document.documentElement;
    const apply = () => {
        html.classList.toggle('dark');
        const isDark = html.classList.contains('dark');
        try { localStorage.setItem('declan-portfolio-theme', isDark ? 'dark' : 'light'); } catch (e) {}
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', isDark ? '#05070d' : '#f3f5fb');
    };

    if (!document.startViewTransition || prefersReduced) { apply(); return; }

    const x = event && event.clientX ? event.clientX : window.innerWidth - 60;
    const y = event && event.clientY ? event.clientY : 40;
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const vt = document.startViewTransition(apply);
    vt.ready.then(() => {
        document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
            { duration: 650, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
        );
    }).catch(() => {});
}

/* ---------- Custom cursor ---------- */
function initCursor() {
    if (!finePointer || prefersReduced) return;
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    const label = ring.querySelector('.cursor-label');
    let mx = -100, my = -100, rx = -100, ry = -100;

    window.addEventListener('pointermove', e => {
        mx = e.clientX; my = e.clientY;
        dot.style.transform = `translate(${mx}px, ${my}px)`;
        document.body.classList.add('cursor-ready');
    }, { passive: true });
    document.addEventListener('pointerleave', () => document.body.classList.remove('cursor-ready'));
    window.addEventListener('pointerdown', () => document.body.classList.add('cursor-down'));
    window.addEventListener('pointerup', () => document.body.classList.remove('cursor-down'));

    const loop = () => {
        rx += (mx - rx) * 0.18;
        ry += (my - ry) * 0.18;
        ring.style.transform = `translate(${rx}px, ${ry}px)`;
        requestAnimationFrame(loop);
    };
    loop();

    const hoverSel = 'a, button, label, input, [data-cursor], .chip, .tile, td.flag, .risk-note';
    document.addEventListener('pointerover', e => {
        document.body.classList.toggle('cursor-native', !!e.target.closest('[data-cursor-native]'));
        const labelEl = e.target.closest('[data-cursor-label]');
        if (labelEl) {
            label.textContent = labelEl.dataset.cursorLabel;
            document.body.classList.add('cursor-label');
            document.body.classList.remove('cursor-hover');
            return;
        }
        document.body.classList.remove('cursor-label');
        document.body.classList.toggle('cursor-hover', !!e.target.closest(hoverSel));
    });
}

/* ---------- Magnetic buttons ---------- */
function initMagnetic() {
    if (!finePointer || prefersReduced) return;
    document.querySelectorAll('[data-magnetic]').forEach(el => {
        const strength = 0.28;
        el.addEventListener('pointermove', e => {
            const r = el.getBoundingClientRect();
            const x = e.clientX - (r.left + r.width / 2);
            const y = e.clientY - (r.top + r.height / 2);
            el.style.transform = `translate(${x * strength}px, ${y * strength}px)`;
            const inner = el.querySelector('.btn-inner');
            if (inner) inner.style.transform = `translate(${x * 0.12}px, ${y * 0.12}px)`;
        });
        el.addEventListener('pointerleave', () => {
            el.style.transform = '';
            const inner = el.querySelector('.btn-inner');
            if (inner) inner.style.transform = '';
        });
    });
}

/* ---------- Card tilt + cursor spotlight ---------- */
function initTiltAndSpotlight() {
    const cards = document.querySelectorAll('.card, .profile-card');
    cards.forEach(el => {
        const tiltMax = el.hasAttribute('data-tilt') ? (parseFloat(el.dataset.tilt) || 6) : 0;
        el.addEventListener('pointermove', e => {
            const r = el.getBoundingClientRect();
            const px = e.clientX - r.left;
            const py = e.clientY - r.top;
            el.style.setProperty('--mx', `${px}px`);
            el.style.setProperty('--my', `${py}px`);
            if (tiltMax && finePointer && !prefersReduced) {
                const nx = px / r.width - 0.5;
                const ny = py / r.height - 0.5;
                el.classList.add('is-tilting');
                if (el.classList.contains('profile-card')) {
                    el.style.transform = `perspective(1100px) rotateX(${(-ny * tiltMax).toFixed(2)}deg) rotateY(${(nx * tiltMax).toFixed(2)}deg)`;
                } else {
                    el.style.setProperty('--rx', `${(-ny * tiltMax).toFixed(2)}deg`);
                    el.style.setProperty('--ry', `${(nx * tiltMax).toFixed(2)}deg`);
                }
            }
        });
        el.addEventListener('pointerleave', () => {
            el.classList.remove('is-tilting');
            el.style.setProperty('--rx', '0deg');
            el.style.setProperty('--ry', '0deg');
            if (el.classList.contains('profile-card')) {
                el.style.transition = 'transform 0.8s cubic-bezier(0.22, 1, 0.36, 1)';
                el.style.transform = '';
                setTimeout(() => { el.style.transition = ''; }, 800);
            }
        });
    });
}

/* ---------- Particle constellation ---------- */
function initParticles() {
    const canvas = document.getElementById('particles');
    if (!canvas || prefersReduced) return;
    const ctx = canvas.getContext('2d');
    let w, h, dpr, points = [];
    const mouse = { x: -9999, y: -9999 };

    const accent = () => getComputedStyle(document.body).getPropertyValue('--a1').trim() || '#38bdf8';
    const hexToRgb = hex => {
        const m = hex.replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [56, 189, 248];
    };
    let rgb = hexToRgb(accent());
    let target = rgb.slice();

    const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        w = canvas.clientWidth; h = canvas.clientHeight;
        canvas.width = w * dpr; canvas.height = h * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const count = Math.round(Math.min(70, (w * h) / 22000));
        points = Array.from({ length: count }, () => ({
            x: Math.random() * w, y: Math.random() * h,
            vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
            r: Math.random() * 1.4 + 0.5
        }));
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    new MutationObserver(() => { target = hexToRgb(accent()); }).observe(document.body, { attributes: true, attributeFilter: ['data-section'] });

    let running = true;
    document.addEventListener('visibilitychange', () => {
        running = !document.hidden;
        if (running) requestAnimationFrame(frame);
    });

    function frame() {
        if (!running) return;
        rgb = rgb.map((c, i) => c + (target[i] - c) * 0.04);
        const [r, g, b] = rgb.map(Math.round);
        const isDark = document.documentElement.classList.contains('dark');
        const baseA = isDark ? 0.5 : 0.35;
        ctx.clearRect(0, 0, w, h);

        for (const p of points) {
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0 || p.x > w) p.vx *= -1;
            if (p.y < 0 || p.y > h) p.vy *= -1;
            const dx = p.x - mouse.x, dy = p.y - mouse.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 140 * 140) {
                const f = (1 - Math.sqrt(d2) / 140) * 0.6;
                p.x += (dx / Math.sqrt(d2 || 1)) * f;
                p.y += (dy / Math.sqrt(d2 || 1)) * f;
            }
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r},${g},${b},${baseA})`;
            ctx.fill();
        }
        const maxD = 130;
        for (let i = 0; i < points.length; i++) {
            const a = points[i];
            for (let j = i + 1; j < points.length; j++) {
                const c = points[j];
                const dx = a.x - c.x, dy = a.y - c.y;
                const d = Math.sqrt(dx * dx + dy * dy);
                if (d < maxD) {
                    ctx.strokeStyle = `rgba(${r},${g},${b},${(1 - d / maxD) * (isDark ? 0.16 : 0.12)})`;
                    ctx.lineWidth = 1;
                    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke();
                }
            }
            const mdx = a.x - mouse.x, mdy = a.y - mouse.y;
            const md = Math.sqrt(mdx * mdx + mdy * mdy);
            if (md < 180) {
                ctx.strokeStyle = `rgba(${r},${g},${b},${(1 - md / 180) * 0.4})`;
                ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
            }
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}

/* ---------- Scroll-driven effects ---------- */
function initScrollEffects() {
    const bar = document.getElementById('scroll-progress-bar');
    const ring = document.getElementById('to-top-prog');
    const nav = document.getElementById('nav');
    const gears = Array.from(document.querySelectorAll('[data-gear]')).map(el => ({
        el, drift: parseFloat(el.dataset.gear), spin: parseFloat(el.dataset.spin)
    }));
    const circumference = 2 * Math.PI * 17;
    if (ring) ring.style.strokeDasharray = `${circumference}`;

    let lastY = window.scrollY;
    let ambient = 0;
    let last = performance.now();

    const onScroll = () => {
        const y = window.scrollY;
        const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
        const ratio = Math.min(Math.max(y / max, 0), 1);
        if (bar) bar.style.transform = `scaleX(${ratio})`;
        if (ring) ring.style.strokeDashoffset = `${circumference * (1 - ratio)}`;

        if (nav) {
            nav.classList.toggle('is-scrolled', y > 20);
            const menuOpen = document.getElementById('mobile-menu').classList.contains('is-open');
            nav.classList.toggle('is-hidden', !menuOpen && y > 400 && y > lastY + 4);
            if (y < lastY - 4) nav.classList.remove('is-hidden');
        }
        lastY = y;
        updateTimeline();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const tick = now => {
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        if (!prefersReduced) ambient += dt;
        const y = window.scrollY;
        gears.forEach(g => {
            const rot = y * g.drift * (g.spin > 0 ? 1 : -1) + ambient * g.spin;
            g.el.style.transform = `translate3d(0, ${(-y * g.drift * 0.6).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        });
        requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
}

function updateTimeline() {
    const tl = document.getElementById('timeline');
    const fill = document.getElementById('timeline-fill');
    if (!tl || !fill || !tl.offsetParent) return;
    const r = tl.getBoundingClientRect();
    const vh = window.innerHeight;
    const progress = Math.min(Math.max((vh * 0.7 - r.top) / r.height, 0), 1);
    fill.style.transform = `scaleY(${progress})`;
    tl.querySelectorAll('.t-node').forEach(node => {
        const nr = node.getBoundingClientRect();
        node.classList.toggle('is-lit', nr.top < vh * 0.7);
    });
}

/* ---------- WDM chart ---------- */
const WDM_SCENARIOS = {
    baseline: {
        s4: 83.7, s2: 60.3, s5: 49.3,
        caption: 'Weights: Cooling 30% • Env. Impact 20% • Install Cost 20% • Maint/Run 20% • Space 10%'
    },
    space: {
        s4: 86.1, s2: 73.3, s5: 53.7,
        caption: 'Sensitivity #1 (Low Space Impediment): Space 30% • Cooling 20% • Env 20% • Maint 20% • Cost 10%'
    },
    cost: {
        s4: 80.4, s2: 46.0, s5: 62.0,
        caption: 'Sensitivity #2 (Upfront Affordability): Install Cost 50% • Cooling 20% • Space 10% • Maint 10% • Env 10%'
    }
};

function tickScoreText(el, targetScore) {
    const duration = 700;
    const start = performance.now();
    const from = parseFloat(el.textContent) || 0;
    const step = now => {
        const p = Math.min((now - start) / duration, 1);
        const val = from + (targetScore - from) * (1 - Math.pow(1 - p, 3));
        el.textContent = `${val.toFixed(1)} / 100`;
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = `${targetScore.toFixed(1)} / 100`;
    };
    requestAnimationFrame(step);
}

function updateWdmChart(scenarioKey) {
    const data = WDM_SCENARIOS[scenarioKey];
    if (!data) return;
    ['s4', 's2', 's5'].forEach(k => {
        const bar = document.getElementById(`wdm-bar-${k}`);
        bar.dataset.width = data[k];
        bar.style.width = `${data[k]}%`;
        tickScoreText(document.getElementById(`wdm-score-${k}`), data[k]);
    });
    const badge = document.getElementById('wdm-winner-badge');
    badge.textContent = `Winner: Solution 4 (${data.s4.toFixed(1)} / 100)`;
    badge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 450, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });

    const cap = document.getElementById('wdm-caption');
    cap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 }).onfinish = () => {
        cap.textContent = data.caption;
        cap.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
    };

    document.querySelectorAll('.wdm-btn').forEach(btn => btn.classList.toggle('is-active', btn.id === `wdm-btn-${scenarioKey}`));
    moveSegIndicator();
}

function moveSegIndicator() {
    const seg = document.getElementById('wdm-seg');
    if (!seg || !seg.offsetParent) return;
    const ind = seg.querySelector('.seg-indicator');
    const active = seg.querySelector('.wdm-btn.is-active');
    if (!ind || !active) return;
    ind.style.width = `${active.offsetWidth}px`;
    ind.style.transform = `translateX(${active.offsetLeft}px)`;
}

/* ---------- Risk matrix linking ---------- */
function initRiskMatrix() {
    const table = document.getElementById('risk-table');
    const notes = document.getElementById('risk-notes');
    if (!table || !notes) return;
    const cells = table.querySelectorAll('td');
    const flagged = table.querySelectorAll('td.flag');
    const cards = notes.querySelectorAll('.risk-note');

    const clear = () => {
        table.classList.remove('is-focusing');
        notes.classList.remove('is-focusing');
        flagged.forEach(c => c.classList.remove('is-hl'));
        cards.forEach(c => c.classList.remove('is-hl'));
        table.querySelectorAll('th').forEach(th => th.classList.remove('is-axis-hl'));
    };
    const focusRisks = ids => {
        clear();
        table.classList.add('is-focusing');
        notes.classList.add('is-focusing');
        flagged.forEach(c => { if (c.dataset.risk.split(' ').some(id => ids.includes(id))) c.classList.add('is-hl'); });
        cards.forEach(c => { if (c.dataset.risk.split(' ').some(id => ids.includes(id))) c.classList.add('is-hl'); });
    };

    cards.forEach(card => {
        card.addEventListener('pointerenter', () => focusRisks(card.dataset.risk.split(' ')));
        card.addEventListener('pointerleave', clear);
    });
    flagged.forEach(cell => {
        cell.addEventListener('pointerenter', () => focusRisks(cell.dataset.risk.split(' ')));
        cell.addEventListener('pointerleave', clear);
        cell.addEventListener('click', () => {
            const ids = cell.dataset.risk.split(' ');
            const card = Array.from(cards).find(c => c.dataset.risk.split(' ').some(id => ids.includes(id)));
            if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    });
    // row / column axis highlight
    cells.forEach(cell => {
        cell.addEventListener('pointerenter', () => {
            const row = cell.parentElement;
            const colIdx = Array.from(row.children).indexOf(cell);
            const rowHead = row.querySelector('th');
            const colHead = table.querySelectorAll('thead th')[colIdx];
            if (rowHead) rowHead.classList.add('is-axis-hl');
            if (colHead) colHead.classList.add('is-axis-hl');
        });
        cell.addEventListener('pointerleave', () => {
            table.querySelectorAll('th').forEach(th => th.classList.remove('is-axis-hl'));
        });
    });
}

/* ---------- Command palette ---------- */
const PALETTE_ITEMS = [
    { group: 'Sections', label: 'About Me', icon: 'user', key: '1', run: () => switchTab('about') },
    { group: 'Sections', label: 'APSC 169 Design Project (Solar AC)', icon: 'sun', key: '2', run: () => switchTab('design-project') },
    { group: 'Sections', label: 'Personal Reflection', icon: 'video', key: '3', run: () => switchTab('reflection') },
    { group: 'Sections', label: 'Experience & Projects', icon: 'briefcase', key: '4', run: () => switchTab('experience') },
    { group: 'Sections', label: 'Skills, Education & Certifications', icon: 'graduation-cap', key: '5', run: () => switchTab('skills') },
    { group: 'Actions', label: 'Play Summary Video', icon: 'play', run: () => { switchTab('design-project'); setTimeout(() => { playSummaryVideo(); document.getElementById('summary-video-box').scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 450); } },
    { group: 'Actions', label: 'Copy Email', icon: 'copy', run: () => copyToClipboard('decodonnell2007@outlook.com', 'Copied decodonnell2007@outlook.com') },
    { group: 'Actions', label: 'Toggle Light / Dark Mode', icon: 'sun-moon', run: () => toggleTheme() },
    { group: 'Actions', label: 'Open on YouTube', icon: 'external-link', run: () => window.open('https://youtu.be/QNwazUX_4TI', '_blank', 'noopener') },
    { group: 'Actions', label: 'Back to Top', icon: 'arrow-up', run: () => window.scrollTo({ top: 0, behavior: 'smooth' }) }
];
let paletteSel = 0;
let paletteFiltered = PALETTE_ITEMS;

function initPalette() {
    const pal = document.getElementById('palette');
    const input = document.getElementById('palette-input');
    pal.addEventListener('click', e => { if (e.target === pal) closePalette(); });
    input.addEventListener('input', () => { paletteSel = 0; renderPalette(); });
    input.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { e.preventDefault(); paletteSel = (paletteSel + 1) % Math.max(paletteFiltered.length, 1); renderPalette(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); paletteSel = (paletteSel - 1 + paletteFiltered.length) % Math.max(paletteFiltered.length, 1); renderPalette(); }
        else if (e.key === 'Enter') { e.preventDefault(); runPaletteItem(paletteFiltered[paletteSel]); }
        else if (e.key === 'Escape') { closePalette(); }
    });
}

function renderPalette() {
    const list = document.getElementById('palette-list');
    const q = document.getElementById('palette-input').value.trim().toLowerCase();
    paletteFiltered = PALETTE_ITEMS.filter(i => i.label.toLowerCase().includes(q));
    list.innerHTML = '';
    let group = null;
    paletteFiltered.forEach((item, idx) => {
        if (item.group !== group) {
            group = item.group;
            const g = document.createElement('li');
            g.className = 'palette-group';
            g.textContent = group;
            list.appendChild(g);
        }
        const li = document.createElement('li');
        li.className = 'palette-item' + (idx === paletteSel ? ' is-sel' : '');
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(idx === paletteSel));
        const icon = document.createElement('i');
        icon.setAttribute('data-lucide', item.icon);
        const label = document.createElement('span');
        label.textContent = item.label;
        li.append(icon, label);
        if (item.key) {
            const k = document.createElement('kbd');
            k.className = 'pi-key';
            k.textContent = item.key;
            li.appendChild(k);
        }
        li.addEventListener('pointermove', () => { if (paletteSel !== idx) { paletteSel = idx; renderPalette(); } });
        li.addEventListener('click', () => runPaletteItem(item));
        list.appendChild(li);
    });
    if (!paletteFiltered.length) {
        const empty = document.createElement('li');
        empty.className = 'palette-group';
        empty.textContent = 'No matches';
        list.appendChild(empty);
    }
    if (window.lucide) lucide.createIcons();
    const sel = list.querySelector('.is-sel');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
}

function openPalette() {
    const pal = document.getElementById('palette');
    const input = document.getElementById('palette-input');
    input.value = '';
    paletteSel = 0;
    renderPalette();
    pal.classList.add('is-open');
    pal.setAttribute('aria-hidden', 'false');
    setTimeout(() => input.focus(), 30);
}
function closePalette() {
    const pal = document.getElementById('palette');
    pal.classList.remove('is-open');
    pal.setAttribute('aria-hidden', 'true');
}
function runPaletteItem(item) {
    if (!item) return;
    closePalette();
    setTimeout(item.run, 120);
}

/* ---------- Keyboard shortcuts ---------- */
function initKeyboard() {
    document.addEventListener('keydown', e => {
        const typing = e.target.closest('input, textarea, [contenteditable="true"]');
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            document.getElementById('palette').classList.contains('is-open') ? closePalette() : openPalette();
            return;
        }
        if (e.key === 'Escape') {
            closePalette();
            const menu = document.getElementById('mobile-menu');
            if (menu.classList.contains('is-open')) toggleMobileMenu();
            return;
        }
        if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= 5) switchTab(VALID_TABS[n - 1]);
    });
}

/* ---------- Video: project summary ---------- */
function playSummaryVideo() {
    const slot = document.getElementById('summary-youtube-slot');
    const overlay = document.getElementById('summary-thumbnail-overlay');
    if (!slot || slot.querySelector('iframe')) return;

    const iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/QNwazUX_4TI?autoplay=1&rel=0';
    iframe.title = 'APSC 169 Team L2E-4 — Solar-Powered Window-Mounted AC Summary Video';
    iframe.setAttribute('frameborder', '0');
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    slot.appendChild(iframe);

    if (overlay) {
        overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out' }).onfinish = () => {
            overlay.style.display = 'none';
        };
        document.body.classList.remove('cursor-label');
    }
}

/* ---------- Headshot ---------- */
function previewHeadshot(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
        const img = document.getElementById('headshot-preview');
        const fallback = document.getElementById('headshot-fallback');
        img.src = e.target.result;
        img.classList.remove('hidden');
        fallback.classList.add('hidden');
        img.animate([{ opacity: 0, transform: 'scale(1.08)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        showToast('Headshot photo updated!');
    };
    reader.readAsDataURL(file);
}

/* ---------- Reflection video ---------- */
function setReflectionMedia(el) {
    const container = document.getElementById('reflection-video-container');
    container.className = 'dropzone is-embedded';
    container.innerHTML = '';
    container.appendChild(el);
    container.animate([{ opacity: 0, transform: 'scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
}

function embedReflectionVideo() {
    const rawUrl = document.getElementById('reflection-video-url').value.trim();
    if (!rawUrl) { showToast('Please paste a YouTube or Vimeo link first.'); return; }

    let embedSrc = '';
    const ytMatch = rawUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
    const vimeoMatch = rawUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/);

    if (ytMatch && ytMatch[1]) embedSrc = `https://www.youtube.com/embed/${ytMatch[1]}`;
    else if (vimeoMatch && vimeoMatch[1]) embedSrc = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    else { showToast('Could not parse video ID. Try a standard YouTube or Vimeo URL.'); return; }

    const iframe = document.createElement('iframe');
    iframe.src = embedSrc;
    iframe.title = "Declan O'Donnell — APSC 169 Personal Reflection Video";
    iframe.setAttribute('frameborder', '0');
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allowFullscreen = true;
    setReflectionMedia(iframe);
    showToast('Reflection video embedded!');
}

function loadLocalVideo(file) {
    if (!file || !file.type.startsWith('video/')) return;
    const video = document.createElement('video');
    video.controls = true;
    video.src = URL.createObjectURL(file);
    video.style.objectFit = 'contain';
    setReflectionMedia(video);
    showToast(`Loaded "${file.name}" for preview.`);
}

function previewLocalReflectionVideo(event) {
    loadLocalVideo(event.target.files[0]);
}

function initDropzone() {
    const dz = document.getElementById('reflection-video-container');
    if (!dz) return;
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => {
        if (dz.classList.contains('is-embedded')) return;
        e.preventDefault();
        dz.classList.add('is-drag');
    }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, () => dz.classList.remove('is-drag')));
    dz.addEventListener('drop', e => {
        if (dz.classList.contains('is-embedded')) return;
        e.preventDefault();
        loadLocalVideo(e.dataTransfer.files[0]);
    });
}

/* ---------- Clipboard + toasts ---------- */
function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(successMsg || 'Copied to clipboard'))
            .catch(() => fallbackCopy(text, successMsg));
    } else {
        fallbackCopy(text, successMsg);
    }
}

function fallbackCopy(text, successMsg) {
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.opacity = '0';
    document.body.appendChild(temp);
    temp.select();
    try {
        document.execCommand('copy');
        showToast(successMsg || 'Copied to clipboard');
    } catch (err) {
        showToast('Unable to copy automatically');
    }
    document.body.removeChild(temp);
}

function showToast(message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast';
    const dot = document.createElement('span');
    dot.className = 't-dot';
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(dot, text);
    container.appendChild(toast);
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add('is-in')));
    setTimeout(() => {
        toast.classList.remove('is-in');
        setTimeout(() => toast.remove(), 400);
    }, 3200);
}

/* ---------- CAD viewer (lazy: three.js + model load only when the viewer approaches) ---------- */
function initCadLazy() {
    const root = document.getElementById('cad-viewer');
    if (!root) return;
    let started = false;
    const io = new IntersectionObserver(entries => {
        if (started || !entries.some(e => e.isIntersecting)) return;
        started = true;
        io.disconnect();
        import('./cad-viewer.js')
            .then(m => m.initCadViewer(root))
            .catch(() => {
                root.classList.add('cad-failed');
                const t = root.querySelector('.cad-load-text');
                if (t) t.textContent = 'The 3D viewer could not start in this browser.';
            });
    }, { rootMargin: '600px 0px' });
    io.observe(root);
}
