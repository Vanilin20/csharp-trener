// Жмякання кота: рука коротко плескає по голові, як у відео «Would you pet this cat».
// Уся голова рухається однією величиною s (0 спокій, 1 притиснуто), тому шкура не йде хвилями.
const N = 36, V = (N + 1) * (N + 1);
const VS = `attribute vec2 uv, off; attribute float shade; uniform vec4 box; varying vec2 t; varying float s;
void main(){ t = uv; s = shade; vec2 p = box.xy + (uv + off) * box.zw; gl_Position = vec4(p.x*2.-1., 1.-p.y*2., 0., 1.); }`;
const FS = `precision mediump float; varying vec2 t; varying float s; uniform sampler2D a;
void main(){ vec4 c = texture2D(a, t); c.rgb *= clamp(1. + s, .55, 1.18); gl_FragColor = c; }`;

export class Squish {
  constructor(canvas, { pad = 0.16, max = 320, onPet, touch = canvas } = {}) {
    this.c = canvas; this.pad = pad; this.max = max; // max: більшим за стільки пікселів кіт не буває
    this.onPet = onPet; this.el = touch; this.peak = 0; // touch: хто ловить палець, якщо полотно ширше за кота
    this.x = new Float32Array(V * 2); this.sh = new Float32Array(V); this.pts = new Map(); this.s = 0; this.vs = 0; this.until = 0; this.body = { top: 0, chin: .62, cx: .5, depth: .1, splay: 2.4 };
    this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.box = [0, 0, 1, 1];
    this.#gl(); this.#input();
    new ResizeObserver(() => { this.#size(); this.wake(); }).observe(canvas);
  }
  #gl() {
    const g = this.g = this.c.getContext('webgl', { premultipliedAlpha: true, antialias: true }); if (!g) throw new Error('webgl');
    const p = this.p = g.createProgram();
    for (const [k, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) {
      const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); g.attachShader(p, o);
    }
    g.linkProgram(p); g.useProgram(p);
    const uv = this.uv = new Float32Array(V * 2), ix = new Uint16Array(N * N * 6);
    for (let j = 0, i = 0; j <= N; j++) for (let k = 0; k <= N; k++) { uv[i++] = k / N; uv[i++] = j / N; }
    for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const a = j * (N + 1) + k, b = a + 1, c = a + N + 1, d = c + 1;
      ix.set([a, b, c, b, d, c], i); i += 6;
    }
    this.n = ix.length;
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ELEMENT_ARRAY_BUFFER, ix, g.STATIC_DRAW);
    const attr = (name, size, data) => {
      const l = g.getAttribLocation(p, name), b = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW);
      g.enableVertexAttribArray(l); g.vertexAttribPointer(l, size, g.FLOAT, false, 0, 0); return b;
    };
    attr('uv', 2, uv); this.bo = attr('off', 2, this.x); this.bs = attr('shade', 1, this.sh);
    this.u = n => g.getUniformLocation(p, n);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.bindTexture(g.TEXTURE_2D, g.createTexture());
    for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
  }
  // fit: stand (кіт стоїть унизу), corner (виглядає з правого нижнього кута), cover (фото на весь екран)
  set(img, { fit = 'stand', hit, body } = {}) {
    this.body = { top: 0, chin: .62, cx: .5, depth: .1, splay: 2.4, ...body };
    const g = this.g; this.fit = fit; this.hit = hit; this.ratio = img.width / img.height;
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
    const k = this.k = 128, c = document.createElement('canvas'); c.width = c.height = k;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0, k, k);
    this.alpha = x.getImageData(0, 0, k, k).data;
    this.#size(); this.wake();
  }
  #size() {
    const d = Math.min(devicePixelRatio || 1, 2), r = { width: this.c.offsetWidth || 1, height: this.c.offsetHeight || 1 }; // розмір без transform: анімація входу не псує чіткість
    this.c.width = Math.max(1, r.width * d); this.c.height = Math.max(1, r.height * d);
    if (this.fit === 'cover') {
      // на широкому екрані фото лишається цілим, на телефоні заповнює екран
      const w = r.width > r.height * this.ratio * 1.3 ? r.height * this.ratio : Math.max(r.width, r.height * this.ratio), h = w / this.ratio;
      // верх можна обрізати, морда внизу лишається
      this.box = [(1 - w / r.width) / 2, 1 - h / r.height, w / r.width, h / r.height]; return;
    }
    if (this.fit === 'fill') { this.box = [0, 0, 1, 1]; return; }
    const s = Math.min(r.width * (1 - this.pad), r.height * (1 - this.pad), this.max);
    if (this.fit === 'corner') { this.box = [1 - s / r.width, 1 - s / r.height, s / r.width, s / r.height]; return; }
    // кіт стоїть на нижньому краю, запас лишається зверху й по боках
    this.box = [(1 - s / r.width) / 2, 1 - s / r.height, s / r.width, s / r.height];
  }
  at(e) {
    const r = this.c.getBoundingClientRect(), b = this.box;
    return [((e.clientX - r.left) / r.width - b[0]) / b[2], ((e.clientY - r.top) / r.height - b[1]) / b[3]];
  }
  solid([u, v]) {
    if (!this.alpha) return false; // картинка ще вантажиться
    const k = this.k, m = Math.floor(u * k), n = Math.floor(v * k);
    if (this.hit && !this.hit(u, v)) return false;
    return m >= 0 && n >= 0 && m < k && n < k && this.alpha[(n * k + m) * 4 + 3] > 60;
  }
  #input() {
    const c = this.el;
    c.addEventListener('pointerdown', e => {
      const p = this.at(e); if (!this.solid(p)) return;
      c.setPointerCapture(e.pointerId); this.press(e.pointerId, p);
      c.classList.add('holding'); navigator.vibrate?.(12); this.onPet?.('start'); this.wake();
    });
    c.addEventListener('pointermove', e => {
      const q = this.pts.get(e.pointerId);
      if (q) { const p = this.at(e); if (Math.hypot(p[0] - q.p[0], p[1] - q.p[1]) > .004) q.moved = performance.now(); q.p = p; this.wake(); } else if (e.pointerType === 'mouse') c.classList.toggle('over', this.solid(this.at(e)));
    });
    const up = e => { if (this.pts.delete(e.pointerId) && !this.pts.size) { c.classList.remove('holding'); this.onPet?.('end'); } this.wake(); };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(n, up);
    c.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); this.pat(); } });
  }
  press(id, p) { const now = performance.now(); if (!this.pts.size) this.peak = 0; this.pts.set(id, { a: p, p, t: now, moved: now }); this.until = now + 85; }
  // те саме з клавіатури: одне погладжування зверху вниз
  pat() {
    this.press('key', [.5, .2]); this.onPet?.('start'); this.wake(); setTimeout(() => { this.pts.delete('key'); this.onPet?.('end'); this.wake(); }, 90);
  }
  // один нерухомий кадр із заданою глибиною, щоб зберегти його як фото
  frame(s) { const o = this.s; this.s = s; this.#draw(); this.s = o; return this.c; }
  wake() { if (this.alpha && !this.raf) { this.last = 0; this.raf = requestAnimationFrame(t => this.#tick(t)); } }
  #tick(now) {
    this.raf = 0;
    const dt = Math.min((now - (this.last || now - 8)) / 1000, .034); this.last = now;
    let to = 0;
    const clock = performance.now();
    if (clock < this.until) to = 1; // навіть короткий дотик дає повний плескіт
    for (const q of this.pts.values()) {
      // палець завмер: плескає в ритмі відео (0.23 с), палець веде вниз: голова йде за ним
      const still = clock - Math.max(q.moved, q.t + 60) > 160;
      const pull = Math.max(0, q.p[1] - q.a[1]);
      const beat = still && !this.calm.matches ? ((clock - q.t) % 233 < 110 ? 1 : .08) : 1;
      to = Math.max(to, beat * (1 + .5 * Math.tanh(pull / .12)));
    }
    // різко, без перельоту: вниз і назад приблизно за 70 мс
    const w = this.calm.matches ? 30 : 62, n = 6, h = dt / n;
    for (let i = 0; i < n; i++) { this.vs += (w * w * (to - this.s) - 2 * w * this.vs) * h; this.s += this.vs * h; }
    this.peak = Math.max(this.peak, this.s);
    const busy = this.pts.size || clock < this.until || Math.abs(this.s) > .002 || Math.abs(this.vs) > .02;
    if (!busy) this.s = this.vs = 0;
    this.#draw();
    if (busy) this.raf = requestAnimationFrame(t => this.#tick(t));
  }
  #draw() {
    const { x, sh, uv, g } = this, { top, chin, cx, depth, splay } = this.body, D = depth * this.s;
    const soft = f => { f = Math.min(1, Math.max(0, f)); return f * f * (3 - 2 * f); };
    for (let i = 0; i < V; i++) {
      const u = uv[i * 2], y = uv[i * 2 + 1], t = Math.max(0, (chin - y) / (chin - top)), k = .24;
      // голова стискається рівномірно, нижче підборіддя не рухається нічого
      const down = Math.min(1, (t < k ? t * t / (2 * k) : t - k / 2) / (1 - k / 2));
      const cheeks = Math.sin(Math.PI * Math.min(1, t)), ears = soft((t - .55) / .45);
      x[i * 2] = (u - cx) * D * (.9 * cheeks + splay * ears);
      x[i * 2 + 1] = D * down;
      sh[i] = -.5 * D * Math.min(1, t * 1.5);
    }
    g.viewport(0, 0, this.c.width, this.c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.bindBuffer(g.ARRAY_BUFFER, this.bo); g.bufferSubData(g.ARRAY_BUFFER, 0, x);
    g.bindBuffer(g.ARRAY_BUFFER, this.bs); g.bufferSubData(g.ARRAY_BUFFER, 0, sh);
    g.uniform4fv(this.u('box'), this.box);
    g.drawElements(g.TRIANGLES, this.n, g.UNSIGNED_SHORT, 0);
  }
}
