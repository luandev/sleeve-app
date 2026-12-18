import { c as _, a as de, R as pe, M as xe, E as ye, W as ge, V as fe, b as be, h as J, e as Se, n as H, m as ie, f as Y, g as A, i as C, d as Ee, j as ne, k as se, l as we } from "./config-I5UOUiZ6.js";
const b = 32, N = {
  bands: Array.from({ length: b }, () => 0),
  pulses: Array.from({ length: b }, () => 0)
};
function V(t) {
  return {
    bands: t.bands.slice(),
    pulses: t.pulses.slice()
  };
}
function Te(t, e = 44100, i = 2048) {
  const n = new Array(b).fill(0), s = new Array(b).fill(0), o = e / 2, r = e / Math.max(2, i), a = 20, c = Math.min(o, 16e3), u = Math.log(a), l = Math.log(c) - u, f = t.length;
  for (let h = 1; h < f; h += 1) {
    const y = h * r;
    if (y < a || y > c || l <= 0)
      continue;
    const M = (Math.log(y) - u) / l, D = Math.min(
      b - 1,
      Math.max(0, Math.floor(M * b))
    ), S = t[h] ?? 0, R = S > 1 ? S / 255 : S;
    n[D] += Number.isFinite(R) ? Math.min(1, Math.max(0, R)) : 0, s[D] += 1;
  }
  for (let h = 0; h < b; h += 1)
    n[h] = s[h] > 0 ? Math.min(1, n[h] / s[h]) : 0;
  return n;
}
function Fe(t, e) {
  if (t.length === 0)
    return 0;
  const i = Math.min(1, Math.max(0, e)) * (t.length - 1), n = Math.floor(i), s = i - n, o = t[n] ?? 0, r = t[Math.min(t.length - 1, n + 1)] ?? 0;
  return o + (r - o) * s;
}
function Me(t, e, i, n) {
  const s = Number.isFinite(t) ? Math.min(1, Math.max(0, t)) : 0, o = e * 0.94 + s * 0.06;
  let r = i * Math.exp(-Math.max(0, n) / 0.16);
  return s > 0.08 && s > o * 1.35 && (r = Math.min(1, Math.max(r, s))), {
    average: o,
    pulse: Math.min(1, Math.max(0, r))
  };
}
function De(t) {
  const e = [];
  for (const i of de)
    i.kind !== "range" || i.min === void 0 || i.max === void 0 || pe.has(i.key) || e.push({
      path: String(i.key),
      label: `${i.group} · ${i.label}`,
      min: i.min,
      max: i.max
    });
  for (const i of t.materials)
    for (const n of xe)
      e.push({
        path: `materials.${i.id}.${n.key}`,
        label: `${i.name} · ${n.label}`,
        min: n.min,
        max: n.max
      });
  for (const i of t.emitters)
    for (const n of ye)
      e.push({
        path: `emitters.${i.id}.${n.key}`,
        label: `${i.name} · ${n.label}`,
        min: n.min,
        max: n.max
      });
  for (const i of t.windStations)
    for (const n of ge)
      e.push({
        path: `windStations.${i.id}.${n.key}`,
        label: `${i.name} · ${n.label}`,
        min: n.min,
        max: n.max
      });
  return e;
}
function Re(t) {
  return Number.isFinite(t) ? t - Math.floor(t) : 0;
}
function oe(t) {
  const e = Math.sin(t * 127.1) * 43758.5453;
  return e - Math.floor(e);
}
function Ae(t, e) {
  if (be.includes(t))
    return 0.5;
  if (fe.includes(t))
    return 0;
  const i = Re(e);
  if (t === "sine")
    return 0.5 + 0.5 * Math.sin(i * Math.PI * 2);
  if (t === "triangle")
    return i <= 0.5 ? i * 2 : 2 - i * 2;
  if (t === "saw")
    return i;
  if (t === "square")
    return i < 0.5 ? 0 : 1;
  const n = Math.floor(e), s = e - n, o = oe(n), r = oe(n + 1), a = s * s * (3 - 2 * s);
  return o + (r - o) * a;
}
function Ce(t, e, i) {
  if (!t.enabled)
    return t.from;
  const n = ze(t, i) ?? Ue(t, e), s = typeof t.scale == "number" && Number.isFinite(t.scale) ? t.scale : 1, o = 0.5 + (n - 0.5) * s;
  return t.from + (t.to - t.from) * o;
}
function Ue(t, e) {
  const i = e * Math.max(0, t.rate) + t.phase;
  return Ae(t.kind, i);
}
function ze(t, e) {
  if (!fe.includes(t.kind))
    return;
  const i = typeof t.band == "number" && Number.isFinite(t.band) ? t.band : 0.15;
  if (!e)
    return 0;
  const n = t.kind === "audioPulse" ? e.pulses : e.bands;
  return Fe(n, i);
}
function me(t) {
  return t.split(".").filter(Boolean);
}
function Le(t, e) {
  const i = me(e);
  if (i.length === 1) {
    const n = t[i[0]];
    return typeof n == "number" ? n : void 0;
  }
  if (i.length === 3) {
    const [n, s, o] = i;
    if (n === "materials") {
      const a = t.materials.find((c) => c.id === s)?.[o];
      return typeof a == "number" ? a : void 0;
    }
    if (n === "emitters") {
      const a = t.emitters.find((c) => c.id === s)?.[o];
      return typeof a == "number" ? a : void 0;
    }
    if (n === "windStations") {
      const a = t.windStations.find((c) => c.id === s)?.[o];
      return typeof a == "number" ? a : void 0;
    }
  }
}
function _e(t, e, i) {
  const n = me(e);
  if (!Number.isFinite(i))
    return !1;
  if (n.length === 1) {
    const s = n[0];
    return typeof t[s] != "number" ? !1 : (t[s] = i, !0);
  }
  if (n.length === 3) {
    const [s, o, r] = n;
    if (s === "materials") {
      const a = t.materials.find((c) => c.id === o);
      return !a || typeof a[r] != "number" ? !1 : (a[r] = i, !0);
    }
    if (s === "emitters") {
      const a = t.emitters.find((c) => c.id === o);
      return !a || typeof a[r] != "number" ? !1 : (a[r] = i, !0);
    }
    if (s === "windStations") {
      const a = t.windStations.find((c) => c.id === o);
      return !a || typeof a[r] != "number" ? !1 : (a[r] = i, !0);
    }
  }
  return !1;
}
function Tt(t, e) {
  const i = new Map(
    t.valueEmitters.map((n) => [n.id, n])
  );
  for (let n = t.valueBindings.length - 1; n >= 0; n -= 1) {
    const s = t.valueBindings[n];
    if (s.path !== e)
      continue;
    const o = i.get(s.emitterId);
    if (o?.enabled)
      return o.name;
  }
}
function Be(t, e, i) {
  const n = _(t);
  if (t.valueBindings.length === 0 || t.valueEmitters.length === 0)
    return n;
  const s = new Map(
    De(n).map((a) => [a.path, a])
  ), o = new Map(
    n.valueEmitters.map((a) => [a.id, a])
  ), r = /* @__PURE__ */ new Map();
  for (const a of n.valueBindings)
    r.set(a.path, a);
  for (const a of r.values()) {
    const c = s.get(a.path), u = o.get(a.emitterId);
    if (!c || !u?.enabled || a.amount <= 0)
      continue;
    const l = Le(n, a.path);
    if (l === void 0)
      continue;
    const f = Ce(u, e, i), h = l + (f - l) * a.amount, y = Math.min(c.max, Math.max(c.min, h));
    _e(n, a.path, y);
  }
  return n;
}
function Pe(t, e) {
  Object.assign(t, e), t.materials = e.materials, t.emitters = e.emitters, t.windStations = e.windStations, t.valueEmitters = e.valueEmitters, t.valueBindings = e.valueBindings;
}
function Ie(t, e, i) {
  return [
    t[0] + (e[0] - t[0]) * i,
    t[1] + (e[1] - t[1]) * i,
    t[2] + (e[2] - t[2]) * i
  ];
}
function Ne(t) {
  if (!Number.isFinite(t))
    return 0;
  const e = (t % 2 + 2) % 2;
  return e <= 1 ? e : 2 - e;
}
function Ve(t, e) {
  return e <= 0 ? 0 : Ne(t * e);
}
function Xe(t, e) {
  return {
    id: t.id,
    enabled: t.enabled,
    albedo: Ie(J(t.color), J(t.colorB), e),
    viscosity: t.viscosity,
    roughness: t.roughness,
    metallic: t.metallic,
    sheen: t.sheen,
    glow: t.glow
  };
}
function ke(t) {
  const e = t.slice(0, 4);
  for (; e.length < 4; )
    e.push({
      id: `mat-empty-${e.length}`,
      enabled: !1,
      albedo: [0, 0, 0],
      viscosity: 0,
      roughness: 0.5,
      metallic: 0,
      sheen: 0,
      glow: 0
    });
  return e;
}
function O(t, e) {
  const i = Ve(e, t.colorTweenSpeed);
  return {
    slots: t.materials.map((n) => Xe(n, i)),
    t: i
  };
}
function Oe(t) {
  const e = Math.floor(t.length / 4);
  if (e === 0)
    return { meanEnergy: 0, filledFrac: 0 };
  let i = 0, n = 0;
  for (let s = 0; s < e; s += 1) {
    const o = t[s * 4] / 255, r = t[s * 4 + 1] / 255, a = t[s * 4 + 2] / 255, c = Math.max(o, r, a);
    i += c, c > 0.08 && (n += 1);
  }
  return {
    meanEnergy: i / e,
    filledFrac: n / e
  };
}
function Ge(t) {
  return t.meanEnergy < 0.04 && t.filledFrac < 0.05;
}
function $(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}
function We(t, e, i) {
  let n = F(t * 0.1031), s = F(e * 0.1031), o = F(i * 0.1031);
  const r = n * (s + 33.33) + s * (o + 33.33) + o * (n + 33.33);
  return n = F(n + r), s = F(s + r), o = F(o + r), F((n + s) * o);
}
function F(t) {
  return t - Math.floor(t);
}
function w(t, e, i) {
  const n = We(t, e, i), s = n * Math.PI * 2, o = F(n * 17) * Math.PI * 2;
  return [Math.sin(s) * Math.cos(o), Math.sin(s) * Math.sin(o), Math.cos(s)];
}
function T(t, e, i, n) {
  return t[0] * e + t[1] * i + t[2] * n;
}
function re(t, e, i) {
  const n = Math.floor(t), s = Math.floor(e), o = Math.floor(i), r = t - n, a = e - s, c = i - o, u = $(r), l = $(a), f = $(c), h = T(w(n, s, o), r, a, c), y = T(w(n + 1, s, o), r - 1, a, c), M = T(w(n, s + 1, o), r, a - 1, c), D = T(w(n + 1, s + 1, o), r - 1, a - 1, c), S = T(w(n, s, o + 1), r, a, c - 1), R = T(w(n + 1, s, o + 1), r - 1, a, c - 1), U = T(w(n, s + 1, o + 1), r, a - 1, c - 1), B = T(
    w(n + 1, s + 1, o + 1),
    r - 1,
    a - 1,
    c - 1
  ), z = h + (y - h) * u, P = M + (D - M) * u, L = S + (R - S) * u, I = U + (B - U) * u, v = z + (P - z) * l, p = L + (I - L) * l;
  return v + (p - v) * f;
}
function ae(t, e, i) {
  return Math.min(i, Math.max(e, t));
}
function G(t, e) {
  const i = Math.max(0, t.wiggleAmount);
  if (i <= 0)
    return { noiseTime: t.noiseTime, noiseScale: t.noiseScale };
  const n = re(e * 0.17, 2.1, 0.4), s = re(e * 0.13 + 11, 5.7, 1.9), o = 1 + n * i, r = 1 + s * i;
  return {
    noiseTime: ae(t.noiseTime * o, 0, 1.2),
    noiseScale: ae(t.noiseScale * r, 0.2, 8)
  };
}
class He {
  down = !1;
  x = 0;
  y = 0;
  prevX = 0;
  prevY = 0;
  pendingDeltaX = 0;
  pendingDeltaY = 0;
  enabled = !0;
  canvas;
  constructor(e) {
    this.canvas = e, e.addEventListener("pointerdown", this.onDown), e.addEventListener("pointermove", this.onMove), e.addEventListener("pointerup", this.onUp), e.addEventListener("pointercancel", this.onUp), e.addEventListener("pointerleave", this.onUp);
  }
  consume() {
    if (!this.enabled || Math.abs(this.pendingDeltaX) + Math.abs(this.pendingDeltaY) <= 1e-6)
      return this.pendingDeltaX = 0, this.pendingDeltaY = 0, null;
    const e = this.pendingDeltaX, i = this.pendingDeltaY;
    return this.pendingDeltaX = 0, this.pendingDeltaY = 0, {
      uv: [this.x, this.y],
      delta: [e, i]
    };
  }
  setEnabled(e) {
    this.enabled = e, e || (this.down = !1, this.pendingDeltaX = 0, this.pendingDeltaY = 0);
  }
  dispose() {
    this.canvas.removeEventListener("pointerdown", this.onDown), this.canvas.removeEventListener("pointermove", this.onMove), this.canvas.removeEventListener("pointerup", this.onUp), this.canvas.removeEventListener("pointercancel", this.onUp), this.canvas.removeEventListener("pointerleave", this.onUp);
  }
  eventUv(e) {
    const i = this.canvas.getBoundingClientRect(), n = (e.clientX - i.left) / Math.max(i.width, 1), s = 1 - (e.clientY - i.top) / Math.max(i.height, 1);
    return [n, s];
  }
  onDown = (e) => {
    if (!this.enabled)
      return;
    this.canvas.setPointerCapture(e.pointerId);
    const [i, n] = this.eventUv(e);
    this.down = !0, this.x = i, this.y = n, this.prevX = i, this.prevY = n, this.pendingDeltaX = 0, this.pendingDeltaY = 0;
  };
  onMove = (e) => {
    if (!this.enabled)
      return;
    const [i, n] = this.eventUv(e);
    if (!this.down) {
      this.x = i, this.y = n;
      return;
    }
    this.prevX = this.x, this.prevY = this.y, this.x = i, this.y = n, Math.abs(i - this.prevX) + Math.abs(n - this.prevY) > 1e-6 && (this.pendingDeltaX += i - this.prevX, this.pendingDeltaY += n - this.prevY);
  };
  onUp = (e) => {
    this.canvas.hasPointerCapture(e.pointerId) && this.canvas.releasePointerCapture(e.pointerId), this.down = !1;
  };
}
const ce = 2048;
class Ye {
  context = null;
  analyser = null;
  sourceNode = null;
  stream = null;
  bins = null;
  source = "off";
  status = "idle";
  averages = new Array(b).fill(0);
  pulses = new Array(b).fill(0);
  frame = V(N);
  getSource() {
    return this.source;
  }
  getStatus() {
    return this.status;
  }
  getFrame() {
    return this.frame;
  }
  async setSource(e) {
    if (this.stopStream(), this.source = e, e === "off")
      return this.status = "idle", this.frame = V(N), this.averages.fill(0), this.pulses.fill(0), this.status;
    try {
      const i = e === "microphone" ? await navigator.mediaDevices.getUserMedia({
        audio: !0,
        video: !1
      }) : await navigator.mediaDevices.getDisplayMedia({
        audio: !0,
        video: !0
      });
      for (const r of i.getVideoTracks())
        r.stop(), i.removeTrack(r);
      if (i.getAudioTracks().length === 0) {
        for (const r of i.getTracks())
          r.stop();
        return this.source = "off", this.status = "denied", this.status;
      }
      const n = this.ensureContext();
      await n.resume();
      const s = n.createAnalyser();
      s.fftSize = ce, s.smoothingTimeConstant = 0.55;
      const o = n.createMediaStreamSource(i);
      o.connect(s), this.stream = i, this.analyser = s, this.sourceNode = o, this.bins = new Uint8Array(new ArrayBuffer(s.frequencyBinCount)), this.status = "live", i.getAudioTracks()[0]?.addEventListener("ended", () => {
        this.stream === i && this.setSource("off");
      });
    } catch {
      this.source = "off", this.status = "denied", this.frame = V(N);
    }
    return this.status;
  }
  sample(e) {
    if (this.status !== "live" || !this.analyser || !this.bins)
      return this.frame = V(N), this.frame;
    this.analyser.getByteFrequencyData(this.bins);
    const i = Te(
      this.bins,
      this.context?.sampleRate ?? 44100,
      ce
    );
    for (let n = 0; n < b; n += 1) {
      const s = Me(
        i[n] ?? 0,
        this.averages[n] ?? 0,
        this.pulses[n] ?? 0,
        e
      );
      this.averages[n] = s.average, this.pulses[n] = s.pulse;
    }
    return this.frame = { bands: i, pulses: this.pulses.slice() }, this.frame;
  }
  dispose() {
    this.stopStream(), this.context && (this.context.close(), this.context = null), this.source = "off", this.status = "idle";
  }
  ensureContext() {
    return this.context || (this.context = new AudioContext()), this.context;
  }
  stopStream() {
    if (this.sourceNode?.disconnect(), this.sourceNode = null, this.analyser?.disconnect(), this.analyser = null, this.bins = null, this.stream) {
      for (const e of this.stream.getTracks())
        e.stop();
      this.stream = null;
    }
  }
}
class $e {
  canvas;
  observer;
  onResize;
  onVisibility;
  disposed = !1;
  constructor(e, i) {
    this.canvas = e, this.onResize = i.onResize, this.onVisibility = i.onVisibility, this.observer = new ResizeObserver(() => this.onResize()), this.observer.observe(e), document.addEventListener("visibilitychange", this.handleVisibility);
  }
  getSize() {
    const e = this.canvas.getBoundingClientRect(), i = Math.min(window.devicePixelRatio || 1, 2), n = Math.max(1, e.width), s = Math.max(1, e.height), o = Math.max(1, Math.floor(n * i)), r = Math.max(1, Math.floor(s * i));
    return {
      cssWidth: n,
      cssHeight: s,
      pixelWidth: o,
      pixelHeight: r,
      aspect: n / s
    };
  }
  applyCanvasResolution(e) {
    const i = this.canvas.width !== e.pixelWidth || this.canvas.height !== e.pixelHeight;
    return i && (this.canvas.width = e.pixelWidth, this.canvas.height = e.pixelHeight), i;
  }
  get visible() {
    return !document.hidden;
  }
  dispose() {
    this.disposed || (this.disposed = !0, this.observer.disconnect(), document.removeEventListener("visibilitychange", this.handleVisibility));
  }
  handleVisibility = () => {
    this.onVisibility(this.visible);
  };
}
function je(t) {
  const e = t.getContext("webgl2", {
    alpha: !0,
    antialias: !1,
    depth: !1,
    stencil: !1,
    premultipliedAlpha: !1,
    preserveDrawingBuffer: !1,
    powerPreference: "high-performance"
  });
  if (!e)
    throw new Error("WebGL2 is not available in this browser.");
  return e;
}
function Ze(t, e, i, n) {
  const s = le(t, t.VERTEX_SHADER, e, `${n} vertex`), o = le(
    t,
    t.FRAGMENT_SHADER,
    i,
    `${n} fragment`
  ), r = t.createProgram();
  if (!r)
    throw new Error(`Failed to create program: ${n}`);
  if (t.attachShader(r, s), t.attachShader(r, o), t.bindAttribLocation(r, 0, "aPosition"), t.linkProgram(r), !t.getProgramParameter(r, t.LINK_STATUS)) {
    const a = t.getProgramInfoLog(r) ?? "unknown link error";
    throw t.deleteProgram(r), new Error(`${n} link failed: ${a}`);
  }
  return t.deleteShader(s), t.deleteShader(o), r;
}
function le(t, e, i, n) {
  const s = t.createShader(e);
  if (!s)
    throw new Error(`Failed to create shader: ${n}`);
  if (t.shaderSource(s, i), t.compileShader(s), !t.getShaderParameter(s, t.COMPILE_STATUS)) {
    const o = t.getShaderInfoLog(s) ?? "unknown compile error";
    throw t.deleteShader(s), new Error(`${n} compile failed: ${o}`);
  }
  return s;
}
function qe(t, e) {
  const i = {}, n = t.getProgramParameter(e, t.ACTIVE_UNIFORMS);
  for (let s = 0; s < n; s += 1) {
    const o = t.getActiveUniform(e, s);
    if (!o)
      continue;
    const r = t.getUniformLocation(e, o.name);
    r && (i[o.name] = r);
  }
  return i;
}
function Ke(t) {
  const e = t.createVertexArray(), i = t.createBuffer();
  if (!e || !i)
    throw new Error("Failed to create fullscreen geometry");
  return t.bindVertexArray(e), t.bindBuffer(t.ARRAY_BUFFER, i), t.bufferData(
    t.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    t.STATIC_DRAW
  ), t.enableVertexAttribArray(0), t.vertexAttribPointer(0, 2, t.FLOAT, !1, 0, 0), t.bindVertexArray(null), e;
}
function W(t, e, i, n) {
  const s = t.createTexture(), o = t.createFramebuffer();
  if (!s || !o)
    throw s && t.deleteTexture(s), o && t.deleteFramebuffer(o), new Error("Failed to allocate framebuffer");
  t.bindTexture(t.TEXTURE_2D, s), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, n.filter), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, n.filter), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE), t.texImage2D(
    t.TEXTURE_2D,
    0,
    n.internalFormat,
    e,
    i,
    0,
    n.format,
    n.type,
    null
  ), t.bindFramebuffer(t.FRAMEBUFFER, o), t.framebufferTexture2D(
    t.FRAMEBUFFER,
    t.COLOR_ATTACHMENT0,
    t.TEXTURE_2D,
    s,
    0
  );
  const r = t.checkFramebufferStatus(t.FRAMEBUFFER);
  if (t.bindFramebuffer(t.FRAMEBUFFER, null), t.bindTexture(t.TEXTURE_2D, null), r !== t.FRAMEBUFFER_COMPLETE)
    throw t.deleteTexture(s), t.deleteFramebuffer(o), new Error(
      `Incomplete framebuffer (${r}) for ${e}x${i}`
    );
  return { texture: s, framebuffer: o, width: e, height: i };
}
function ue(t, e, i) {
  const n = t.createTexture(), s = t.createFramebuffer();
  if (!n || !s)
    throw new Error("Failed to allocate byte framebuffer");
  t.bindTexture(t.TEXTURE_2D, n), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MIN_FILTER, t.LINEAR), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_MAG_FILTER, t.LINEAR), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_S, t.CLAMP_TO_EDGE), t.texParameteri(t.TEXTURE_2D, t.TEXTURE_WRAP_T, t.CLAMP_TO_EDGE), t.texImage2D(
    t.TEXTURE_2D,
    0,
    t.RGBA,
    e,
    i,
    0,
    t.RGBA,
    t.UNSIGNED_BYTE,
    null
  ), t.bindFramebuffer(t.FRAMEBUFFER, s), t.framebufferTexture2D(
    t.FRAMEBUFFER,
    t.COLOR_ATTACHMENT0,
    t.TEXTURE_2D,
    n,
    0
  );
  const o = t.checkFramebufferStatus(t.FRAMEBUFFER);
  if (t.bindFramebuffer(t.FRAMEBUFFER, null), t.bindTexture(t.TEXTURE_2D, null), o !== t.FRAMEBUFFER_COMPLETE)
    throw t.deleteTexture(n), t.deleteFramebuffer(s), new Error(`Incomplete byte framebuffer (${o})`);
  return { texture: n, framebuffer: s, width: e, height: i };
}
function Je(t, e, i, n) {
  const s = W(t, e, i, n);
  let o;
  try {
    o = W(t, e, i, n);
  } catch (a) {
    throw E(t, s), a;
  }
  const r = {
    read: s,
    write: o,
    swap: () => {
      const a = r.read;
      r.read = r.write, r.write = a;
    }
  };
  return r;
}
function E(t, e) {
  t.deleteTexture(e.texture), t.deleteFramebuffer(e.framebuffer);
}
function j(t, e) {
  E(t, e.read), E(t, e.write);
}
function ve(t, e, i, n) {
  e ? (t.bindFramebuffer(t.FRAMEBUFFER, e.framebuffer), t.viewport(0, 0, e.width, e.height)) : (t.bindFramebuffer(t.FRAMEBUFFER, null), t.viewport(0, 0, i, n));
}
function Z(t, e) {
  return e > 1 ? {
    width: Math.max(8, Math.round(t * e)),
    height: Math.max(8, t)
  } : {
    width: Math.max(8, t),
    height: Math.max(8, Math.round(t / Math.max(e, 1e-4)))
  };
}
function g(t, e) {
  return t.uniforms[e] ?? t.uniforms[`${e}[0]`];
}
function X(t, e, i, n) {
  const s = g(e, i);
  s && t.uniform1f(s, n);
}
function q(t, e, i, n, s, o, r, a = null, c) {
  const u = ke((c ?? O(n, 0)).slots);
  t.useProgram(e.program), ve(t, a, s, o), t.activeTexture(t.TEXTURE0), t.bindTexture(t.TEXTURE_2D, i.texture);
  const l = g(e, "uDye");
  l && t.uniform1i(l, 0);
  const f = new Float32Array(12), h = new Float32Array(4), y = new Float32Array(4), M = new Float32Array(4), D = new Float32Array(4), S = new Float32Array(4);
  for (let v = 0; v < 4; v += 1) {
    const p = u[v];
    f[v * 3] = p?.albedo[0] ?? 0, f[v * 3 + 1] = p?.albedo[1] ?? 0, f[v * 3 + 2] = p?.albedo[2] ?? 0, h[v] = p?.roughness ?? 0.5, y[v] = p?.metallic ?? 0, M[v] = p?.sheen ?? 0, D[v] = p?.glow ?? 0, S[v] = p?.enabled ? 1 : 0;
  }
  const R = g(e, "uAlbedo");
  R && t.uniform3fv(R, f);
  const U = g(e, "uRoughness");
  U && t.uniform1fv(U, h);
  const B = g(e, "uMetallic");
  B && t.uniform1fv(B, y);
  const z = g(e, "uSheen");
  z && t.uniform1fv(z, M);
  const P = g(e, "uGlow");
  P && t.uniform1fv(P, D);
  const L = g(e, "uEnabled");
  L && t.uniform1fv(L, S);
  const I = g(e, "uDyeRes");
  I && t.uniform2f(I, i.width, i.height), X(t, e, "uManualBilinear", r ? 1 : 0), X(t, e, "uContrast", n.contrast), X(t, e, "uVideoReveal", n.videoReveal), X(
    t,
    e,
    "uBackgroundMode",
    n.backgroundMode === "transparent" ? 3 : n.backgroundMode === "solid" ? 1 : n.backgroundMode === "gradient" ? 2 : 0
  );
  for (const [v, p] of [
    ["uBackgroundA", n.backgroundColor],
    ["uBackgroundB", n.backgroundColorB]
  ]) {
    const te = g(e, v);
    te && t.uniform3fv(te, J(p));
  }
  t.drawArrays(t.TRIANGLES, 0, 3);
}
const d = {
  RGBA: 6408,
  RGBA16F: 34842,
  RGBA32F: 34836,
  HALF_FLOAT: 5131,
  FLOAT: 5126,
  LINEAR: 9729,
  NEAREST: 9728
};
function Qe(t) {
  return {
    webgl2: !0,
    colorBufferFloat: t.getExtension("EXT_color_buffer_float") !== null,
    colorBufferHalfFloat: t.getExtension("EXT_color_buffer_half_float") !== null,
    textureFloatLinear: t.getExtension("OES_texture_float_linear") !== null,
    // RGBA16F filtering is part of the WebGL2 format path. The extension
    // object is a WebGL1 capability check and is not required here.
    textureHalfFloatLinear: !0
  };
}
function et(t) {
  return t.colorBufferFloat || t.colorBufferHalfFloat ? {
    ok: !0,
    format: {
      internalFormat: d.RGBA16F,
      format: d.RGBA,
      type: d.HALF_FLOAT,
      filter: t.textureHalfFloatLinear ? d.LINEAR : d.NEAREST,
      precision: "half",
      manualBilinear: !1
    }
  } : t.colorBufferFloat ? {
    ok: !0,
    format: {
      internalFormat: d.RGBA32F,
      format: d.RGBA,
      type: d.FLOAT,
      filter: t.textureFloatLinear ? d.LINEAR : d.NEAREST,
      precision: "float",
      manualBilinear: !t.textureFloatLinear
    }
  } : {
    ok: !1,
    reason: "This GPU cannot render to floating-point textures (need EXT_color_buffer_float or EXT_color_buffer_half_float)."
  };
}
const tt = `float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * valueNoise(p);
    p = p * 2.03 + vec2(0.17, -0.31);
    a *= 0.5;
  }
  return v;
}

vec2 marbleDomain(vec2 uv, float aspect, float zoom) {
  vec2 p = vec2(uv.x * aspect, uv.y) * zoom + vec2(0.18, 0.34);
  return vec2(p.x + p.y * 0.55, p.y - p.x * 0.22);
}

float marbleField(vec2 uv, float aspect, float zoom) {
  vec2 p = marbleDomain(uv, aspect, zoom);
  vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
  vec2 r = vec2(
    fbm(p + 1.15 * q + vec2(1.7, 9.2)),
    fbm(p + 1.15 * q + vec2(8.3, 2.8))
  );
  return fbm(p + 1.25 * r);
}
`, K = `const float NOISE_DRIVE = 8.0;
const int NOISE_PERLIN = 0;
const int NOISE_SIMPLEX = 1;
const int NOISE_VALUE = 2;
const int NOISE_WORLEY = 3;

vec3 fade3(vec3 t) {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 hash33(vec3 p) {
  p = vec3(
    hash13(p),
    hash13(p + vec3(17.1, 9.3, 3.7)),
    hash13(p + vec3(5.2, 21.4, 11.8))
  );
  return p;
}

vec3 perlinGrad3(vec3 cell) {
  float n = hash13(cell);
  float a = n * 6.28318530718;
  float b = fract(n * 17.0) * 6.28318530718;
  return vec3(sin(a) * cos(b), sin(a) * sin(b), cos(a));
}

float perlin3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = fade3(f);
  float n000 = dot(perlinGrad3(i), f);
  float n100 = dot(perlinGrad3(i + vec3(1.0, 0.0, 0.0)), f - vec3(1.0, 0.0, 0.0));
  float n010 = dot(perlinGrad3(i + vec3(0.0, 1.0, 0.0)), f - vec3(0.0, 1.0, 0.0));
  float n110 = dot(perlinGrad3(i + vec3(1.0, 1.0, 0.0)), f - vec3(1.0, 1.0, 0.0));
  float n001 = dot(perlinGrad3(i + vec3(0.0, 0.0, 1.0)), f - vec3(0.0, 0.0, 1.0));
  float n101 = dot(perlinGrad3(i + vec3(1.0, 0.0, 1.0)), f - vec3(1.0, 0.0, 1.0));
  float n011 = dot(perlinGrad3(i + vec3(0.0, 1.0, 1.0)), f - vec3(0.0, 1.0, 1.0));
  float n111 = dot(perlinGrad3(i + vec3(1.0, 1.0, 1.0)), f - vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
}

float valueNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = fade3(f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  float n = mix(
    mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
    mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
    u.z
  );
  return n * 2.0 - 1.0;
}

vec4 permute4(vec4 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float simplex3(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod(i, 289.0);
  vec4 p = permute4(permute4(permute4(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
    + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 1.0 / 7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = inversesqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float worley3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float minDist = 1.0;
  for (int z = -1; z <= 1; z += 1) {
    for (int y = -1; y <= 1; y += 1) {
      for (int x = -1; x <= 1; x += 1) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 o = hash33(i + g);
        vec3 r = g + o - f;
        minDist = min(minDist, dot(r, r));
      }
    }
  }
  return 1.0 - clamp(sqrt(minDist), 0.0, 1.0) * 2.0;
}

float fieldNoise3(vec3 p, int noiseType) {
  if (noiseType == NOISE_SIMPLEX) {
    return simplex3(p);
  }
  if (noiseType == NOISE_VALUE) {
    return valueNoise3(p);
  }
  if (noiseType == NOISE_WORLEY) {
    return worley3(p);
  }
  return perlin3(p);
}

vec2 fieldCurl3(vec3 p, int noiseType) {
  float e = 0.05;
  float nL = fieldNoise3(p - vec3(e, 0.0, 0.0), noiseType);
  float nR = fieldNoise3(p + vec3(e, 0.0, 0.0), noiseType);
  float nB = fieldNoise3(p - vec3(0.0, e, 0.0), noiseType);
  float nT = fieldNoise3(p + vec3(0.0, e, 0.0), noiseType);
  return vec2(nT - nB, nL - nR) / (2.0 * e);
}

vec2 composerCurl(vec2 uv, float aspect, float t, float scale, float zoom, float broad, float medium, float fine, int noiseType) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * scale / max(zoom, 0.05);
  return broad * fieldCurl3(vec3(p * 0.7, t * 0.22), noiseType) +
    medium * fieldCurl3(vec3(p * 2.2 + 17.0, t * 0.55), noiseType) +
    fine * fieldCurl3(vec3(p * 6.5 + 31.0, t * 1.1), noiseType);
}

float composerPotential(vec2 uv, float aspect, float t, float scale, float zoom, float broad, float medium, float fine, int noiseType) {
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * scale / max(zoom, 0.05);
  return broad * fieldNoise3(vec3(p * 0.7, t * 0.22), noiseType) +
    medium * fieldNoise3(vec3(p * 2.2 + 17.0, t * 0.55), noiseType) +
    fine * fieldNoise3(vec3(p * 6.5 + 31.0, t * 1.1), noiseType);
}

float dyeMixT(float n) {
  return smoothstep(-0.55, 0.55, n);
}
`, it = `#version 300 es
precision highp float;

layout(location = 0) in vec2 aPosition;
out vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`, nt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTarget;
uniform float uAspect;
uniform vec4 uColor;
uniform vec2 uPoint;
uniform float uRadius;

void main() {
  vec4 base = texture(uTarget, vUv);
  vec2 p = vUv - uPoint;
  p.x *= uAspect;
  float splat = exp(-dot(p, p) / max(uRadius, 1e-6));
  fragColor = base + uColor * splat;
}
`, st = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform vec2 uTexelSize;

void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).y;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).y;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).x;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).x;
  float curl = R - L - T + B;
  fragColor = vec4(curl, 0.0, 0.0, 1.0);
}
`, ot = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform sampler2D uCurl;
uniform vec2 uTexelSize;
uniform float uVorticity;
uniform float uDt;

void main() {
  float L = texture(uCurl, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uCurl, vUv + vec2(uTexelSize.x, 0.0)).x;
  float B = texture(uCurl, vUv - vec2(0.0, uTexelSize.y)).x;
  float T = texture(uCurl, vUv + vec2(0.0, uTexelSize.y)).x;
  float C = texture(uCurl, vUv).x;

  vec2 eta = vec2(abs(R) - abs(L), abs(T) - abs(B));
  vec2 N = eta / (length(eta) + 1e-5);
  vec2 force = uVorticity * vec2(N.y * C, -N.x * C);

  vec2 vel = texture(uVelocity, vUv).xy;
  vel += force * uDt;
  fragColor = vec4(vel, 0.0, 1.0);
}
`, rt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform vec2 uTexelSize;

void main() {
  float L = texture(uVelocity, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uVelocity, vUv + vec2(uTexelSize.x, 0.0)).x;
  float B = texture(uVelocity, vUv - vec2(0.0, uTexelSize.y)).y;
  float T = texture(uVelocity, vUv + vec2(0.0, uTexelSize.y)).y;
  float div = 0.5 * (R - L + T - B);
  fragColor = vec4(div, 0.0, 0.0, 1.0);
}
`, at = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec4 uValue;

void main() {
  fragColor = uValue;
}
`, ct = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPressure;
uniform sampler2D uDivergence;
uniform vec2 uTexelSize;

void main() {
  float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  float D = texture(uDivergence, vUv).x;
  float pressure = (L + R + B + T - D) * 0.25;
  fragColor = vec4(pressure, 0.0, 0.0, 1.0);
}
`, lt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform vec2 uTexelSize;

void main() {
  float L = texture(uPressure, vUv - vec2(uTexelSize.x, 0.0)).x;
  float R = texture(uPressure, vUv + vec2(uTexelSize.x, 0.0)).x;
  float B = texture(uPressure, vUv - vec2(0.0, uTexelSize.y)).x;
  float T = texture(uPressure, vUv + vec2(0.0, uTexelSize.y)).x;
  vec2 vel = texture(uVelocity, vUv).xy;
  vel -= 0.5 * vec2(R - L, T - B);
  fragColor = vec4(vel, 0.0, 1.0);
}
`, ut = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSource;
uniform sampler2D uVelocity;
uniform vec2 uInvSimSize;
uniform vec2 uSourceRes;
uniform float uDt;
uniform float uDecay;
uniform float uManualBilinear;

vec4 sampleManual(sampler2D tex, vec2 uv, vec2 res) {
  vec2 st = uv * res - 0.5;
  vec2 iuv = floor(st);
  vec2 fuv = fract(st);
  vec2 a = (iuv + vec2(0.5, 0.5)) / res;
  vec2 px = vec2(1.0 / res.x, 0.0);
  vec2 py = vec2(0.0, 1.0 / res.y);
  vec4 s00 = texture(tex, a);
  vec4 s10 = texture(tex, a + px);
  vec4 s01 = texture(tex, a + py);
  vec4 s11 = texture(tex, a + px + py);
  return mix(mix(s00, s10, fuv.x), mix(s01, s11, fuv.x), fuv.y);
}

void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 coord = clamp(vUv - uDt * vel * uInvSimSize, uInvSimSize, 1.0 - uInvSimSize);
  vec4 sampled = uManualBilinear > 0.5
    ? sampleManual(uSource, coord, uSourceRes)
    : texture(uSource, coord);
  fragColor = sampled * uDecay;
}
`, ht = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uAspect;
uniform float uZoom;
uniform vec3 uCrimson;
uniform vec3 uCharcoal;

// #include noise

void main() {
  float n = marbleField(vUv, uAspect, uZoom);
  vec2 p = marbleDomain(vUv, uAspect, uZoom);
  vec2 q = vec2(fbm(p * 1.6), fbm(p * 1.6 + vec2(5.2, 1.3)));
  float veins = 1.0 - abs(sin(n * 4.2 + q.x * 2.4));
  veins = pow(clamp(veins, 0.0, 1.0), 14.0);
  float body = smoothstep(0.46, 0.54, n);
  body = body * body * (3.0 - 2.0 * body);
  vec3 color = mix(uCharcoal, uCrimson, body);
  color = mix(color, uCrimson, veins);
  fragColor = vec4(color, 1.0);
}
`, ft = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform float uAspect;
uniform float uScale;
uniform float uBroad;
uniform float uMedium;
uniform float uFine;
uniform float uNoiseScale;
uniform float uZoom;
uniform int uNoiseType;

// #include perlin

void main() {
  vec2 force = composerCurl(vUv, uAspect, 0.0, uNoiseScale, uZoom, uBroad, uMedium, uFine, uNoiseType);
  fragColor = vec4(force * uScale * NOISE_DRIVE, 0.0, 1.0);
}
`, mt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform float uAspect;
uniform float uTime;
uniform float uDt;
uniform float uStrength;
uniform float uBroad;
uniform float uMedium;
uniform float uFine;
uniform float uNoiseScale;
uniform float uZoom;
uniform int uNoiseType;

// #include perlin

void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 force = composerCurl(vUv, uAspect, uTime, uNoiseScale, uZoom, uBroad, uMedium, uFine, uNoiseType);
  vel += force * uStrength * NOISE_DRIVE * uDt;
  fragColor = vec4(vel, 0.0, 1.0);
}
`, vt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uDye;
uniform float uAspect;
uniform float uTime;
uniform float uNoiseScale;
uniform float uZoom;
uniform float uBroad;
uniform float uMedium;
uniform float uFine;
uniform float uInject;
uniform float uDt;
uniform int uNoiseType;
uniform int uEmitterCount;
uniform int uEmitterKind[8];
uniform int uEmitterMaterial[8];
uniform float uEmitterRate[8];
uniform vec2 uEmitterUv[8];
uniform float uEmitterRadius[8];
uniform float uEmitterNoiseOffset[8];

// #include perlin

void addChannel(inout vec4 conc, int mat, float amount) {
  if (mat == 0) {
    conc.r += amount;
  } else if (mat == 1) {
    conc.g += amount;
  } else if (mat == 2) {
    conc.b += amount;
  } else if (mat == 3) {
    conc.a += amount;
  }
}

void lerpChannel(inout vec4 conc, int mat, float target, float amount) {
  float a = clamp(amount, 0.0, 1.0);
  if (mat == 0) {
    conc.r = mix(conc.r, target, a);
  } else if (mat == 1) {
    conc.g = mix(conc.g, target, a);
  } else if (mat == 2) {
    conc.b = mix(conc.b, target, a);
  } else if (mat == 3) {
    conc.a = mix(conc.a, target, a);
  }
}

void main() {
  vec4 conc = max(texture(uDye, vUv), vec4(0.0));
  float n = composerPotential(vUv, uAspect, uTime, uNoiseScale, uZoom, uBroad, uMedium, uFine, uNoiseType);
  float t = dyeMixT(n);

  for (int i = 0; i < 8; i++) {
    if (i < uEmitterCount) {
      int kind = uEmitterKind[i];
      int mat = uEmitterMaterial[i];
      float rate = max(uEmitterRate[i], 0.0);
      if (kind == 0) {
        float mask = mix(t, 1.0 - t, clamp(uEmitterNoiseOffset[i], 0.0, 1.0));
        float approach = 1.0 - exp(-rate * uInject * max(uDt, 0.0));
        lerpChannel(conc, mat, mask, approach);
      } else {
        vec2 p = vUv - uEmitterUv[i];
        p.x *= uAspect;
        float splat = exp(-dot(p, p) / max(uEmitterRadius[i], 1e-6));
        addChannel(conc, mat, splat * rate * uInject * max(uDt, 0.0));
      }
    }
  }

  fragColor = max(conc, vec4(0.0));
}
`, dt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform sampler2D uDye;
uniform vec4 uViscosity;
uniform vec4 uEnabled;
uniform float uBaseDecay;
uniform float uDt;

void main() {
  vec4 vel = texture(uVelocity, vUv);
  vec4 conc = max(texture(uDye, vUv), vec4(0.0)) * uEnabled;
  float extra = dot(conc, uViscosity);
  float damp = exp(-(max(uBaseDecay, 0.0) + extra) * max(uDt, 0.0));
  fragColor = vec4(vel.xy * damp, vel.z, vel.w);
}
`, pt = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform float uAspect;
uniform float uDt;
uniform float uStrength;
uniform int uStationCount;
uniform vec2 uStationUv[8];
uniform float uStationHeading[8];
uniform float uStationSpeed[8];
uniform float uStationSpin[8];
uniform float uStationRadius[8];

const float TAU = 6.28318530718;

void main() {
  vec2 vel = texture(uVelocity, vUv).xy;
  vec2 streamNum = vec2(0.0);
  float streamDen = 0.0;
  vec2 vortex = vec2(0.0);

  for (int i = 0; i < 8; i++) {
    if (i < uStationCount) {
      vec2 delta = vUv - uStationUv[i];
      delta.x *= uAspect;
      float r2 = dot(delta, delta);
      float idw = 1.0 / max(r2, 1e-6);
      float angle = uStationHeading[i] * TAU;
      streamNum += vec2(cos(angle), sin(angle)) * uStationSpeed[i] * idw;
      streamDen += idw;
      float radius = max(uStationRadius[i], 1e-4);
      float envelope = exp(-r2 / (radius * radius));
      float swirl = uStationSpin[i] / (r2 + 4e-4);
      vortex += vec2(-delta.y, delta.x) * swirl * envelope;
    }
  }

  vec2 stream = streamDen > 0.0 ? streamNum / streamDen : vec2(0.0);
  vel += (stream + vortex) * uStrength * uDt;
  fragColor = vec4(vel, 0.0, 1.0);
}
`, xt = `#version 300 es\r
precision highp float;\r
\r
in vec2 vUv;\r
out vec4 fragColor;\r
\r
uniform sampler2D uDye;\r
uniform vec3 uAlbedo[4];\r
uniform float uRoughness[4];\r
uniform float uMetallic[4];\r
uniform float uSheen[4];\r
uniform float uGlow[4];\r
uniform float uEnabled[4];\r
uniform vec2 uDyeRes;\r
uniform float uManualBilinear;\r
uniform float uContrast;\r
uniform float uVideoReveal;\r
uniform float uBackgroundMode;\r
uniform vec3 uBackgroundA;\r
uniform vec3 uBackgroundB;\r
\r
vec4 sampleDye(vec2 uv) {\r
  if (uManualBilinear < 0.5) {\r
    return texture(uDye, uv);\r
  }\r
  vec2 st = uv * uDyeRes - 0.5;\r
  vec2 iuv = floor(st);\r
  vec2 fuv = fract(st);\r
  vec2 a = (iuv + vec2(0.5, 0.5)) / uDyeRes;\r
  vec2 px = vec2(1.0 / uDyeRes.x, 0.0);\r
  vec2 py = vec2(0.0, 1.0 / uDyeRes.y);\r
  vec4 s00 = texture(uDye, a);\r
  vec4 s10 = texture(uDye, a + px);\r
  vec4 s01 = texture(uDye, a + py);\r
  vec4 s11 = texture(uDye, a + px + py);\r
  return mix(mix(s00, s10, fuv.x), mix(s01, s11, fuv.x), fuv.y);\r
}\r
\r
vec4 gatedConc(vec4 raw) {\r
  return vec4(\r
    max(raw.r, 0.0) * uEnabled[0],\r
    max(raw.g, 0.0) * uEnabled[1],\r
    max(raw.b, 0.0) * uEnabled[2],\r
    max(raw.a, 0.0) * uEnabled[3]\r
  );\r
}\r
\r
float contrastPower() {\r
  float contrastT = clamp((uContrast - 0.4) / 2.6, 0.0, 1.0);\r
  return mix(1.0, 4.0, contrastT);\r
}\r
\r
void mixLooks(vec4 conc, out vec3 albedo, out float roughness, out float metallic, out float sheen, out float glow, out float height) {\r
  float power = contrastPower();\r
  vec4 weights = vec4(0.0);\r
  height = conc.r + conc.g + conc.b + conc.a;\r
  albedo = vec3(0.0);\r
  roughness = 0.5;\r
  metallic = 0.0;\r
  sheen = 0.0;\r
  glow = 0.0;\r
  if (height <= 1e-6) {\r
    return;\r
  }\r
  for (int i = 0; i < 4; i++) {\r
    float amount = conc[i];\r
    weights[i] = amount > 0.0 ? pow(amount, power) : 0.0;\r
  }\r
  float weightSum = max(weights.r + weights.g + weights.b + weights.a, 1e-6);\r
  roughness = 0.0;\r
  for (int i = 0; i < 4; i++) {\r
    float w = weights[i] / weightSum;\r
    albedo += uAlbedo[i] * w;\r
    roughness += uRoughness[i] * w;\r
    metallic += uMetallic[i] * w;\r
    sheen += uSheen[i] * w;\r
    glow += uGlow[i] * w;\r
  }\r
}\r
\r
void main() {\r
  vec2 texel = 1.0 / max(uDyeRes, vec2(1.0));\r
  vec4 conc = gatedConc(sampleDye(vUv));\r
  vec4 concX = gatedConc(sampleDye(vUv + vec2(texel.x, 0.0)));\r
  vec4 concY = gatedConc(sampleDye(vUv + vec2(0.0, texel.y)));\r
\r
  vec3 albedo;\r
  float roughness;\r
  float metallic;\r
  float sheenAmt;\r
  float glow;\r
  float height;\r
  mixLooks(conc, albedo, roughness, metallic, sheenAmt, glow, height);\r
\r
  float heightX = concX.r + concX.g + concX.b + concX.a;\r
  float heightY = concY.r + concY.g + concY.b + concY.a;\r
  vec3 normal = normalize(vec3((height - heightX) * 4.0, (height - heightY) * 4.0, 1.0));\r
\r
  vec3 lightDir = normalize(vec3(0.35, 0.6, 0.85));\r
  vec3 viewDir = vec3(0.0, 0.0, 1.0);\r
  vec3 halfDir = normalize(lightDir + viewDir);\r
  float nDotL = max(dot(normal, lightDir), 0.0);\r
  float nDotH = max(dot(normal, halfDir), 0.0);\r
  float nDotV = max(dot(normal, viewDir), 0.0);\r
  float specPower = mix(8.0, 128.0, 1.0 - clamp(roughness, 0.0, 1.0));\r
  float spec = pow(nDotH, specPower) * mix(0.04, 1.0, clamp(metallic, 0.0, 1.0)) * nDotL;\r
  float fresnel = pow(1.0 - nDotV, 5.0);\r
  float diffuse = 0.18 + 0.82 * nDotL;\r
  vec3 sheenCol = albedo * sheenAmt * fresnel;\r
  vec3 emissive = albedo * glow * 0.55;\r
  float overshoot = max(height - 1.0, 0.0);\r
  float bloom = (1.0 - exp(-overshoot * 1.85)) * glow;\r
\r
  vec3 color = albedo * diffuse + vec3(spec) + sheenCol + emissive + albedo * bloom * 0.45;\r
  float reveal = clamp(uVideoReveal, 0.0, 1.0);\r
  float coverage = smoothstep(0.02, 0.28, height);\r
  if (uBackgroundMode > 2.5) {\r
    fragColor = vec4(clamp(color, 0.0, 1.0), coverage);\r
  } else if (uBackgroundMode > 0.5) {\r
    float t = uBackgroundMode > 1.5 ? clamp((vUv.x + 1.0 - vUv.y) * 0.5, 0.0, 1.0) : 0.0;\r
    vec3 background = mix(uBackgroundA, uBackgroundB, t);\r
    fragColor = vec4(mix(background, clamp(color, 0.0, 1.0), coverage), 1.0);\r
  } else {\r
    // Video mode exposes the host layer through empty pigment.\r
    float alpha = mix(1.0, coverage, reveal);\r
    fragColor = vec4(clamp(color, 0.0, 1.0), alpha);\r
  }\r
}\r
`, yt = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uSource;
uniform vec2 uSourceRes;
uniform vec4 uScale;

vec4 cell(ivec2 p) {
  return texelFetch(uSource, clamp(p, ivec2(0), ivec2(uSourceRes) - 1), 0);
}
void main() {
  vec2 p = vUv * uSourceRes - .5;
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  // Manual bilinear works for both half/float targets without float-linear extensions.
  fragColor = mix(mix(cell(i), cell(i + ivec2(1,0)), f.x),
                  mix(cell(i + ivec2(0,1)), cell(i + ivec2(1,1)), f.x), f.y) * uScale;
}
`;
function k(t, e, i) {
  return t.includes(e) ? t.replace(e, i) : t;
}
const m = {
  vert: it,
  splat: nt,
  curl: st,
  vorticity: ot,
  divergence: rt,
  clear: at,
  jacobi: ct,
  gradientSubtract: lt,
  advection: ut,
  marbleSeed: k(ht, "// #include noise", tt),
  marbleVelocity: k(
    ft,
    "// #include perlin",
    K
  ),
  curlNoiseForce: k(
    mt,
    "// #include perlin",
    K
  ),
  perlinDye: k(vt, "// #include perlin", K),
  viscosityWeight: dt,
  windForce: pt,
  display: xt,
  resample: yt
};
function gt(t) {
  const e = (i, n) => {
    const s = Ze(t, m.vert, i, n);
    return { program: s, uniforms: qe(t, s) };
  };
  return {
    splat: e(m.splat, "splat"),
    curl: e(m.curl, "curl"),
    vorticity: e(m.vorticity, "vorticity"),
    divergence: e(m.divergence, "divergence"),
    clear: e(m.clear, "clear"),
    jacobi: e(m.jacobi, "jacobi"),
    gradientSubtract: e(m.gradientSubtract, "gradientSubtract"),
    advection: e(m.advection, "advection"),
    marbleSeed: e(m.marbleSeed, "marbleSeed"),
    marbleVelocity: e(m.marbleVelocity, "marbleVelocity"),
    curlNoiseForce: e(m.curlNoiseForce, "curlNoiseForce"),
    perlinDye: e(m.perlinDye, "perlinDye"),
    viscosityWeight: e(m.viscosityWeight, "viscosityWeight"),
    windForce: e(m.windForce, "windForce"),
    display: e(m.display, "display"),
    resample: e(m.resample, "resample")
  };
}
function bt(t, e) {
  for (const i of Object.values(e))
    t.deleteProgram(i.program);
}
class ee {
  constructor(e, i, n, s, o, r = !0) {
    this.gl = e, this.passes = i, this.format = n, this.config = s, this.simSize = Z(s.simResolution, o), this.dyeSize = Z(s.dyeResolution, o);
    const a = [], c = () => {
      const l = W(
        e,
        this.simSize.width,
        this.simSize.height,
        n
      );
      return a.push(l), l;
    }, u = (l) => {
      const f = Je(e, l.width, l.height, n);
      return a.push(f.read, f.write), f;
    };
    try {
      this.velocity = u(this.simSize), this.pressure = u(this.simSize), this.divergence = c(), this.curl = c(), this.dye = u(this.dyeSize), this.liveNoiseTime = s.noiseTime, this.liveNoiseScale = s.noiseScale, r && this.seed();
    } catch (l) {
      throw a.forEach((f) => E(e, f)), l;
    }
  }
  gl;
  passes;
  format;
  config;
  velocity;
  dye;
  pressure;
  divergence;
  curl;
  simSize;
  dyeSize;
  liveNoiseTime = 0;
  liveNoiseScale = 1;
  setLiveMotion(e) {
    this.liveNoiseTime = e.noiseTime, this.liveNoiseScale = e.noiseScale;
  }
  get dyeRead() {
    return this.dye.read;
  }
  /** Carry the current composition into a new grid without seeding or warmup. */
  resample(e) {
    const i = new ee(
      this.gl,
      this.passes,
      this.format,
      this.config,
      e,
      !1
    );
    try {
      const n = this.passes.resample, s = (o, r, a, c) => {
        this.use(n), this.bindField(n, "uSource", o.texture, 0), this.set2f(n, "uSourceRes", o.width, o.height), this.set4f(n, "uScale", a, c, 1, 1), this.drawTo(r, { width: r.width, height: r.height });
      };
      return s(this.dye.read, i.dye.read, 1, 1), s(
        this.velocity.read,
        i.velocity.read,
        i.simSize.width / this.simSize.width,
        i.simSize.height / this.simSize.height
      ), i.project(), i;
    } catch (n) {
      throw i.dispose(), n;
    }
  }
  get gridSizes() {
    return {
      simWidth: this.simSize.width,
      simHeight: this.simSize.height,
      dyeWidth: this.dyeSize.width,
      dyeHeight: this.dyeSize.height
    };
  }
  get aspect() {
    return this.simSize.width / this.simSize.height;
  }
  matchesAspect(e) {
    const i = Z(this.config.simResolution, e);
    return i.width === this.simSize.width && i.height === this.simSize.height;
  }
  step(e, i, n) {
    const s = this.gl, o = Math.max(0, e), r = o * Math.max(0, this.liveNoiseTime);
    n && this.splatPointer(n), r > 0 && (this.applyComposer(r, i), this.applyWind(r), this.applyInject(i, this.config.dyeInject, o), this.applyVorticity(r), this.applyViscosity(r), this.advect(this.velocity, this.velocity, 1, r), this.project(), this.advect(
      this.dye,
      this.velocity,
      Se(this.config.dyeDecay, r),
      r
    )), s.bindFramebuffer(s.FRAMEBUFFER, null);
  }
  warmup(e, i = 1 / 60) {
    const n = Math.max(0, Math.round(this.config.warmupSteps));
    let s = e;
    for (let o = 0; o < n; o += 1) {
      const r = G(this.config, s);
      this.setLiveMotion(r), s += i * r.noiseTime, this.step(i, s, null);
    }
    return s;
  }
  dispose() {
    const e = this.gl;
    j(e, this.velocity), j(e, this.dye), j(e, this.pressure), E(e, this.divergence), E(e, this.curl);
  }
  seed() {
    this.applyInject(0, 1, 1 / 60), this.copyDouble(this.dye);
    const e = this.passes.marbleVelocity;
    this.use(e), this.set1f(e, "uAspect", this.aspect), this.set1f(e, "uScale", this.config.seedVelocityScale), this.set1f(e, "uBroad", this.config.composerBroad), this.set1f(e, "uMedium", this.config.composerMedium), this.set1f(e, "uFine", this.config.composerFine), this.set1f(e, "uNoiseScale", this.config.noiseScale), this.set1f(e, "uZoom", this.config.viewZoom), this.set1i(e, "uNoiseType", H(this.config.noiseType)), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap(), this.copyDouble(this.velocity);
  }
  splatPointer(e) {
    const i = e.delta[0] * this.config.splatForce * this.simSize.width, n = e.delta[1] * this.config.splatForce * this.simSize.height;
    this.splat(
      this.velocity,
      e.uv,
      [i, n, 0, 0],
      this.config.splatRadius
    );
    for (const s of this.config.emitters) {
      if (!s.enabled || s.kind !== "pointer" || !this.config.materials.find(
        (c) => c.id === s.materialId
      )?.enabled)
        continue;
      const r = ie(s.materialId, this.config.materials);
      if (r < 0 || r >= Y)
        continue;
      const a = [0, 0, 0, 0];
      a[r] = s.rate, this.splat(this.dye, e.uv, a, s.radius);
    }
  }
  splat(e, i, n, s) {
    const o = this.passes.splat;
    this.use(o), this.gl.activeTexture(this.gl.TEXTURE0), this.gl.bindTexture(this.gl.TEXTURE_2D, e.read.texture), this.gl.uniform1i(o.uniforms.uTarget, 0), this.gl.uniform1f(o.uniforms.uAspect, this.aspect), this.set4f(o, "uColor", n[0], n[1], n[2], n[3]), this.gl.uniform2f(o.uniforms.uPoint, i[0], i[1]), this.gl.uniform1f(o.uniforms.uRadius, s), this.drawTo(e.write, {
      width: e.write.width,
      height: e.write.height
    }), e.swap();
  }
  applyInject(e, i, n) {
    const s = this.packInjectEmitters(), o = this.passes.perlinDye;
    this.use(o), this.bindField(o, "uDye", this.dye.read.texture, 0), this.set1f(o, "uAspect", this.aspect), this.set1f(o, "uTime", e), this.set1f(o, "uNoiseScale", this.liveNoiseScale), this.set1f(o, "uZoom", this.config.viewZoom), this.set1f(o, "uBroad", this.config.composerBroad), this.set1f(o, "uMedium", this.config.composerMedium), this.set1f(o, "uFine", this.config.composerFine), this.set1f(o, "uInject", i), this.set1f(o, "uDt", Math.max(0, n)), this.set1i(o, "uNoiseType", H(this.config.noiseType)), this.set1i(o, "uEmitterCount", s.count), this.set1iv(o, "uEmitterKind", s.kind), this.set1iv(o, "uEmitterMaterial", s.material), this.set1fv(o, "uEmitterRate", s.rate), this.set2fv(o, "uEmitterUv", s.uv), this.set1fv(o, "uEmitterRadius", s.radius), this.set1fv(o, "uEmitterNoiseOffset", s.noiseOffset), this.drawTo(this.dye.write, this.dyeSize), this.dye.swap();
  }
  packInjectEmitters() {
    const e = new Int32Array(A), i = new Int32Array(A), n = new Float32Array(A), s = new Float32Array(A * 2), o = new Float32Array(A), r = new Float32Array(A);
    let a = 0;
    for (const c of this.config.emitters) {
      if (a >= A || !c.enabled || c.kind !== "field" && c.kind !== "point" || !this.config.materials.find(
        (f) => f.id === c.materialId
      )?.enabled)
        continue;
      const l = ie(c.materialId, this.config.materials);
      l < 0 || l >= Y || (e[a] = c.kind === "field" ? 0 : 1, i[a] = l, n[a] = c.rate, s[a * 2] = c.uvX, s[a * 2 + 1] = c.uvY, o[a] = c.radius, r[a] = c.noiseOffset, a += 1);
    }
    return { count: a, kind: e, material: i, rate: n, uv: s, radius: o, noiseOffset: r };
  }
  applyViscosity(e) {
    const i = this.passes.viscosityWeight;
    this.use(i), this.bindField(i, "uVelocity", this.velocity.read.texture, 0), this.bindField(i, "uDye", this.dye.read.texture, 1);
    const n = [0, 0, 0, 0], s = [0, 0, 0, 0];
    for (let o = 0; o < Y; o += 1) {
      const r = this.config.materials[o];
      r && (n[o] = r.viscosity, s[o] = r.enabled ? 1 : 0);
    }
    this.set4f(i, "uViscosity", n[0], n[1], n[2], n[3]), this.set4f(
      i,
      "uEnabled",
      s[0],
      s[1],
      s[2],
      s[3]
    ), this.set1f(i, "uBaseDecay", this.config.velocityDecay), this.set1f(i, "uDt", e), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap();
  }
  applyComposer(e, i) {
    const n = this.passes.curlNoiseForce;
    this.use(n), this.bindField(n, "uVelocity", this.velocity.read.texture, 0), this.set1f(n, "uAspect", this.aspect), this.set1f(n, "uTime", i), this.set1f(n, "uDt", e), this.set1f(n, "uStrength", this.config.composerStrength), this.set1f(n, "uBroad", this.config.composerBroad), this.set1f(n, "uMedium", this.config.composerMedium), this.set1f(n, "uFine", this.config.composerFine), this.set1f(n, "uNoiseScale", this.liveNoiseScale), this.set1f(n, "uZoom", this.config.viewZoom), this.set1i(n, "uNoiseType", H(this.config.noiseType)), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap();
  }
  applyWind(e) {
    const i = this.packWindStations();
    if (i.count === 0 || this.config.windStrength <= 0)
      return;
    const n = this.passes.windForce;
    this.use(n), this.bindField(n, "uVelocity", this.velocity.read.texture, 0), this.set1f(n, "uAspect", this.aspect), this.set1f(n, "uDt", e), this.set1f(n, "uStrength", this.config.windStrength), this.set1i(n, "uStationCount", i.count), this.set2fv(n, "uStationUv", i.uv), this.set1fv(n, "uStationHeading", i.heading), this.set1fv(n, "uStationSpeed", i.speed), this.set1fv(n, "uStationSpin", i.spin), this.set1fv(n, "uStationRadius", i.radius), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap();
  }
  packWindStations() {
    const e = new Float32Array(C * 2), i = new Float32Array(C), n = new Float32Array(C), s = new Float32Array(C), o = new Float32Array(C);
    let r = 0;
    for (const a of this.config.windStations)
      r >= C || !a.enabled || (e[r * 2] = a.uvX, e[r * 2 + 1] = a.uvY, i[r] = a.heading, n[r] = a.speed, s[r] = a.spin, o[r] = a.radius, r += 1);
    return { count: r, uv: e, heading: i, speed: n, spin: s, radius: o };
  }
  applyVorticity(e) {
    const i = this.texelSize(), n = this.passes.curl;
    this.use(n), this.bindField(n, "uVelocity", this.velocity.read.texture, 0), this.gl.uniform2f(n.uniforms.uTexelSize, i[0], i[1]), this.drawTo(this.curl, this.simSize);
    const s = this.passes.vorticity;
    this.use(s), this.bindField(s, "uVelocity", this.velocity.read.texture, 0), this.bindField(s, "uCurl", this.curl.texture, 1), this.gl.uniform2f(s.uniforms.uTexelSize, i[0], i[1]), this.gl.uniform1f(s.uniforms.uVorticity, this.config.vorticity), this.gl.uniform1f(s.uniforms.uDt, e), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap();
  }
  project() {
    const e = this.texelSize(), i = this.passes.divergence;
    this.use(i), this.bindField(i, "uVelocity", this.velocity.read.texture, 0), this.gl.uniform2f(i.uniforms.uTexelSize, e[0], e[1]), this.drawTo(this.divergence, this.simSize);
    const n = this.passes.clear;
    this.use(n);
    const s = n.uniforms.uValue;
    s && this.gl.uniform4f(s, 0, 0, 0, 1), this.drawTo(this.pressure.write, this.simSize), this.pressure.swap();
    const o = this.passes.jacobi;
    this.use(o), this.gl.uniform2f(o.uniforms.uTexelSize, e[0], e[1]), this.bindField(o, "uDivergence", this.divergence.texture, 1);
    for (let a = 0; a < this.config.pressureIterations; a += 1)
      this.bindField(o, "uPressure", this.pressure.read.texture, 0), this.drawTo(this.pressure.write, this.simSize), this.pressure.swap();
    const r = this.passes.gradientSubtract;
    this.use(r), this.bindField(r, "uPressure", this.pressure.read.texture, 0), this.bindField(r, "uVelocity", this.velocity.read.texture, 1), this.gl.uniform2f(r.uniforms.uTexelSize, e[0], e[1]), this.drawTo(this.velocity.write, this.simSize), this.velocity.swap();
  }
  advect(e, i, n, s) {
    const o = this.passes.advection;
    this.use(o), this.bindField(o, "uSource", e.read.texture, 0), this.bindField(o, "uVelocity", i.read.texture, 1), this.set2f(
      o,
      "uInvSimSize",
      1 / this.simSize.width,
      1 / this.simSize.height
    ), this.set2f(o, "uSourceRes", e.read.width, e.read.height), this.set1f(o, "uDt", s), this.set1f(o, "uDecay", n), this.set1f(o, "uManualBilinear", this.format.manualBilinear ? 1 : 0), this.drawTo(e.write, {
      width: e.write.width,
      height: e.write.height
    }), e.swap();
  }
  copyDouble(e) {
    const i = this.passes.splat;
    this.use(i), this.bindField(i, "uTarget", e.read.texture, 0), this.set1f(i, "uAspect", this.aspect), this.set4f(i, "uColor", 0, 0, 0, 0), this.set2f(i, "uPoint", -10, -10), this.set1f(i, "uRadius", 1e-8), this.drawTo(e.write, {
      width: e.write.width,
      height: e.write.height
    });
  }
  texelSize() {
    return [1 / this.simSize.width, 1 / this.simSize.height];
  }
  use(e) {
    this.gl.useProgram(e.program);
  }
  loc(e, i) {
    return e.uniforms[i] ?? e.uniforms[`${i}[0]`];
  }
  bindField(e, i, n, s) {
    this.gl.activeTexture(this.gl.TEXTURE0 + s), this.gl.bindTexture(this.gl.TEXTURE_2D, n);
    const o = this.loc(e, i);
    o && this.gl.uniform1i(o, s);
  }
  set1f(e, i, n) {
    const s = this.loc(e, i);
    s && this.gl.uniform1f(s, n);
  }
  set1i(e, i, n) {
    const s = this.loc(e, i);
    s && this.gl.uniform1i(s, n);
  }
  set2f(e, i, n, s) {
    const o = this.loc(e, i);
    o && this.gl.uniform2f(o, n, s);
  }
  set4f(e, i, n, s, o, r) {
    const a = this.loc(e, i);
    a && this.gl.uniform4f(a, n, s, o, r);
  }
  set1iv(e, i, n) {
    const s = this.loc(e, i);
    s && this.gl.uniform1iv(s, n);
  }
  set1fv(e, i, n) {
    const s = this.loc(e, i);
    s && this.gl.uniform1fv(s, n);
  }
  set2fv(e, i, n) {
    const s = this.loc(e, i);
    s && this.gl.uniform2fv(s, n);
  }
  drawTo(e, i) {
    ve(this.gl, e, i.width, i.height), this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }
}
const Q = [
  { scale: 1, fps: 30, speed: 1, pixels: 524288 },
  { scale: 0.75, fps: 30, speed: 0.85, pixels: 294912 },
  { scale: 0.5, fps: 24, speed: 0.65, pixels: 131072 },
  { scale: 1 / 3, fps: 20, speed: 0.5, pixels: 65536 }
];
class he {
  level = 0;
  reason = "ECO initial budget";
  windowStart = null;
  lastChange = -1 / 0;
  overloaded = 0;
  comfortable = 0;
  samples = [];
  get budget() {
    return Q[this.level];
  }
  suspend() {
    this.windowStart = null, this.samples = [], this.overloaded = this.comfortable = 0;
  }
  observe(e, i, n) {
    if (![e, i, n].every(Number.isFinite) || i < 0 || n <= 0)
      return !1;
    if (this.windowStart === null)
      return this.windowStart = e, !1;
    if (this.samples.push({ work: i, pacing: n }), this.samples.length > 120 && this.samples.shift(), e - this.windowStart < 1e3) return !1;
    this.windowStart = e;
    const s = 1e3 / this.budget.fps, o = this.samples.map((c) => c.work).sort((c, u) => c - u), r = o[Math.floor((o.length - 1) * 0.9)], a = this.samples.filter((c) => c.pacing > s * 1.6).length / this.samples.length > 0.2;
    if (this.samples = [], this.overloaded = r > s * 0.7 || a ? this.overloaded + 1 : 0, this.comfortable = r < s * 0.4 && !a ? this.comfortable + 1 : 0, e - this.lastChange < 5e3) return !1;
    if (this.overloaded >= 2 && this.level < Q.length - 1)
      this.level++, this.reason = "ECO reduced resolution and speed after sustained overload";
    else if (this.comfortable >= 12 && this.level > 0)
      this.level--, this.reason = "ECO recovered one level after sustained headroom";
    else return !1;
    return this.lastChange = e, this.suspend(), !0;
  }
}
function St(t, e, i = 192) {
  const n = Q[e], s = Number.isFinite(i) ? Math.min(256, Math.max(64, i)) : 192;
  return {
    simResolution: Math.max(
      64,
      Math.round(Math.min(t.simResolution, s) * n.scale)
    ),
    dyeResolution: Math.max(
      128,
      Math.round(Math.min(t.dyeResolution, 384) * n.scale)
    ),
    pressureIterations: 20
  };
}
function Et(t, e, i) {
  const n = Math.min(1, Math.sqrt(i / Math.max(1, t * e)));
  return {
    pixelWidth: Math.max(1, Math.floor(t * n)),
    pixelHeight: Math.max(1, Math.floor(e * n))
  };
}
class x {
  constructor(e, i = Ee, n = {}) {
    this.options = n, n.eco && (this.eco = new he()), this.baseConfig = ne(_(i)), se(this.baseConfig), this.liveConfig = _(this.baseConfig), this.syncLive(0), this.gl = je(e), this.platform = new $e(e, {
      onResize: () => this.handleResize(),
      onVisibility: (s) => {
        s && !this.paused ? (this.lastMs = 0, this.loop()) : this.stopLoop();
      }
    }), this.pointer = new He(e), this.pointer.setEnabled(this.baseConfig.pointerEnabled), this.gl.disable(this.gl.DEPTH_TEST), this.gl.disable(this.gl.BLEND), this.vao = Ke(this.gl), this.passes = gt(this.gl), this.format = this.chooseFormat(), this.syncCanvas(), this.solver = this.createSolver(), this.bootSolver();
  }
  options;
  static FIXED_STEP = 1 / 60;
  static MAX_SIM_STEPS = 4;
  gl;
  platform;
  pointer;
  audio = new Ye();
  vao;
  passes;
  format;
  solver;
  baseConfig;
  liveConfig;
  raf = 0;
  lastMs = 0;
  elapsed = 0;
  disposed = !1;
  frameMs = 16.67;
  fpsEma = 60;
  paused = !1;
  manualSplat = null;
  simulationAccumulator = 0;
  eco = null;
  ecoPresented = 0;
  ecoLastDraw = 0;
  start() {
    this.resetPacing(), this.paused = !1, this.loop();
  }
  pause() {
    this.paused = !0, this.stopLoop();
  }
  resume() {
    this.disposed || (this.paused = !1, this.resetPacing(), this.loop());
  }
  inject(e) {
    this.disposed || (this.manualSplat = {
      uv: [e.uv[0], e.uv[1]],
      delta: [e.delta[0], e.delta[1]]
    });
  }
  getConfig() {
    return _(this.baseConfig);
  }
  /** Opt-in runtime policy; never rewrites the authored config. */
  setEcoMode(e) {
    if (this.disposed || e === !!this.eco) return;
    const i = this.eco;
    this.eco = e ? new he() : null, this.resetPacing(), this.syncLive(this.elapsed);
    try {
      this.resampleSolver();
    } catch (n) {
      throw this.eco = i, this.syncLive(this.elapsed), n;
    }
    this.syncCanvas(), this.draw(), this.options.onEcoChange?.(this.getEcoStatus());
  }
  getEcoStatus() {
    if (!this.eco) return null;
    const e = this.solver.gridSizes;
    return {
      quality: "eco",
      level: this.eco.level,
      targetFps: this.eco.budget.fps,
      simulationSpeed: this.eco.budget.speed,
      simulation: [e.simWidth, e.simHeight],
      pigment: [e.dyeWidth, e.dyeHeight],
      display: [this.platform.canvas.width, this.platform.canvas.height],
      reason: this.eco.reason
    };
  }
  getLiveConfig() {
    return _(this.liveConfig);
  }
  getElapsed() {
    return this.elapsed;
  }
  getAudioFrame() {
    return this.audio.getFrame();
  }
  getAudioSource() {
    return this.audio.getSource();
  }
  getAudioStatus() {
    return this.audio.getStatus();
  }
  setAudioSource(e) {
    return this.audio.setSource(e);
  }
  getPerfSample() {
    const e = this.solver.gridSizes;
    return {
      fps: this.fpsEma,
      frameMs: this.frameMs,
      simWidth: e.simWidth,
      simHeight: e.simHeight,
      dyeWidth: e.dyeWidth,
      dyeHeight: e.dyeHeight
    };
  }
  applyConfig(e) {
    return this.baseConfig = ne(we(this.baseConfig, e)), se(this.baseConfig), this.pointer.setEnabled(this.baseConfig.pointerEnabled), this.syncLive(this.elapsed), this.getConfig();
  }
  reseed() {
    if (this.disposed)
      return;
    const e = this.solver, i = this.elapsed;
    this.syncLive(this.elapsed);
    const n = this.createSolver();
    this.solver = n;
    try {
      this.bootSolver();
    } catch (s) {
      throw n.dispose(), this.solver = e, this.elapsed = i, this.syncLive(this.elapsed), this.draw(), s;
    }
    e.dispose();
  }
  /** Read the displayed field at a fixed size without capturing editor DOM. */
  captureFrame(e = 640, i = 400) {
    if (this.disposed) throw new Error("Cannot capture a disposed engine");
    const n = Math.max(1, Math.min(2048, Math.round(e))), s = Math.max(1, Math.min(2048, Math.round(i))), o = ue(this.gl, n, s), r = new Uint8Array(n * s * 4);
    try {
      this.gl.bindVertexArray(this.vao), this.syncLive(this.elapsed), q(
        this.gl,
        this.passes.display,
        this.solver.dyeRead,
        this.liveConfig,
        n,
        s,
        this.format.manualBilinear,
        o,
        O(this.liveConfig, this.elapsed)
      ), this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, o.framebuffer), this.gl.readPixels(
        0,
        0,
        n,
        s,
        this.gl.RGBA,
        this.gl.UNSIGNED_BYTE,
        r
      );
    } finally {
      this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null), E(this.gl, o);
    }
    const a = n * 4, c = new Uint8ClampedArray(r.length);
    for (let u = 0; u < s; u += 1) {
      const l = (s - u - 1) * a;
      c.set(r.subarray(l, l + a), u * a);
    }
    return new ImageData(c, n, s);
  }
  dispose() {
    this.disposed || (this.disposed = !0, this.stopLoop(), this.solver.dispose(), bt(this.gl, this.passes), this.gl.deleteVertexArray(this.vao), this.pointer.dispose(), this.audio.dispose(), this.platform.dispose());
  }
  syncLive(e) {
    Pe(
      this.liveConfig,
      Be(this.baseConfig, e, this.audio.getFrame())
    ), this.eco && Object.assign(this.liveConfig, St(this.baseConfig, this.eco.level, this.options.ecoSimulationResolution), {
      warmupSteps: Math.min(24, this.baseConfig.warmupSteps)
    });
  }
  chooseFormat() {
    const e = Qe(this.gl), i = et(e);
    if (!i.ok)
      throw new Error(i.reason);
    try {
      return this.probeFormat(i.format), i.format;
    } catch (n) {
      if (i.format.precision === "half" && e.colorBufferFloat) {
        const s = {
          internalFormat: d.RGBA32F,
          format: d.RGBA,
          type: d.FLOAT,
          filter: e.textureFloatLinear ? d.LINEAR : d.NEAREST,
          precision: "float",
          manualBilinear: !e.textureFloatLinear
        };
        return this.probeFormat(s), s;
      }
      throw n;
    }
  }
  probeFormat(e) {
    const i = W(this.gl, 8, 8, e);
    E(this.gl, i);
  }
  createSolver() {
    this.gl.bindVertexArray(this.vao);
    const e = this.platform.getSize();
    return new ee(
      this.gl,
      this.passes,
      this.format,
      this.liveConfig,
      e.aspect
    );
  }
  bootSolver() {
    this.gl.bindVertexArray(this.vao), this.syncLive(0), this.solver.setLiveMotion(G(this.liveConfig, 0)), this.elapsed = this.solver.warmup(0);
    const e = this.probeDyeStats();
    if (Ge(e)) {
      const i = `Dye probe failed after warmup: meanEnergy=${e.meanEnergy.toFixed(4)} filledFrac=${e.filledFrac.toFixed(4)}`;
      console.error(i, e);
    }
  }
  probeDyeStats() {
    const e = this.gl, i = 64, n = 64, s = ue(e, i, n), o = O(this.liveConfig, this.elapsed);
    q(
      e,
      this.passes.display,
      this.solver.dyeRead,
      this.liveConfig,
      i,
      n,
      this.format.manualBilinear,
      s,
      o
    ), e.bindFramebuffer(e.FRAMEBUFFER, s.framebuffer);
    const r = new Uint8Array(i * n * 4);
    return e.readPixels(0, 0, i, n, e.RGBA, e.UNSIGNED_BYTE, r), e.bindFramebuffer(e.FRAMEBUFFER, null), E(e, s), Oe(r);
  }
  syncCanvas() {
    const e = this.platform.getSize();
    this.platform.applyCanvasResolution(
      this.eco ? {
        ...e,
        ...Et(
          e.pixelWidth,
          e.pixelHeight,
          this.eco.budget.pixels
        )
      } : e
    );
  }
  handleResize() {
    if (this.disposed)
      return;
    this.resetPacing(), this.syncCanvas();
    const e = this.platform.getSize().aspect;
    this.solver.matchesAspect(e) || (this.eco ? (this.resampleSolver(), this.draw()) : this.reseed());
  }
  loop() {
    this.disposed || this.raf || !this.platform.visible || (this.raf = requestAnimationFrame(this.tick));
  }
  stopLoop() {
    this.resetPacing(), this.raf && (cancelAnimationFrame(this.raf), this.raf = 0);
  }
  tick = (e) => {
    this.raf = 0;
    try {
      if (this.disposed || this.paused || !this.platform.visible) return;
      if (this.eco) {
        this.tickEco(e);
        return;
      }
      const i = this.lastMs === 0 ? x.FIXED_STEP : Math.min(this.baseConfig.maxDt, (e - this.lastMs) / 1e3);
      this.frameMs = this.lastMs === 0 ? 16.67 : Math.max(0.01, e - this.lastMs);
      const n = 1e3 / this.frameMs;
      this.fpsEma = this.lastMs === 0 ? n : this.fpsEma * 0.9 + n * 0.1, this.lastMs = e, this.audio.sample(i), this.simulationAccumulator += i, this.gl.bindVertexArray(this.vao);
      let s = 0;
      for (; this.simulationAccumulator >= x.FIXED_STEP && s < x.MAX_SIM_STEPS; ) {
        this.syncLive(this.elapsed);
        const o = G(this.liveConfig, this.elapsed);
        this.elapsed += x.FIXED_STEP * o.noiseTime, this.solver.setLiveMotion(o);
        const r = s === 0 ? this.manualSplat ?? this.pointer.consume() : null;
        this.solver.step(x.FIXED_STEP, this.elapsed, r), this.simulationAccumulator -= x.FIXED_STEP, s += 1;
      }
      s > 0 && (this.manualSplat = null), this.simulationAccumulator > x.FIXED_STEP * x.MAX_SIM_STEPS && (this.simulationAccumulator = x.FIXED_STEP * x.MAX_SIM_STEPS), this.draw(), this.loop();
    } catch (i) {
      this.paused = !0, this.stopLoop();
      const n = i instanceof Error ? i : new Error(String(i));
      console.error("Fluid engine frame stopped", n), this.options.onError ? this.options.onError(n) : queueMicrotask(() => {
        throw n;
      });
    }
  };
  resetPacing() {
    this.lastMs = this.ecoPresented = this.ecoLastDraw = 0, this.simulationAccumulator = 0, this.eco?.suspend();
  }
  resampleSolver() {
    this.gl.bindVertexArray(this.vao);
    const e = this.solver.resample(this.platform.getSize().aspect);
    this.solver.dispose(), this.solver = e;
  }
  tickEco(e) {
    const i = this.eco, n = 1e3 / i.budget.fps;
    if (this.ecoPresented && e - this.ecoPresented < n - 0.5) {
      this.loop();
      return;
    }
    const s = this.ecoLastDraw ? e - this.ecoLastDraw : n;
    this.ecoPresented = this.ecoPresented ? e - (e - this.ecoPresented) % n : e, this.ecoLastDraw = e;
    const o = performance.now();
    this.frameMs = s, this.fpsEma = this.fpsEma * 0.9 + 1e3 / s * 0.1;
    const r = Math.min(
      s / 1e3,
      1 / i.budget.fps,
      this.baseConfig.maxDt
    ) * i.budget.speed;
    this.audio.sample(r), this.syncLive(this.elapsed);
    const a = G(this.liveConfig, this.elapsed);
    this.elapsed += r * a.noiseTime, this.gl.bindVertexArray(this.vao), this.solver.setLiveMotion(a), this.solver.step(
      r,
      this.elapsed,
      this.manualSplat ?? this.pointer.consume()
    ), this.manualSplat = null, this.draw();
    const c = i.level;
    if (i.observe(e, performance.now() - o, s)) {
      this.syncLive(this.elapsed);
      try {
        this.resampleSolver(), this.syncCanvas();
      } catch {
        i.level = c, i.reason = "ECO resize failed; retained current field", this.syncLive(this.elapsed);
      }
      this.resetPacing(), this.draw(), this.options.onEcoChange?.(this.getEcoStatus());
    }
    this.loop();
  }
  draw() {
    this.gl.bindVertexArray(this.vao), this.syncLive(this.elapsed);
    const e = O(this.liveConfig, this.elapsed);
    q(
      this.gl,
      this.passes.display,
      this.solver.dyeRead,
      this.liveConfig,
      this.platform.canvas.width,
      this.platform.canvas.height,
      this.format.manualBilinear,
      null,
      e
    ), this.gl.bindVertexArray(null);
  }
}
export {
  x as E,
  he as a,
  W as b,
  Ze as c,
  E as d,
  je as e,
  Ce as f,
  Le as g,
  Tt as h,
  it as v,
  Ae as w
};
