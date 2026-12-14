(() => {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), scene = $('scene'), canvas = $('links'), ctx = canvas.getContext('2d'), core = $('core');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2, PERSP = 1300;
  const src = mediaSource;
  const GS = { hub: .82, img: .5, num: .6, cv: .7, note: 1, place: 1.05 };
  const caseIds = Object.keys(CASES);
  const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dotsOf = id => (CASE_AREAS[id] || []).map(a => `<u style="background:${AREAS[a].c}" title="${AREAS[a].name}"></u>`).join('');

  function addTextBacking(container) {
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      if (walker.currentNode.textContent.trim()) nodes.push(walker.currentNode);
    }
    nodes.forEach(node => {
      const backing = document.createElement('span');
      backing.className = 'text-backing';
      backing.textContent = node.textContent;
      node.replaceWith(backing);
    });
  }

  // ---------- карточки ----------
  const N = NODES.length, STEP = [7, 11, 13, 17, 19].find(s => { let a = s, b = N; while (b) [a, b] = [b, a % b]; return a === 1; });
  const RINGN = Math.ceil(N / 3);
  const byId = {};
  const cards = NODES.map((n, i) => {
    const el = document.createElement('div');
    const cs = n.c ? CASES[n.c] : null;
    el.className = 'card ' + n.t + (n.t === 'img' ? ' pic' : ' txt') + (n.todo ? ' todo' : '');
    el.tabIndex = 0;
    el.dataset.case = n.c || '';
    el.dataset.node = n.id;
    if (n.t === 'img') {
      const media = MEDIA[n.id];
      const width = Math.round(n.w * .58);
      // Bound tall collages and journal pages by their longer side in the shared field.
      const bounded = n.c === 'mag' || n.id === 'serendipity-home';
      const fit = bounded && media ? Math.min(1, 100 / Math.max(width, width * media.height / media.width)) : 1;
      el.innerHTML = mediaMarkup(n.id, cs.title, Math.round(width * fit));
    }
    else if (n.t === 'hub') el.innerHTML = `<span class="in"><b>${caseTitleMarkup(n.c)}</b></span>`;
    else if (n.t === 'num') el.innerHTML = `<span class="in"><b>${n.big}</b><span>${n.s}</span></span>`;
    else if (n.t === 'cv') el.innerHTML = `<span class="in"><i>Ксения Убоженко</i><b>Резюме</b></span>`;
    else el.innerHTML = `<span class="in">${n.label}</span>`;
    if (n.t !== 'img') addTextBacking(el);
    el.setAttribute('aria-label', cs ? cs.title : n.label);
    scene.appendChild(el);
    const k = (i * STEP) % N;
    const py = 1 - (k + .5) * 2 / N, r = Math.sqrt(1 - py * py), a = k * Math.PI * (3 - Math.sqrt(5));
    const p = [Math.cos(a) * r, py, Math.sin(a) * r];
    const far = 3 + rnd(i) * 3;
    const c = {
      n, el, k, p, ph: rnd(i + 99) * TAU, f: .1 + rnd(i + 7) * .16, areas: n.relatedCases ? [...new Set(n.relatedCases.flatMap(id => CASE_AREAS[id] || []))] : n.c ? (CASE_AREAS[n.c] || []) : (n.a || null), pic: n.t === 'img', inst: n.relatedCases ? [...new Set(n.relatedCases.flatMap(caseInstitutions))] : n.c ? caseInstitutions(n.c) : [].concat(n.i || []), vx: 0, vy: 0, hx: 0, hy: 0,
      x: p[0] * far, y: p[1] * far + (rnd(i + 2) - .5) * 2, z: p[2] * far, yaw: rnd(i + 4) * TAU, pitch: (rnd(i + 6) - .5) * 2, s: .2,
      gx: 0, gy: 0, sx: 0, sy: 0, rg: null, ru: 0, grab: false, hover: false, set: 0, nb: new Set(), zi: -1, op: -1, dim: 1, born: 300 + k * 26
    };
    byId[n.id] = c;
    return c;
  });

  const edges = EDGES.map(([a, b]) => [byId[a], byId[b]]);
  edges.forEach(([a, b]) => { a.nb.add(b); b.nb.add(a); });

  // ---------- раскладка графа ----------
  function layoutGraph() {
    const P = cards.map((c, i) => ({ x: Math.cos(i * 2.4) * (60 + i * 6), y: Math.sin(i * 2.4) * (60 + i * 6), vx: 0, vy: 0 }));
    const idx = new Map(cards.map((c, i) => [c, i]));
    for (let it = 0; it < 520; it++) {
      const cool = 1 - it / 520;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = dx * dx + dy * dy + .01, d = Math.sqrt(d2);
        const f = 11000 / d2; dx /= d; dy /= d;
        P[i].vx += dx * f; P[i].vy += dy * f; P[j].vx -= dx * f; P[j].vy -= dy * f;
      }
      edges.forEach(([a, b]) => {
        const p = P[idx.get(a)], q = P[idx.get(b)];
        const leaf = a.n.t === 'img' || a.n.t === 'num' || b.n.t === 'img' || b.n.t === 'num';
        let dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy) + .01;
        const f = (d - (leaf ? 80 : 190)) * .04; dx /= d; dy /= d;
        p.vx += dx * f; p.vy += dy * f; q.vx -= dx * f; q.vy -= dy * f;
      });
      P.forEach(p => {
        p.vx -= p.x * .003; p.vy -= p.y * .008;
        p.x += clamp(p.vx, -30, 30) * cool; p.y += clamp(p.vy, -30, 30) * cool;
        p.vx *= .6; p.vy *= .6;
      });
    }
    const xs = P.map(p => p.x), ys = P.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    cards.forEach((c, i) => {
      c.gx = ((P[i].x - minX) / (maxX - minX) - .5) * W * .86;
      c.gy = ((P[i].y - minY) / (maxY - minY) - .5) * H * .66;
    });
  }

  // ---------- граф: карточки не касаются друг друга, между ними остаётся место для связей ----------
  function separate(iters) {
    const k0 = clamp(KS * 1.2, .6, 1), GAP = 30;
    const hw = cards.map(c => (c.el.offsetWidth || 80) * GS[c.n.t] * k0 / 2), hh = cards.map(c => (c.el.offsetHeight || 40) * GS[c.n.t] * k0 / 2);
    for (let it = 0; it < iters; it++) for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
      const a = cards[i], b = cards[j], dx = b.gx - a.gx, dy = b.gy - a.gy;
      const ox = hw[i] + hw[j] + GAP - Math.abs(dx), oy = hh[i] + hh[j] + GAP - Math.abs(dy);
      if (ox <= 0 || oy <= 0) continue;
      const wa = a.grab ? 0 : b.grab ? 1 : .5, wb = 1 - wa;
      if (ox < oy) { const sg = dx < 0 ? -1 : 1; a.gx -= sg * ox * wa; b.gx += sg * ox * wb; }
      else { const sg = dy < 0 ? -1 : 1; a.gy -= sg * oy * wa; b.gy += sg * oy * wb; }
    }
  }
  function fitGraph() {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    cards.forEach(c => { const w = (c.el.offsetWidth || 80) * GS[c.n.t] / 2, h = (c.el.offsetHeight || 40) * GS[c.n.t] / 2; x0 = Math.min(x0, c.gx - w); x1 = Math.max(x1, c.gx + w); y0 = Math.min(y0, c.gy - h); y1 = Math.max(y1, c.gy + h); });
    gz = Math.min(1, (W - 60) / (x1 - x0), (H - 200) / (y1 - y0)); gpx = -(x0 + x1) / 2 * gz; gpy = -(y0 + y1) / 2 * gz - 16;
  }
  function settleGraph() {
    separate(260);
    const scale = clamp(KS * 1.2, .6, 1);
    cards.forEach(c => {c.hw = (c.el.offsetWidth || 80) * GS[c.n.t] * scale / 2; c.hh = (c.el.offsetHeight || 40) * GS[c.n.t] * scale / 2;});
    edges.forEach(([a, b]) => a.rest.set(b, Math.hypot(a.hw, a.hh) + Math.hypot(b.hw, b.hh) + 100));
    for (let i = 0; i < 260; i++) GraphPhysics.step(cards, edges);
    GraphPhysics.sleep(cards);
    if (shape === 2) fitGraph();
  }

  // ---------- спираль: от мелких в центре к крупным снаружи, без наложений ----------
  let spiralPattern = null;
  function layoutRing() {
    const ordered = PortfolioGeometry.orderGalaxy(NODES, GALAXY_ORDER).map(n => byId[n.id]);
    const sizes = ordered.map(c => Math.max(c.el.offsetWidth || 100, c.el.offsetHeight || 100));
    spiralPattern = PortfolioGeometry.layoutSpiral(sizes, W, H, Math.min(W, H) * .11 + 18);
    cards.forEach(c => c.rg = null);
    spiralPattern?.points.forEach((point, i) => {ordered[i].rg = point;});
  }

  // ---------- Faceted GLB avatar; original textured scans remain supported. ----------
  const gl = core.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  let mesh = null, avatarStars = null;
  async function loadScan() {
    if (mesh || !gl || typeof MODEL_B64 === 'undefined') return;
    try {
      const raw = Uint8Array.from(atob(MODEL_B64), ch => ch.charCodeAt(0)), dv = new DataView(raw.buffer);
      const jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(raw.subarray(20, 20 + jl))), bin = 20 + jl + 8;
      const acc = (i, n) => {
        const a = j.accessors[i], bv = j.bufferViews[a.bufferView], off = bin + (bv.byteOffset || 0) + (a.byteOffset || 0);
        const fl = a.componentType === 5126, sz = fl ? 4 : a.componentType === 5125 ? 4 : a.componentType === 5123 ? 2 : 1;
        const st = bv.byteStride || sz * n, out = new (fl ? Float32Array : Uint16Array)(a.count * n);
        for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) {
          const o = off + k * st + c * sz;
          out[k * n + c] = fl ? dv.getFloat32(o, true) : sz === 4 ? dv.getUint32(o, true) : sz === 2 ? dv.getUint16(o, true) : dv.getUint8(o);
        }
        return out;
      };
      const prim = j.meshes[0].primitives[0];
      const P = acc(prim.attributes.POSITION, 3);
      { // нормализация: центр по габаритам, высота = 1
        let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], P[k + c]); mx[c] = Math.max(mx[c], P[k + c]); }
        const h = mx[1] - mn[1] || 1;
        for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) P[k + c] = (P[k + c] - (mn[c] + mx[c]) / 2) / h;
      }
      const I = acc(prim.indices, 1), hasColors = prim.attributes.COLOR_0 !== undefined;
      const UV = prim.attributes.TEXCOORD_0 !== undefined ? acc(prim.attributes.TEXCOORD_0, 2) : null;
      const colors = hasColors ? acc(prim.attributes.COLOR_0, 3) : null;
      const normals = hasColors ? acc(prim.attributes.NORMAL, 3) : null;
      const shardsP = new Float32Array(I.length * 3), shardsUV = UV ? new Float32Array(I.length * 2) : null;
      const faceColors = hasColors ? new Float32Array(I.length * 3) : null;
      const faceNormals = hasColors ? new Float32Array(I.length * 3) : null;
      for (let k = 0; k < I.length; k++) {
        shardsP.set(P.subarray(I[k] * 3, I[k] * 3 + 3), k * 3);
        if (UV) shardsUV.set(UV.subarray(I[k] * 2, I[k] * 2 + 2), k * 2);
        if (hasColors) {
          faceColors.set(colors.subarray(I[k] * 3, I[k] * 3 + 3), k * 3);
          faceNormals.set(normals.subarray(I[k] * 3, I[k] * 3 + 3), k * 3);
        }
      }
      let bmp = null;
      if (!hasColors) {
        const mat = (j.materials || [])[prim.material || 0], bct = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture;
        const im = j.images[bct ? j.textures[bct.index].source : 0], ibv = j.bufferViews[im.bufferView], io = bin + (ibv.byteOffset || 0);
        bmp = await createImageBitmap(new Blob([raw.subarray(io, io + ibv.byteLength)], { type: im.mimeType }));
      }
      const sh = (type, s) => { const o = gl.createShader(type); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, `attribute vec3 p;uniform vec4 r;uniform vec2 s;
        ${hasColors ? 'attribute vec3 color;attribute vec3 normal;varying mediump vec3 vColor;' : 'attribute vec2 uv;varying vec2 v;'}
        void main(){float x=p.x*r.x+p.z*r.y;float z=-p.x*r.y+p.z*r.x;float y=p.y*r.z+z*r.w;float z2=-p.y*r.w+z*r.z;
        ${hasColors ? `float nx=normal.x*r.x+normal.z*r.y;float nz=-normal.x*r.y+normal.z*r.x;
          vec3 n=normalize(vec3(nx,normal.y*r.z+nz*r.w,-normal.y*r.w+nz*r.z));
          float key=max(0.0,dot(n,normalize(vec3(-.5,.7,1.0))));
          float fill=max(0.0,dot(n,normalize(vec3(.7,.1,-.8))));
          vColor=color*(.72+.35*key+.12*fill);` : 'v=uv;'}
        gl_Position=vec4(x*s.x,y*s.y,-z2,1.0);}`));
      // High precision keeps the dust threshold uniform across screen coordinates.
      // Fine screen-space dust: never remove whole mesh triangles.
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision highp float;uniform float decay;
        ${hasColors ? 'varying mediump vec3 vColor;' : 'uniform sampler2D t;varying vec2 v;'}
        void main(){vec2 cell=floor(gl_FragCoord.xy/1.25);
        float dust=fract(52.9829189*fract(dot(cell,vec2(0.06711056,0.00583715))));
        if(decay>=1.0 || (decay>0.0 && dust<decay))discard;
        gl_FragColor=${hasColors ? 'vec4(vColor,1.0)' : 'texture2D(t,v)'};}`));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
      const buf = (target, data, name, n) => {
        const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW);
        if (name) { const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0); }
      };
      buf(gl.ARRAY_BUFFER, shardsP, 'p', 3);
      if (hasColors) {
        buf(gl.ARRAY_BUFFER, faceColors, 'color', 3); buf(gl.ARRAY_BUFFER, faceNormals, 'normal', 3);
      } else {
        buf(gl.ARRAY_BUFFER, shardsUV, 'uv', 2);
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
      mesh = { decay: gl.getUniformLocation(pr, 'decay'), n: I.length, r: gl.getUniformLocation(pr, 'r'), s: gl.getUniformLocation(pr, 's') };
      avatarStars = new AvatarStars(P, I, rnd);
    } catch (err) { console.warn('scan not loaded', err); }
  }
  addEventListener('portfolio-model-ready',loadScan,{once:true});
  loadScan();

  // ---------- состояние ----------
  let W = 0, H = 0, R = 0, KS = 1, dpr = 1, CW = 0, CH = 0, fieldCenterY = 0;
  const SPIN = reduce ? 0 : .0011;
  let ry = .4, rx = -.1, vry = SPIN, vrx = 0, tX = 0, tY = 0;
  // Galaxy motion and zoom never inherit the planet's orientation or input.
  let planetPanX=0,planetPanY=0,galaxyPanX=0,galaxyPanY=0;
  let galaxyAngle = -.4, galaxyVelocity = -SPIN, galaxyZoom = 1;
  let shape = 0, gT = 0, fT = 0, rT = 0, area = null, gz = 1, gpx = 0, gpy = 0, zf = 1, inst = null;
  let drag = null, moved = 0, hovered = null, mx = 0, my = 0, paused = false, t0 = performance.now();

  let lastInteraction = performance.now(), idleProgress = 0, lastIdleFrame = performance.now();
  const resetIdle = () => { lastInteraction = performance.now(); };
  for (const event of ['pointermove', 'pointerdown', 'touchstart', 'wheel', 'keydown']) {
    addEventListener(event, resetIdle, { passive: true, capture: true });
  }
  // Returning to the tab starts a fresh idle period.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) resetIdle(); });

  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    const mobile = W <= 760;
    const fieldTop = mobile ? document.querySelector('.chrome.top').getBoundingClientRect().bottom + 12 : 0;
    const fieldBottom = mobile ? document.querySelector('.chrome.bottom').getBoundingClientRect().top - 12 : H;
    fieldCenterY = mobile ? (fieldTop + fieldBottom) / 2 : H / 2;
    scene.style.top = `${fieldCenterY}px`;
    stage.style.clipPath = mobile ? `inset(${fieldTop}px 0 ${Math.max(0,H-fieldBottom)}px 0)` : '';
    R = Math.min(W * .46, H * .4); KS = clamp(Math.min(W, H) / 900, .5, 1.05);
    if (mobile) R = Math.min(R, Math.max(50, (fieldBottom-fieldTop)/2-55));
    canvas.width = W * dpr; canvas.height = H * dpr;
    CW = Math.round(R * 1.7); CH = Math.round(R * 1.7);
    core.width = CW * dpr; core.height = CH * dpr; core.style.width = CW + 'px'; core.style.height = CH + 'px';
    layoutGraph(); layoutRing();
    cards.forEach(c => { c.hx = c.gx; c.hy = c.gy; c.vx = c.vy = 0; c.rest = new Map(); });
    settleGraph();
  }
  addEventListener('resize', resize); resize();
  const chromeObserver=new ResizeObserver(()=>{if(innerWidth<=760)resize();});
  document.querySelectorAll('.chrome.top,.chrome.bottom').forEach(el=>chromeObserver.observe(el));
  let lrT = 0; const relayout = () => { clearTimeout(lrT); lrT = setTimeout(() => { layoutRing(); settleGraph(); }, 120); };
  cards.forEach(c => { const im = c.el.querySelector('img'); if (im && !im.complete) im.addEventListener('load', relayout); });
  addEventListener('load', relayout);
  document.fonts?.ready.then(relayout);
  const wrapA = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };

  // ---------- кадр ----------
  function frame(ms) {
    const t = ms / 1000, age = ms - t0;
    const elapsed = Math.max(0, ms - lastIdleFrame); lastIdleFrame = ms;
    const idleTarget = clamp((ms - lastInteraction - 10000) / 20000, 0, 1);
    // Hold for 10 seconds, scatter until second 30, return after activity.
    idleProgress = idleTarget < idleProgress ? Math.max(idleTarget, idleProgress - elapsed / 1100) : idleTarget;
    const particleProgress = reduce ? (idleTarget >= 1 ? 1 : 0) : idleProgress;
    if (!paused) {
      gT += ((shape === 2 ? 1 : 0) - gT) * .06;
      const g = gT < .001 ? 0 : gT > .999 ? 1 : gT, e = g * g * (3 - 2 * g);
      const rotationStep = clamp(elapsed / (1000 / 60), .25, 2);
      if (!(drag && shape === 1) && !(shape === 1 && galaxyZoom > 1.01)) {
        galaxyAngle += galaxyVelocity * rotationStep;
        galaxyVelocity += (-SPIN - galaxyVelocity) * .03;
      }
      if (!drag && !(shape === 0 && zf > 1.01)) {
        ry += vry * rotationStep; rx = clamp(rx + vrx * rotationStep, -1.1, 1.1);
        vry += ((hovered && shape === 0 ? SPIN * .25 : SPIN) - vry) * .03; vrx *= .93;
        tX += (my * .18 - tX) * .03; tY += (mx * .22 - tY) * .03;
      }
      fT += ((shape === 0 ? 0 : 1) - fT) * .06; rT += ((shape === 1 ? 1 : 0) - rT) * .06;
      const fl0 = fT < .001 ? 0 : fT > .999 ? 1 : fT, fl = fl0 * fl0 * (3 - 2 * fl0);
      const wy = shape === 1 ? 0 : (ry + tY) * (1 - fl), wx = shape === 1 ? 0 : (rx + tX) * (1 - fl);
      const cy = Math.cos(wy), sy = Math.sin(wy), cx = Math.cos(wx), sx = Math.sin(wx);
      const amp = reduce ? 0 : .018, zl = 1 + ((shape === 1 ? galaxyZoom : zf) - 1) * (1 - e);
      const perspective = PERSP * zl;
      const world = `perspective(${perspective}px) rotateX(${wx.toFixed(4)}rad) rotateY(${wy.toFixed(4)}rad) `;

      if (shape === 2 && e > .9) { // связи тянут мягко, узлы расталкиваются, всё вязнет и остаётся там, куда приехало
        GraphPhysics.step(cards, edges, clamp(elapsed / (1000 / 60), .25, 2));
      }
      const panX=shape===0?planetPanX:shape===1?galaxyPanX:0,panY=shape===0?planetPanY:shape===1?galaxyPanY:0;
      scene.style.transform=`translate(${panX}px,${panY}px)`;
      cards.forEach(c => {
        if (age < c.born) return;
        let tx, ty, tz, tyaw, tp, ts;
        const b = 1 + amp * Math.sin(t * c.f + c.ph);
        if (shape === 0) {
          tx = c.p[0] * b; ty = c.p[1] * b; tz = c.p[2] * b;
          tyaw = Math.atan2(c.p[0], c.p[2]); tp = -Math.asin(clamp(c.p[1], -1, 1)); ts = KS;
        } else if (shape === 1) {
          if (c.rg) { const point = PortfolioGeometry.spiralPoint(spiralPattern, c.rg, galaxyAngle); tx = point.x / R; ty = point.y / R; ts = c.rg.sc; }
          else { tx = c.gx / R; ty = c.gy / R; ts = .3; }
          tz = 0; tyaw = 0; tp = 0;
        } else {
          tx = (c.gx * gz + gpx) / R; ty = (c.gy * gz + gpy) / R; tz = 0;
          tyaw = 0; tp = 0; ts = GS[c.n.t] * clamp(KS * 1.2, .6, 1) * gz;
        }
        if (c.hover) ts = shape === 1 ? Math.max(ts * 1.3, .8) : ts * 1.22;
        const ease = c.grab ? .85 : shape === 2 ? 1 - Math.exp(-elapsed / (1000 / 60) * .23) : .045 + (c.k / N) * .035;
        c.set = 1 - clamp((Math.abs(tx - c.x) + Math.abs(ty - c.y)) * R / 160, 0, 1);
        c.x += (tx - c.x) * ease; c.y += (ty - c.y) * ease; c.z += (tz - c.z) * ease;
        c.yaw += wrapA(tyaw - c.yaw) * ease; c.pitch += (tp - c.pitch) * ease; c.s += (ts - c.s) * .1;
        if (shape === 2) {
          if (Math.abs(tx-c.x)*R<.005) c.x=tx;
          if (Math.abs(ty-c.y)*R<.005) c.y=ty;
          if (Math.abs(ts-c.s)<.000001) c.s=ts;
        }
        const X = c.x * R * zl, Y = c.y * R * zl, Z = c.z * R * zl;
        // Once the cloud is flat, avoid near-zero 3D rotations and subpixel raster flicker.
        const flat = shape !== 0 && fl === 1 && Math.abs(wrapA(c.yaw)) < .001 && Math.abs(c.pitch) < .001 && Math.abs(Z) < .01;
        if (flat) {
          c.el.style.transform = `translate3d(${X.toFixed(4)}px,${Y.toFixed(4)}px,0) scale(${(c.s * zl).toFixed(6)}) translate(-50%,-50%)`;
        } else {
          c.el.style.transform = world + `translate3d(${X.toFixed(4)}px,${Y.toFixed(4)}px,${Z.toFixed(4)}px) rotateY(${c.yaw.toFixed(6)}rad) rotateX(${c.pitch.toFixed(6)}rad) scale(${(c.s * zl).toFixed(6)}) translate(-50%,-50%)`;
        }
        // глубина считается здесь же: порядок слоёв задаём сами, браузер 3D не сортирует — нет мигания
        const z1 = -X * sy + Z * cy, x1 = X * cy + Z * sy, y1 = Y * cx - z1 * sx, zv = (Y * sx + z1 * cx) / (R * zl);
        const pr = perspective / (perspective - zv * R * zl); c.sx = x1 * pr; c.sy = y1 * pr;
        const zi = c.hover ? 3000 : fl > .5 ? 1500 : 1000 + Math.round(zv * 40) * 10 + (zv >= 0 ? 10 : -10);
        if (zi !== c.zi) { c.zi = zi; c.el.style.zIndex = zi; }
        const match = c.n.t === 'cv' || ((!area || (c.areas ? c.areas.includes(area) : false)) && (!inst || c.inst.includes(inst)));
        c.dim += (((shape === 1 && !c.rg) || (c.n.id === 'work-donstroy' && shape !== 2) ? 0 : match ? 1 : .07) - c.dim) * .1;
        let op = (.28 + .72 * clamp((zv + 1.1) / 2.2, 0, 1)) * (1 - fl) + fl;
        if (c.pic && !c.hover) op *= .62 + .38 * e;
        if (e > .5 && hovered) op = c === hovered || hovered.nb.has(c) ? 1 : op * .14;
        op *= c.dim * clamp((age - c.born) / 900, 0, 1);
        op = Math.round(op * 50) / 50;
        if (op !== c.op) { c.op = op; c.el.style.opacity = op; c.el.style.pointerEvents = c.dim < .5 ? 'none' : ''; }
      });

      // линии графа
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      if (e > .02) {
        // Read after all transforms have been written: one batch per frame.
        cards.forEach(c => {c.bounds = c.el.getBoundingClientRect();});
        ctx.lineWidth = .8;
        const a0 = e * e * e;
        edges.forEach(([a, b]) => {
          const hot = hovered && (a === hovered || b === hovered);
          ctx.strokeStyle = `rgba(241,241,238,${(hovered ? (hot ? .95 : .05) : .26) * a0 * Math.min(a.dim, b.dim) * Math.min(a.set, b.set)})`;
          ctx.setLineDash(a.n.todo || b.n.todo ? [3, 4] : []);
          const line = PortfolioGeometry.edgeSegment(a.bounds, b.bounds);
          if (!line) return;
          ctx.beginPath(); ctx.moveTo(line.x1, line.y1); ctx.lineTo(line.x2, line.y2); ctx.stroke();
        });
      }

      // модель в центре: вращается вместе с полем
      const co = Math.round(clamp((age - 200) / 1400, 0, 1) * (1 - e) * 50) / 50;
      core.style.opacity = co;
      if (avatarStars && co <= 0) avatarStars.ctx.clearRect(0, 0, avatarStars.canvas.width, avatarStars.canvas.height);
      if (mesh && co > 0) {
        // Expand the drawing surface with the zoom so its edges never clip the model.
        const modelHeight = Math.min(R * 1.32 * (1 - rT * .58), H * .78, W * .8);
        const surfaceSize = Math.ceil(Math.max(R * 1.7, modelHeight * 1.35));
        if (CW !== surfaceSize || CH !== surfaceSize) {
          CW = CH = surfaceSize;
          core.width = Math.round(CW * dpr);
          core.height = Math.round(CH * dpr);
          core.style.width = CW + 'px';
          core.style.height = CH + 'px';
        }
        gl.viewport(0, 0, core.width, core.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        const ya = ry + tY * 1.6, xa = clamp((rx + tX) * .5 * (1 - fl), -.5, .5);
        gl.uniform4f(mesh.r, Math.cos(ya), Math.sin(ya), Math.cos(xa), Math.sin(xa));
        const hpx = modelHeight; gl.uniform2f(mesh.s, hpx * 2 / CW, hpx * 2 / CH);
        gl.uniform1f(mesh.decay, particleProgress);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.n);
        if (avatarStars) avatarStars.draw({ width: W, height: H, dpr, progress: particleProgress, yaw: ya, pitch: xa, modelHeight, time: t, opacity: co, reduced: reduce, spiral: shape===1?spiralPattern:null, rotation: galaxyAngle, zoom: galaxyZoom, centerY:fieldCenterY, panX, panY });
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- подпись при наведении ----------
  const hud = $('hud'), hudR = $('hud-r'), hudT = $('hud-t');
  let hudKey = '';
  function setHud(c) {
    const key = c ? (c.n.c || c.n.id) : '';
    if (key === hudKey) return; hudKey = key;
    if (!c) { hud.classList.remove('on'); return; }
    if (c.n.c) { const cs = CASES[c.n.c]; hudR.textContent = [cs.place, cs.years].filter(Boolean).join(', ') || cs.rubric; hudT.textContent = cs.title; }
    else { hudR.textContent = [c.n.place, c.n.years].filter(Boolean).join(', ') || c.n.g; hudT.textContent = c.n.label; }
    addTextBacking(hudR);
    addTextBacking(hudT);
    hud.classList.add('on');
  }

  // ---------- указатель ----------
  const cardOf = t => { const el = t && t.closest && t.closest('.card'); return el ? cards.find(c => c.el === el) : null; };
  const pointers = new Map();
  let pinch = null, multiTouch = false;
  function pinchState() {
    const [a,b] = [...pointers.values()];
    return {distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  function zoomAt(factor,x,y) {
    if (shape !== 2) {
      const old=shape===1?galaxyZoom:zf,next=clamp(old*factor,.6,8),ratio=next/old,cx=x-W/2,cy=y-fieldCenterY;
      if(shape===1){galaxyPanX=cx-(cx-galaxyPanX)*ratio;galaxyPanY=cy-(cy-galaxyPanY)*ratio;galaxyZoom=next;}
      else{planetPanX=cx-(cx-planetPanX)*ratio;planetPanY=cy-(cy-planetPanY)*ratio;zf=next;}
      return;
    }
    const next=clamp(gz*factor,.45,10),ratio=next/gz;
    const cx=x-W/2,cy=y-fieldCenterY;
    gpx=cx-(cx-gpx)*ratio;gpy=cy-(cy-gpy)*ratio;gz=next;
  }
  function panBy(dx,dy) {
    if(shape===2){gpx+=dx;gpy+=dy;}
    else if(shape===1){galaxyPanX+=dx;galaxyPanY+=dy;}
    else{planetPanX+=dx;planetPanY+=dy;}
  }
  function setHover(c) {
    document.body.classList.toggle('graph-hover', !!c && shape === 2);
    if (c === hovered) return;
    if (hovered) hovered.hover = false; hovered = c; if (c) c.hover = true; setHud(c);
    document.querySelectorAll('#filters button[data-v]').forEach(button => {
      const key = button.dataset.v;
      const matches = !!c && !!key && (button.parentNode.dataset.k === 'area' ? !!c.areas?.includes(key) : c.inst.includes(key));
      button.classList.toggle('hover-match', matches);
    });
  }
  stage.addEventListener('mousedown', e => e.preventDefault());
  addEventListener('scroll', () => { if (scrollX || scrollY) scrollTo(0, 0); });
  stage.addEventListener('pointerdown', e => {
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    stage.setPointerCapture(e.pointerId);
    if (pointers.size >= 2) {
      if(drag?.target?.grab) GraphPhysics.release(drag.target);
      drag=null;multiTouch=true;moved=Infinity;pinch=pinchState();setHover(null);
      return;
    }
    drag = { x: e.clientX, y: e.clientY, target: cardOf(e.target) }; moved = 0;
    stage.classList.add('drag'); stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if(pointers.has(e.pointerId)) pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(multiTouch) {
      if(pointers.size>=2) {
        const next=pinchState();
        if(pinch) {
          zoomAt(next.distance/pinch.distance,pinch.x,pinch.y);
          panBy(next.x-pinch.x,next.y-pinch.y);
        }
        pinch=next;
      }
      return;
    }
    mx = e.clientX / W - .5; my = e.clientY / H - .5;
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.dx = dx; drag.dy = dy; drag.time = performance.now();
      moved += Math.abs(dx) + Math.abs(dy);
      if (shape === 2) {
        if (drag.target && e.pointerType!=='touch') { GraphPhysics.wake(cards); const c = drag.target; c.grab = true; c.gx += dx / gz; c.gy += dy / gz; c.vx = c.vy = 0; }
        else { gpx += dx; gpy += dy; }
      } else if (e.pointerType==='touch'&&(shape===1?galaxyZoom:zf)>1.01) { panBy(dx,dy);
      } else if (shape === 1) { galaxyAngle += dx * .005; galaxyVelocity = clamp(dx * .005, -.05, .05); }
      else { ry += dx * .005; rx = clamp(rx - dy * .004, -1.1, 1.1); vry = clamp(dx * .005, -.05, .05); vrx = -dy * .004; }
      drag.x = e.clientX; drag.y = e.clientY;
    } else setHover(cardOf(document.elementFromPoint(e.clientX, e.clientY)));
  });
  stage.addEventListener('pointerup', e => {
    pointers.delete(e.pointerId);
    if(multiTouch){pinch=null;if(pointers.size===1){const p=[...pointers.values()][0];multiTouch=false;drag={x:p.x,y:p.y,target:null};moved=Infinity;}else if(!pointers.size){multiTouch=false;stage.classList.remove('drag');}return;}
    if (!drag) return;
    const c = drag.target, click = moved < 6;
    if (c && shape === 2 && !click) {
      GraphPhysics.release(c);
    }
    drag = null; stage.classList.remove('drag');
    if (c) c.grab = false;
    if (click && c) activate(c);
  });
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const dx=e.deltaX*(e.deltaMode===1?16:e.deltaMode===2?W:1);
    const dy=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?H:1);
    // Browsers report a trackpad pinch as Ctrl+wheel; scrolling pans.
    if(e.ctrlKey)zoomAt(Math.exp(-dy*.01),e.clientX,e.clientY);
    else{panBy(e.shiftKey&&!dx?-dy:-dx,e.shiftKey&&!dx?0:-dy);setHover(null);}
  }, { passive: false });
  stage.addEventListener('dblclick', e => { if (!cardOf(e.target)) { if (shape === 2) fitGraph(); else if (shape === 1) {galaxyZoom=1;galaxyPanX=galaxyPanY=0;} else {zf=1;planetPanX=planetPanY=0;} } });
  stage.addEventListener('pointercancel', () => { if (drag?.target) drag.target.grab = false; pointers.clear();pinch=null;multiTouch=false;drag = null;stage.classList.remove('drag'); });
  stage.addEventListener('pointerleave', () => setHover(null));
  scene.addEventListener('keydown', e => { if (e.key === 'Enter') { const c = cardOf(e.target); if (c) activate(c); } });
  scene.addEventListener('focusin', e => setHover(cardOf(e.target)));
  document.addEventListener('focusin', e => {if (!cardOf(e.target)) setHover(null);});
  function activate(c) { if (c.n.t === 'cv') openCV(); else if (c.n.c) openStack(c.n.c); else setShape(2); }

  // ---------- формы ----------
  const mb = [...document.querySelectorAll('.modes button[data-s]')];
  function setShape(i) {
    setHover(null);
    if (i === 2 && shape !== 2) { ry = wrapA(ry); fitGraph(); }
    shape = i; mb.forEach(b => b.classList.toggle('on', +b.dataset.s === i)); document.body.dataset.shape = i;
  }
  mb.forEach(b => b.onclick = () => setShape(+b.dataset.s));
  $('cvbtn').onclick = () => openCV();

  // ---------- резюме: неизменённый экспорт A4 ----------
  async function openCV() { try { await window.portfolioCasesReady; paused = true; setHover(null); openResume(() => { paused = false; }); } catch { window.portfolioShowError(); } }
  window.openCV = openCV;

  // ---------- фильтр по областям ----------
  const fb = $('filters');
  fb.innerHTML = `<div data-k="area"><button data-v="" class="on">Области</button>` + Object.entries(AREAS).filter(([key]) => key !== 'edu').map(([k, a]) => `<button data-v="${k}">${a.name}</button>`).join('') +
    `</div><div data-k="inst"><button data-v="" class="on">Места</button>` + Object.entries(INSTS).filter(([key]) => !['hse', 'donstroy'].includes(key)).map(([k, n]) => `<button data-v="${k}">${n}</button>`).join('') + `</div>`;
  addTextBacking(fb);
  document.querySelectorAll('.who,.modes,.contacts').forEach(addTextBacking);
  document.getElementById('copy-email').onclick = async () => {
    const status = document.querySelector('.mail-status');
    try {
      await navigator.clipboard.writeText('ksushausg@yandex.ru');
      status.textContent = 'Адрес скопирован';
    } catch {
      status.textContent = 'Выделите и скопируйте адрес выше';
    }
  };
  fb.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const row = b.parentNode, v = b.dataset.v || null;
    if (row.dataset.k === 'area') area = v; else inst = v;
    [...row.children].forEach(x => x.classList.toggle('on', x === b));
  };

  // ---------- кейс: досье (case.js) ----------
  async function openStack(id) { try { await window.portfolioCasesReady; paused = true; setHover(null); openCase(id, () => { paused = false; }); } catch { window.portfolioShowError(); } }
  document.body.dataset.portfolioReady='true';
})();
