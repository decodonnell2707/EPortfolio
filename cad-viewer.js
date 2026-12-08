/* ==========================================================================
   Interactive CAD viewer — SolarACAssemb2 (SolidWorks assembly)
   Geometry is SolidWorks' saved display tessellation, exported to glTF.
   ========================================================================== */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const GROUPS = {
    housing:  { label: 'Housing shell',            parts: ['AC Housing'],        color: '#6b7484', metal: 0.35, rough: 0.55 },
    grilles:  { label: 'Louvered intake grilles',  parts: ['Grate A', 'Grate B'], color: '#2d3441', metal: 0.45, rough: 0.45 },
    mesh:     { label: 'Mesh panels',              parts: ['Mesh A', 'Mesh B'],   color: '#9aa3b2', metal: 0.7,  rough: 0.35 },
    pv:       { label: '30° PV roof panel',        parts: ['SolarPanel'],         color: '#1d4ed8', metal: 0.55, rough: 0.22 },
    dials:    { label: 'Dual-dial controls',       parts: ['Dials'],              color: '#e5e7eb', metal: 0.2,  rough: 0.4 },
    readout:  { label: 'LCD readouts',             parts: ['Readout'],            color: '#38bdf8', metal: 0.1,  rough: 0.2, emissive: '#22d3ee', emissiveIntensity: 0.55 },
    brackets: { label: 'Under-window wall brackets', parts: ['MountingBracket'],  color: '#a8b0bd', metal: 0.8,  rough: 0.3 },
    screws:   { label: 'Screw heads',              parts: ['ScrewHead'],          color: '#d1d5db', metal: 0.9,  rough: 0.2 }
};
const partToGroup = {};
Object.entries(GROUPS).forEach(([k, g]) => g.parts.forEach(p => { partToGroup[p] = k; }));

const VIEWS = {
    iso:   new THREE.Vector3(-1.1, 0.75, 1.25),
    front: new THREE.Vector3(0, 0.08, 1),
    side:  new THREE.Vector3(1, 0.08, 0),
    top:   new THREE.Vector3(0.001, 1, 0.12),
    back:  new THREE.Vector3(0.9, 0.85, -1.1)
};

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export async function initCadViewer(root) {
    const stage = root.querySelector('.cad-stage');
    const loaderEl = root.querySelector('.cad-loader');
    const progressEl = root.querySelector('.cad-progress');
    const progressRing = root.querySelector('.cad-ring-prog');
    const tooltip = root.querySelector('.cad-tooltip');
    const legend = root.querySelector('.cad-legend');
    const hint = root.querySelector('.cad-hint');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;

    /* ---------- Renderer / scene ---------- */
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
        root.classList.add('cad-failed');
        loaderEl.querySelector('.cad-load-text').textContent = '3D preview needs WebGL, which this browser has turned off.';
        return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.className = 'cad-canvas';
    stage.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

    const camera = new THREE.PerspectiveCamera(32, 1, 0.01, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.4;
    controls.maxDistance = 9;
    controls.enableZoom = false;              // enabled once the user engages (avoids hijacking page scroll)
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 1.1;
    controls.enabled = !coarse;               // touch: tap to engage so swipes still scroll the page
    renderer.domElement.style.touchAction = 'pan-y';

    const key = new THREE.DirectionalLight('#ffffff', 2.2);
    key.position.set(-3, 5, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 20;
    key.shadow.camera.left = -2; key.shadow.camera.right = 2; key.shadow.camera.top = 2; key.shadow.camera.bottom = -2;
    key.shadow.radius = 6;
    scene.add(key);
    const rim = new THREE.DirectionalLight('#9ec5ff', 0.9);
    rim.position.set(4, 2, -4);
    scene.add(rim);
    scene.add(new THREE.HemisphereLight('#ffffff', '#334155', 0.5));

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.28 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    /* ---------- Load model (gzip-compressed GLB, streamed with progress) ---------- */
    const url = root.dataset.model;
    let buf;
    try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const total = +res.headers.get('content-length') || 0;
        const reader = res.body.getReader();
        const chunks = []; let got = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            chunks.push(value); got += value.length;
            const pct = total ? Math.min(got / total, 1) : Math.min(got / 834000, 0.97);
            progressEl.textContent = `${Math.round(pct * 100)}%`;
            progressRing.style.strokeDashoffset = `${113 * (1 - pct)}`;
        }
        let bytes = new Uint8Array(got); let o = 0;
        chunks.forEach(c => { bytes.set(c, o); o += c.length; });
        if (bytes[0] === 0x1f && bytes[1] === 0x8b) {   // gzip magic — server didn't decode it for us
            const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
            bytes = new Uint8Array(await new Response(ds).arrayBuffer());
        }
        buf = bytes.buffer;
    } catch (err) {
        root.classList.add('cad-failed');
        loaderEl.querySelector('.cad-load-text').textContent = 'Could not load the 3D model. Please refresh to try again.';
        return;
    }

    const gltf = await new Promise((resolve, reject) => new GLTFLoader().parse(buf, '', resolve, reject));
    const model = gltf.scene;

    // normalise: centre on origin, diagonal ≈ 2.4 units, rest on ground
    const box0 = new THREE.Box3().setFromObject(model);
    const size0 = box0.getSize(new THREE.Vector3());
    const scale = 2.4 / size0.length();
    model.scale.setScalar(scale);
    const box1 = new THREE.Box3().setFromObject(model);
    const c1 = box1.getCenter(new THREE.Vector3());
    model.position.sub(new THREE.Vector3(c1.x, box1.min.y, c1.z));
    const pivot = new THREE.Group();
    pivot.add(model);
    scene.add(pivot);
    const modelBox = new THREE.Box3().setFromObject(pivot);
    const modelCenter = modelBox.getCenter(new THREE.Vector3());
    ground.position.y = modelBox.min.y - 0.001;

    /* ---------- Parts ---------- */
    const parts = [];
    const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 10);
    model.updateMatrixWorld(true);
    model.traverse(obj => {
        if (!obj.isMesh) return;
        const partName = obj.userData.part || (obj.parent && obj.parent.userData.part) || obj.name.replace(/-\d+$/, '');
        const groupKey = partToGroup[partName];
        if (!groupKey) return;
        const g = GROUPS[groupKey];
        const mat = new THREE.MeshStandardMaterial({
            color: g.color, metalness: g.metal, roughness: g.rough, side: THREE.DoubleSide,
            emissive: g.emissive || '#000000', emissiveIntensity: g.emissiveIntensity || 0,
            clippingPlanes: [clipPlane], clipShadows: true, transparent: true, opacity: 1
        });
        obj.material = mat;
        obj.castShadow = true;
        obj.receiveShadow = true;
        obj.geometry.computeBoundingBox();
        const wc = obj.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(obj.matrixWorld);
        parts.push({
            mesh: obj, group: groupKey, instance: obj.name || partName, mat,
            baseEmissive: new THREE.Color(g.emissive || '#000000'), baseEI: g.emissiveIntensity || 0,
            basePos: obj.position.clone(),
            // direction from assembly centre, expressed in the mesh's parent space
            dir: obj.parent.worldToLocal(wc.clone()).sub(obj.parent.worldToLocal(modelCenter.clone()))
        });
    });

    /* ---------- State ---------- */
    let isolated = null;
    let hovered = null;
    let legendHover = null;
    let xray = false;
    let explode = 0, explodeTarget = 0;
    let dirty = true;
    const invalidate = () => { dirty = true; };
    const accent = new THREE.Color('#fbbf24');

    /* ---------- Legend ---------- */
    const counts = {};
    parts.forEach(p => { counts[p.group] = (counts[p.group] || 0) + 1; });
    Object.entries(GROUPS).forEach(([k, g]) => {
        if (!counts[k]) return;
        const row = document.createElement('div');
        row.className = 'cad-legend-row';
        row.dataset.group = k;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cad-legend-btn';
        btn.title = `Isolate: ${g.label}`;
        const sw = document.createElement('span');
        sw.className = 'cad-swatch';
        sw.style.background = g.color;
        const lab = document.createElement('span');
        lab.className = 'cad-legend-label';
        lab.textContent = g.label;
        const cnt = document.createElement('span');
        cnt.className = 'cad-legend-count';
        cnt.textContent = `×${counts[k]}`;
        btn.append(sw, lab, cnt);
        const eye = document.createElement('button');
        eye.type = 'button';
        eye.className = 'cad-eye';
        eye.setAttribute('aria-label', `Show or hide ${g.label}`);
        eye.setAttribute('aria-pressed', 'true');
        eye.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
        row.append(btn, eye);
        legend.appendChild(row);

        btn.addEventListener('click', () => setIsolate(isolated === k ? null : k));
        btn.addEventListener('pointerenter', () => { legendHover = k; applyHighlight(); });
        btn.addEventListener('pointerleave', () => { legendHover = null; applyHighlight(); });
        eye.addEventListener('click', () => {
            const visible = eye.getAttribute('aria-pressed') !== 'true';
            eye.setAttribute('aria-pressed', String(visible));
            row.classList.toggle('is-hidden', !visible);
            parts.filter(p => p.group === k).forEach(p => { p.mesh.visible = visible; });
            invalidate();
        });
    });


    function applyHighlight() {
        parts.forEach(p => {
            const hl = (hovered && hovered === p) || (legendHover && legendHover === p.group);
            p.mat.emissive.copy(hl ? accent : p.baseEmissive);
            p.mat.emissiveIntensity = hl ? 0.35 : p.baseEI;
            let op = 1;
            if (isolated && p.group !== isolated) op = 0.08;
            else if (xray && (p.group === 'housing' || p.group === 'grilles' || p.group === 'mesh')) op = 0.16;
            p.mat.opacity = op;
            p.mat.depthWrite = op > 0.5;
            p.mesh.castShadow = op > 0.5;
        });
        legend.querySelectorAll('.cad-legend-row').forEach(r => {
            r.classList.toggle('is-active', r.dataset.group === isolated);
            r.classList.toggle('is-hover', r.dataset.group === (legendHover || (hovered && hovered.group)));
        });
        invalidate();
    }

    function setIsolate(k) {
        isolated = k;
        applyHighlight();
        if (k) {
            const b = new THREE.Box3();
            parts.filter(p => p.group === k).forEach(p => b.expandByObject(p.mesh));
            flyTo(null, b.getCenter(new THREE.Vector3()));
        } else {
            flyTo(null, modelCenter.clone());
        }
    }

    /* ---------- Camera ---------- */
    let tween = null;
    function flyTo(dirVec, target, dist) {
        const fromPos = camera.position.clone();
        const fromT = controls.target.clone();
        const toT = target ? target.clone() : controls.target.clone();
        const d = dist || camera.position.distanceTo(controls.target);
        const dir = dirVec ? dirVec.clone().normalize() : camera.position.clone().sub(controls.target).normalize();
        const toPos = toT.clone().add(dir.multiplyScalar(d));
        tween = { t0: performance.now(), dur: reduced ? 1 : 850, fromPos, toPos, fromT, toT };
        invalidate();
    }
    const homeDist = 4.6;
    const distFactor = e => 1 + 0.7 * e;
    camera.position.copy(modelCenter.clone().add(VIEWS.iso.clone().normalize().multiplyScalar(homeDist + 2.2)));
    controls.target.copy(modelCenter);
    flyTo(VIEWS.iso, modelCenter, homeDist);   // intro dolly-in

    root.querySelectorAll('[data-cad-view]').forEach(b => b.addEventListener('click', () => {
        controls.autoRotate = false;
        syncToggles();
        root.querySelectorAll('[data-cad-view]').forEach(x => x.classList.toggle('is-active', x === b));
        flyTo(VIEWS[b.dataset.cadView], isolated ? controls.target : modelCenter, homeDist * distFactor(explodeTarget));
    }));

    /* ---------- Controls panel ---------- */
    const explodeInput = root.querySelector('[data-cad="explode"]');
    const sectionInput = root.querySelector('[data-cad="section"]');
    const explodeOut = root.querySelector('[data-cad-out="explode"]');
    const sectionOut = root.querySelector('[data-cad-out="section"]');
    explodeInput.addEventListener('input', () => {
        explodeTarget = explodeInput.value / 100;
        explodeOut.textContent = `${explodeInput.value}%`;
        explodeInput.style.setProperty('--fill', `${explodeInput.value}%`);
        invalidate();
    });
    sectionInput.addEventListener('input', () => {
        const v = sectionInput.value / 100;
        sectionOut.textContent = v >= 1 ? 'Off' : `${Math.round((1 - v) * 100)}%`;
        sectionInput.style.setProperty('--fill', `${sectionInput.value}%`);
        const box = modelBox;
        clipPlane.constant = v >= 1 ? 10 : box.min.x + (box.max.x - box.min.x) * v;
        invalidate();
    });

    const toggles = {
        xray: root.querySelector('[data-cad-toggle="xray"]'),
        spin: root.querySelector('[data-cad-toggle="spin"]')
    };
    function syncToggles() {
        toggles.xray.setAttribute('aria-pressed', String(xray));
        toggles.spin.setAttribute('aria-pressed', String(controls.autoRotate));
    }
    toggles.xray.addEventListener('click', () => { xray = !xray; syncToggles(); applyHighlight(); });
    toggles.spin.addEventListener('click', () => { controls.autoRotate = !controls.autoRotate; syncToggles(); invalidate(); });
    syncToggles();

    root.querySelector('[data-cad-action="reset"]').addEventListener('click', () => {
        explodeInput.value = 0; explodeInput.dispatchEvent(new Event('input'));
        sectionInput.value = 100; sectionInput.dispatchEvent(new Event('input'));
        xray = false; isolated = null;
        legend.querySelectorAll('.cad-legend-row').forEach(r => r.classList.remove('is-hidden'));
        legend.querySelectorAll('.cad-eye').forEach(e => e.setAttribute('aria-pressed', 'true'));
        parts.forEach(p => { p.mesh.visible = true; });
        syncToggles(); applyHighlight();
        root.querySelectorAll('[data-cad-view]').forEach(x => x.classList.toggle('is-active', x.dataset.cadView === 'iso'));
        flyTo(VIEWS.iso, modelCenter, homeDist);
    });

    root.querySelector('[data-cad-action="fullscreen"]').addEventListener('click', () => {
        if (document.fullscreenElement) document.exitFullscreen();
        else (stage.requestFullscreen || stage.webkitRequestFullscreen || (() => {})).call(stage);
    });
    document.addEventListener('fullscreenchange', () => { resize(); engage(!!document.fullscreenElement); });

    /* ---------- Engagement (scroll-safe zoom / touch) ---------- */
    let engaged = false;
    function engage(on) {
        engaged = on;
        controls.enableZoom = on;
        if (coarse) controls.enabled = on;
        renderer.domElement.style.touchAction = on ? 'none' : 'pan-y';
        stage.classList.toggle('is-engaged', on);
        hint.textContent = on
            ? (coarse ? 'Drag to orbit • pinch to zoom • two fingers to pan' : 'Drag to orbit • scroll to zoom • right-drag to pan')
            : (coarse ? 'Tap to interact' : 'Drag to orbit • click to enable zoom');
    }
    engage(false);
    renderer.domElement.addEventListener('pointerdown', () => { if (!engaged) engage(true); });
    document.addEventListener('pointerdown', e => { if (engaged && !stage.contains(e.target) && !document.fullscreenElement) engage(false); }, { passive: true });
    stage.addEventListener('pointerleave', () => { if (!coarse && !document.fullscreenElement) engage(false); hovered = null; tooltip.classList.remove('is-on'); applyHighlight(); });
    controls.addEventListener('start', () => {
        if (controls.autoRotate) { controls.autoRotate = false; syncToggles(); }
        tween = null;
        root.querySelectorAll('[data-cad-view]').forEach(x => x.classList.remove('is-active'));
    });
    controls.addEventListener('change', invalidate);

    /* ---------- Hover + click picking ---------- */
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let pickQueued = false, lastEvt = null, downAt = null;
    function pick(evt) {
        const r = renderer.domElement.getBoundingClientRect();
        ndc.set(((evt.clientX - r.left) / r.width) * 2 - 1, -((evt.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const vis = parts.filter(p => p.mesh.visible && p.mat.opacity > 0.5).map(p => p.mesh);
        const hits = ray.intersectObjects(vis, false).filter(h => clipPlane.distanceToPoint(h.point) >= 0 || clipPlane.constant >= 10);
        return hits.length ? parts.find(p => p.mesh === hits[0].object) : null;
    }
    renderer.domElement.addEventListener('pointermove', e => {
        lastEvt = e;
        if (pickQueued || e.buttons) return;
        pickQueued = true;
        requestAnimationFrame(() => {
            pickQueued = false;
            const p = pick(lastEvt);
            if (p !== hovered) { hovered = p; applyHighlight(); }
            if (p) {
                const r = stage.getBoundingClientRect();
                tooltip.querySelector('.tt-group').textContent = GROUPS[p.group].label;
                tooltip.querySelector('.tt-name').textContent = p.instance;
                tooltip.style.transform = `translate(${lastEvt.clientX - r.left + 14}px, ${lastEvt.clientY - r.top + 14}px)`;
                tooltip.classList.add('is-on');
                renderer.domElement.style.cursor = 'pointer';
            } else {
                tooltip.classList.remove('is-on');
                renderer.domElement.style.cursor = 'grab';
            }
        });
    });
    renderer.domElement.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', e => {
        if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
        const p = pick(e);
        setIsolate(p ? (isolated === p.group ? null : p.group) : null);
    });

    /* ---------- Resize + render loop (only while visible) ---------- */
    function resize() {
        const w = stage.clientWidth, h = stage.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        invalidate();
    }
    new ResizeObserver(resize).observe(stage);
    resize();

    const clock = new THREE.Clock();
    function frame() {
        const dt = Math.min(clock.getDelta(), 0.05);
        if (tween) {
            const t = Math.min((performance.now() - tween.t0) / tween.dur, 1);
            const k = ease(t);
            camera.position.lerpVectors(tween.fromPos, tween.toPos, k);
            controls.target.lerpVectors(tween.fromT, tween.toT, k);
            if (t >= 1) tween = null;
            dirty = true;
        }
        if (Math.abs(explodeTarget - explode) > 0.0005) {
            const prevF = distFactor(explode);
            explode += (explodeTarget - explode) * Math.min(1, dt * 9);
            parts.forEach(p => { p.mesh.position.copy(p.basePos).addScaledVector(p.dir, explode * 1.35); });
            if (!tween) {   // pull the camera back as parts fly apart so they stay in frame
                const off = camera.position.clone().sub(controls.target);
                camera.position.copy(controls.target).add(off.multiplyScalar(distFactor(explode) / prevF));
            }
            dirty = true;
        }
        const moved = controls.update();
        if (moved || controls.autoRotate) dirty = true;
        if (dirty) { renderer.render(scene, camera); dirty = false; }
    }
    let running = false;
    const setRunning = on => {
        if (on === running) return;
        running = on;
        renderer.setAnimationLoop(on ? frame : null);
        if (on) clock.getDelta();
    };
    new IntersectionObserver(([e]) => {
        setRunning(e.isIntersecting);
        if (!e.isIntersecting && engaged && !document.fullscreenElement) engage(false);
    }, { threshold: 0.01 }).observe(stage);

    // theme-aware ground shadow
    const syncTheme = () => { ground.material.opacity = document.documentElement.classList.contains('dark') ? 0.42 : 0.2; invalidate(); };
    new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    syncTheme();

    applyHighlight();
    root.classList.add('cad-ready');
    renderer.render(scene, camera);
    setRunning(true);
}
