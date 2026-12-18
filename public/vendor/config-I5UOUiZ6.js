const Z = /^#?[0-9a-fA-F]{6}$/, J = "#050506";
function Ee(t) {
  if (!Z.test(t))
    throw new Error(`Expected a 6-digit hex color, got "${t}"`);
  const e = t.startsWith("#") ? t.slice(1) : t, i = Number.parseInt(e, 16);
  return [(i >> 16 & 255) / 255, (i >> 8 & 255) / 255, (i & 255) / 255];
}
const ee = /^[A-Za-z0-9_-]{11}$/, te = "https://www.youtube.com/watch?v=hKckckhpbYY";
function y(t) {
  if (!t)
    return;
  const e = t.split("?")[0]?.split("&")[0]?.trim() ?? "";
  return ee.test(e) ? e : void 0;
}
function ne(t) {
  const e = t.toLowerCase();
  return e === "youtu.be" || e === "youtube.com" || e === "www.youtube.com" || e === "m.youtube.com" || e === "music.youtube.com" || e === "www.youtube-nocookie.com" || e === "youtube-nocookie.com";
}
function ie(t) {
  if (typeof t != "string")
    return;
  const e = t.trim();
  if (!e)
    return;
  const i = y(e);
  if (i)
    return i;
  try {
    const n = new URL(e);
    if (!ne(n.hostname))
      return;
    if (n.hostname.toLowerCase() === "youtu.be")
      return y(n.pathname.split("/").filter(Boolean)[0]);
    const o = y(n.searchParams.get("v") ?? void 0);
    if (o)
      return o;
    const s = n.pathname.split("/").filter(Boolean), a = s.findIndex(
      (r) => r === "embed" || r === "shorts" || r === "live" || r === "v"
    );
    if (a >= 0)
      return y(s[a + 1]);
  } catch {
    return;
  }
}
function U(t) {
  const e = ie(t);
  return e ? `https://www.youtube.com/watch?v=${e}` : "";
}
function ke(t) {
  return `https://www.youtube-nocookie.com/embed/${t}`;
}
const F = ["perlin", "simplex", "value", "worley"], oe = ["field", "point", "pointer"], B = 4, N = 1, R = 8, w = 8, T = 8, X = 16, se = [
  "sine",
  "triangle",
  "saw",
  "square",
  "noise",
  "audioPulse",
  "audioSpectrum",
  "camera",
  "tilt"
], Ae = [
  "sine",
  "triangle",
  "saw",
  "square",
  "noise"
], Me = [
  "audioPulse",
  "audioSpectrum"
], Be = ["camera", "tilt"], p = "mat-crimson", M = "mat-charcoal", re = /^#[0-9A-Fa-f]{6}$/;
function Re(t) {
  const e = F.indexOf(t);
  return e < 0 ? 0 : e;
}
function Y(t) {
  return typeof t == "string" && F.includes(t) ? t : "perlin";
}
function ae(t) {
  return t === "mic" ? "audioPulse" : typeof t == "string" && se.includes(t) ? t : "sine";
}
function ue(t) {
  return typeof t == "string" && oe.includes(t) ? t : "field";
}
function c(t, e) {
  return typeof t == "string" && re.test(t) ? t : e;
}
function d(t) {
  return typeof crypto < "u" && "randomUUID" in crypto ? `${t}-${crypto.randomUUID().slice(0, 8)}` : `${t}-${Math.random().toString(36).slice(2, 10)}`;
}
const V = [
  {
    name: "Wine",
    enabled: !0,
    color: "#6B1528",
    colorB: "#4A0E18",
    viscosity: 0.45,
    roughness: 0.35,
    metallic: 0.15,
    sheen: 0.45,
    glow: 0.2
  },
  {
    name: "Brass",
    enabled: !0,
    color: "#C9A227",
    colorB: "#8A6E12",
    viscosity: 0.2,
    roughness: 0.25,
    metallic: 0.8,
    sheen: 0.15,
    glow: 0.1
  }
];
function g() {
  return [
    {
      id: p,
      name: "Crimson",
      enabled: !0,
      color: "#FF0000",
      colorB: "#8B1520",
      viscosity: 0.36,
      roughness: 0.7,
      metallic: 0.14,
      sheen: 0.86,
      glow: 0.17
    },
    {
      id: M,
      name: "Charcoal",
      enabled: !0,
      color: J,
      colorB: "#1A1214",
      viscosity: 0.35,
      roughness: 0.7,
      metallic: 0.67,
      sheen: 0.69,
      glow: 0.03
    }
  ];
}
function b() {
  return [
    {
      id: "emit-field-crimson",
      name: "Crimson field",
      enabled: !0,
      materialId: p,
      kind: "point",
      rate: 0.96,
      radius: 0.0294,
      uvX: 0,
      uvY: 1,
      noiseOffset: 0
    },
    {
      id: "emit-field-charcoal",
      name: "Charcoal field",
      enabled: !0,
      materialId: M,
      kind: "point",
      rate: 1,
      radius: 0.02785,
      uvX: 1,
      uvY: 1,
      noiseOffset: 1
    },
    {
      id: "emit-corner-crimson",
      name: "Emitter 3",
      enabled: !0,
      materialId: p,
      kind: "point",
      rate: 0.45,
      radius: 0.012,
      uvX: 1,
      uvY: 0,
      noiseOffset: 0
    },
    {
      id: "emit-corner-charcoal",
      name: "Emitter 4",
      enabled: !0,
      materialId: M,
      kind: "point",
      rate: 0.45,
      radius: 0.0355,
      uvX: 0,
      uvY: 0,
      noiseOffset: 0
    }
  ];
}
function de() {
  return [
    {
      id: "wind-1",
      name: "Station 1",
      enabled: !0,
      uvX: 0.248,
      uvY: 0.573,
      heading: 0.196,
      speed: 0.629,
      spin: 0.386,
      radius: 0.272
    },
    {
      id: "wind-2",
      name: "Station 2",
      enabled: !0,
      uvX: 0.608,
      uvY: 0.827,
      heading: 0.532,
      speed: 0.447,
      spin: 0.787,
      radius: 0.163
    },
    {
      id: "wind-3",
      name: "Station 3",
      enabled: !0,
      uvX: 0.71,
      uvY: 0.476,
      heading: 0.011,
      speed: 0.706,
      spin: -0.556,
      radius: 0.159
    },
    {
      id: "wind-4",
      name: "Station 4",
      enabled: !0,
      uvX: 0.797,
      uvY: 0.321,
      heading: 0.378,
      speed: 0.554,
      spin: 0.521,
      radius: 0.118
    }
  ];
}
const W = "wave-1", z = "kick-1", O = "bass-1", H = "highs-1";
function le() {
  return [
    {
      id: W,
      name: "Wave 1",
      enabled: !0,
      kind: "triangle",
      rate: 0.06,
      phase: 0.34,
      from: 0,
      to: 1,
      scale: 0.39,
      band: 0.15
    },
    {
      id: z,
      name: "Kick",
      enabled: !0,
      kind: "audioPulse",
      rate: 0,
      phase: 0,
      from: 4250,
      to: 7200,
      scale: 1,
      band: 0.12
    },
    {
      id: O,
      name: "Bass",
      enabled: !0,
      kind: "audioSpectrum",
      rate: 0,
      phase: 0,
      from: 0.25,
      to: 0.45,
      scale: 1,
      band: 0.18
    },
    {
      id: H,
      name: "Highs",
      enabled: !0,
      kind: "audioSpectrum",
      rate: 0,
      phase: 0,
      from: 0.17,
      to: 0.85,
      scale: 1,
      band: 0.82
    }
  ];
}
function me() {
  return [
    {
      id: "bind-1",
      emitterId: W,
      path: "noiseTime",
      amount: 0.87
    },
    {
      id: "bind-kick",
      emitterId: z,
      path: "splatForce",
      amount: 0.85
    },
    {
      id: "bind-bass",
      emitterId: O,
      path: "dyeInject",
      amount: 0.8
    },
    {
      id: "bind-highs",
      emitterId: H,
      path: `materials.${p}.glow`,
      amount: 0.75
    }
  ];
}
function Te(t, e) {
  return e.findIndex((i) => i.id === t);
}
const m = {
  simResolution: 512,
  dyeResolution: 1024,
  pressureIterations: 40,
  vorticity: 26.5,
  velocityDecay: 0.95,
  dyeDecay: 0.05,
  splatRadius: 55e-5,
  splatForce: 4250,
  dyeSplatRadius: 9e-4,
  seedVelocityScale: 10,
  composerStrength: 64.5,
  composerBroad: 1.36,
  composerMedium: 1.32,
  composerFine: 1.75,
  noiseScale: 6,
  noiseTime: 0,
  noiseType: "perlin",
  dyeInject: 0.25,
  warmupSteps: 120,
  viewZoom: 1.65,
  contrast: 1.55,
  pointerEnabled: !0,
  maxDt: 1 / 30,
  colorTweenSpeed: 0.24,
  wiggleAmount: 0.28,
  windStrength: 47,
  backgroundMode: "video",
  backgroundColor: "#101827",
  backgroundColorB: "#59355f",
  videoReveal: 1,
  youtubeUrl: te,
  materials: g(),
  emitters: b(),
  windStations: de(),
  valueEmitters: le(),
  valueBindings: me()
}, _ = [
  {
    key: "colorTweenSpeed",
    label: "Tween speed",
    group: "Look",
    kind: "range",
    min: 0,
    max: 1,
    step: 0.01,
    help: "How fast each material ping-pongs between Color and Color B."
  },
  {
    key: "contrast",
    label: "Contrast",
    group: "Look",
    kind: "range",
    min: 0.4,
    max: 3,
    step: 0.05,
    help: "Display contrast of the shaded field."
  },
  {
    key: "viewZoom",
    label: "View zoom",
    group: "Look",
    kind: "range",
    min: 0.25,
    max: 2.5,
    step: 0.01,
    reseed: !0,
    help: "Crop of the field. Rebuilds the solver."
  },
  {
    key: "dyeDecay",
    label: "Dye decay",
    group: "Look",
    kind: "range",
    min: 0,
    max: 0.05,
    step: 1e-3,
    help: "How quickly concentrations fade. 0 keeps pigment around."
  },
  {
    key: "vorticity",
    label: "Vorticity",
    group: "Flow",
    kind: "range",
    min: 0,
    max: 40,
    step: 0.5,
    help: "Curl confinement. Higher values look more swirly."
  },
  {
    key: "windStrength",
    label: "Wind",
    group: "Flow",
    kind: "range",
    min: 0,
    max: 80,
    step: 0.5,
    help: "Global multiplier on all wind stations."
  },
  {
    key: "velocityDecay",
    label: "Velocity decay",
    group: "Flow",
    kind: "range",
    min: 0,
    max: 2,
    step: 0.01,
    help: "How fast motion dies. Higher is calmer."
  },
  {
    key: "seedVelocityScale",
    label: "Seed velocity",
    group: "Flow",
    kind: "range",
    min: 0,
    max: 80,
    step: 0.5,
    reseed: !0,
    help: "Initial motion at reseed. Rebuilds the solver."
  },
  {
    key: "splatForce",
    label: "Splat force",
    group: "Flow",
    kind: "range",
    min: 0,
    max: 8e3,
    step: 50,
    help: "How hard pointer stir pushes the velocity field."
  },
  {
    key: "composerStrength",
    label: "Strength",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 80,
    step: 0.5,
    help: "Overall curl-noise drive when the composer is active."
  },
  {
    key: "composerBroad",
    label: "Broad",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 2,
    step: 0.01,
    help: "Large-scale curl-noise lobe."
  },
  {
    key: "composerMedium",
    label: "Medium",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 2,
    step: 0.01,
    help: "Mid-scale curl-noise lobe."
  },
  {
    key: "composerFine",
    label: "Fine",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 2,
    step: 0.01,
    help: "Small-scale curl-noise lobe."
  },
  {
    key: "noiseType",
    label: "Noise",
    group: "Composer",
    kind: "select",
    reseed: !0,
    help: "Noise family for the composer. Rebuilds the solver.",
    options: [
      { value: "perlin", label: "Perlin" },
      { value: "simplex", label: "Simplex" },
      { value: "value", label: "Value" },
      { value: "worley", label: "Worley" }
    ]
  },
  {
    key: "noiseScale",
    label: "Noise scale",
    group: "Composer",
    kind: "range",
    min: 0.2,
    max: 8,
    step: 0.05,
    help: "Spatial frequency of composer noise."
  },
  {
    key: "noiseTime",
    label: "Time speed",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 1.2,
    step: 0.01,
    help: "How fast composer noise evolves."
  },
  {
    key: "wiggleAmount",
    label: "Wiggle",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 1,
    step: 0.01,
    help: "Slow Perlin modulation of noise scale and time."
  },
  {
    key: "dyeInject",
    label: "Dye inject",
    group: "Composer",
    kind: "range",
    min: 0,
    max: 0.5,
    step: 5e-3,
    help: "How much field emitters write per step."
  },
  {
    key: "simResolution",
    label: "Sim resolution",
    group: "Quality",
    kind: "range",
    min: 128,
    max: 512,
    step: 32,
    reseed: !0,
    help: "Velocity grid size. Rebuilds the solver."
  },
  {
    key: "dyeResolution",
    label: "Dye resolution",
    group: "Quality",
    kind: "range",
    min: 256,
    max: 1024,
    step: 32,
    reseed: !0,
    help: "Concentration grid size. Must stay ≥ sim. Rebuilds the solver."
  },
  {
    key: "pressureIterations",
    label: "Pressure iters",
    group: "Quality",
    kind: "range",
    min: 20,
    max: 40,
    step: 1,
    reseed: !0,
    help: "Jacobi steps per frame. Rebuilds the solver."
  },
  {
    key: "warmupSteps",
    label: "Warmup steps",
    group: "Quality",
    kind: "range",
    min: 0,
    max: 120,
    step: 1,
    reseed: !0,
    help: "Hidden steps after reseed so the field is not empty. Rebuilds the solver."
  },
  {
    key: "pointerEnabled",
    label: "Pointer stir",
    group: "Input",
    kind: "toggle",
    help: "When off, dragging the field does not inject velocity."
  },
  {
    key: "videoReveal",
    label: "Video reveal",
    group: "Input",
    kind: "range",
    min: 0,
    max: 1,
    step: 0.01,
    help: "How much empty dye punches through to a video underlay. 0 keeps the field opaque."
  }
], ce = new Set(
  _.filter((t) => t.reseed).map((t) => t.key)
), pe = [
  { key: "viscosity", label: "Viscosity", min: 0, max: 1 },
  { key: "roughness", label: "Roughness", min: 0, max: 1 },
  { key: "metallic", label: "Metallic", min: 0, max: 1 },
  { key: "sheen", label: "Sheen", min: 0, max: 1 },
  { key: "glow", label: "Glow", min: 0, max: 1 }
], fe = [
  { key: "rate", label: "Rate", min: 0, max: 1 },
  { key: "radius", label: "Radius", min: 5e-5, max: 0.25 },
  { key: "uvX", label: "U", min: 0, max: 1 },
  { key: "uvY", label: "V", min: 0, max: 1 },
  { key: "noiseOffset", label: "Noise offset", min: 0, max: 1 }
], he = [
  { key: "uvX", label: "U", min: 0, max: 1 },
  { key: "uvY", label: "V", min: 0, max: 1 },
  { key: "heading", label: "Heading", min: 0, max: 1 },
  { key: "speed", label: "Speed", min: 0, max: 1 },
  { key: "spin", label: "Spin", min: -1, max: 1 },
  { key: "radius", label: "Radius", min: 0.04, max: 0.45 }
];
function ye(t, e) {
  return t.find((i) => i.key === e);
}
function A(t, e, i, n) {
  return i.some((o) => o.id === t) && !!ye(n, e);
}
function ge(t, e) {
  if (!e || e.length > 96)
    return !1;
  const i = e.split(".");
  if (i.length === 1) {
    const a = _.find((r) => r.key === i[0]);
    return !!(a && a.kind === "range" && a.min !== void 0 && a.max !== void 0 && !ce.has(a.key));
  }
  if (i.length !== 3)
    return !1;
  const [n, o, s] = i;
  return n === "materials" ? A(
    o,
    s,
    t.materials,
    pe
  ) : n === "emitters" ? A(o, s, t.emitters, fe) : n === "windStations" ? A(o, s, t.windStations, he) : !1;
}
function _e(t, e) {
  return Math.exp(-Math.max(0, t) * Math.max(0, e));
}
function v(t) {
  return { ...t };
}
function x(t) {
  return { ...t };
}
function $(t) {
  return { ...t };
}
function K(t) {
  return { ...t };
}
function P(t) {
  return { ...t };
}
function I(t) {
  return {
    ...t,
    materials: t.materials.map(v),
    emitters: t.emitters.map(x),
    windStations: t.windStations.map($),
    valueEmitters: (t.valueEmitters ?? []).map(K),
    valueBindings: (t.valueBindings ?? []).map(P)
  };
}
function xe(t, e) {
  const i = I(t);
  for (const n of Object.keys(e)) {
    const o = e[n];
    if (o !== void 0) {
      if (n === "materials") {
        i.materials = o.map(v);
        continue;
      }
      if (n === "emitters") {
        i.emitters = o.map(x);
        continue;
      }
      if (n === "windStations") {
        i.windStations = o.map($);
        continue;
      }
      if (n === "valueEmitters") {
        i.valueEmitters = o.map(K);
        continue;
      }
      if (n === "valueBindings") {
        i.valueBindings = o.map(P);
        continue;
      }
      i[n] = o;
    }
  }
  return i;
}
function Ce(t) {
  if (t.dyeResolution < t.simResolution)
    throw new Error("dyeResolution must be >= simResolution");
  if (t.pressureIterations < 20 || t.pressureIterations > 40)
    throw new Error("Phase 1 pressureIterations must stay in 20–40");
}
function u(t, e, i, n) {
  return typeof t != "number" || !Number.isFinite(t) ? e : Math.min(n, Math.max(i, t));
}
function f(t, e) {
  return typeof t == "string" && t.trim().length > 0 ? t.trim() : e;
}
function E(t, e) {
  if (typeof t == "string") {
    const i = t.trim().replace(/\s+/g, " ");
    if (i.length > 0)
      return i.slice(0, 32);
  }
  return e;
}
function C(t, e, i) {
  const n = t && typeof t == "object" ? t : {};
  let o = f(n.id, e.id);
  return i.has(o) && (o = d("mat")), i.add(o), {
    id: o,
    name: E(n.name, e.name),
    enabled: typeof n.enabled == "boolean" ? n.enabled : e.enabled,
    color: c(n.color, e.color),
    colorB: c(n.colorB, e.colorB),
    viscosity: u(n.viscosity, e.viscosity, 0, 1),
    roughness: u(n.roughness, e.roughness, 0, 1),
    metallic: u(n.metallic, e.metallic, 0, 1),
    sheen: u(n.sheen, e.sheen, 0, 1),
    glow: u(n.glow, e.glow, 0, 1)
  };
}
function D(t, e, i, n) {
  const o = t && typeof t == "object" ? t : {};
  let s = f(o.id, e.id);
  n.has(s) && (s = d("emit")), n.add(s);
  const a = typeof o.materialId == "string" && i.has(o.materialId) ? o.materialId : e.materialId, r = i.has(a) ? a : [...i][0] ?? p;
  return {
    id: s,
    name: E(o.name, e.name),
    enabled: typeof o.enabled == "boolean" ? o.enabled : e.enabled,
    materialId: r,
    kind: ue(o.kind),
    rate: u(o.rate, e.rate, 0, 1),
    radius: u(o.radius, e.radius, 5e-5, 0.25),
    uvX: u(o.uvX, e.uvX, 0, 1),
    uvY: u(o.uvY, e.uvY, 0, 1),
    noiseOffset: u(o.noiseOffset, e.noiseOffset, 0, 1)
  };
}
function be(t, e) {
  const i = g();
  if (!Array.isArray(t)) {
    const s = i.map(v);
    return e && (s[0] = {
      ...s[0],
      color: c(e.crimson, s[0].color),
      colorB: c(e.crimsonB, s[0].colorB)
    }, s[1] = {
      ...s[1],
      color: c(e.charcoal, s[1].color),
      colorB: c(e.charcoalB, s[1].colorB)
    }), s;
  }
  const n = /* @__PURE__ */ new Set(), o = [];
  for (let s = 0; s < t.length && o.length < B; s += 1) {
    const a = i[Math.min(s, i.length - 1)] ?? i[0];
    o.push(C(t[s], a, n));
  }
  return o.length < N ? i.map(v) : o;
}
function ve(t, e) {
  const i = b(), n = new Set(e.map((a) => a.id));
  if (!Array.isArray(t))
    return i.map((a) => ({
      ...x(a),
      materialId: n.has(a.materialId) ? a.materialId : [...n][0] ?? a.materialId
    }));
  const o = /* @__PURE__ */ new Set(), s = [];
  for (let a = 0; a < t.length && s.length < R; a += 1) {
    const r = i[Math.min(a, i.length - 1)] ?? i[0];
    s.push(D(t[a], r, n, o));
  }
  return s;
}
function De(t) {
  if (t.length >= B)
    return;
  const e = V[t.length - 2] ?? V[1], i = new Set(t.map((n) => n.id));
  return C(
    { ...e, id: d("mat") },
    { ...e, id: "mat-new" },
    i
  );
}
function Le(t, e) {
  if (t.length >= R)
    return;
  const i = e[0]?.id ?? p, n = new Set(t.map((s) => s.id)), o = {
    id: "emit-new",
    name: `Emitter ${t.length + 1}`,
    enabled: !0,
    materialId: i,
    kind: "point",
    rate: 0.45,
    radius: 0.012,
    uvX: 0.5,
    uvY: 0.5,
    noiseOffset: 0
  };
  return D(
    { ...o, id: d("emit") },
    o,
    new Set(e.map((s) => s.id)),
    n
  );
}
const h = {
  id: "wind-new",
  name: "Station",
  enabled: !0,
  uvX: 0.5,
  uvY: 0.5,
  heading: 0.12,
  speed: 0.55,
  spin: 0.35,
  radius: 0.18
};
function k(t, e, i) {
  const n = t && typeof t == "object" ? t : {};
  let o = f(n.id, e.id);
  return i.has(o) && (o = d("wind")), i.add(o), {
    id: o,
    name: E(n.name, e.name),
    enabled: typeof n.enabled == "boolean" ? n.enabled : e.enabled,
    uvX: u(n.uvX, e.uvX, 0, 1),
    uvY: u(n.uvY, e.uvY, 0, 1),
    heading: u(n.heading, e.heading, 0, 1),
    speed: u(n.speed, e.speed, 0, 1),
    spin: u(n.spin, e.spin, -1, 1),
    radius: u(n.radius, e.radius, 0.04, 0.45)
  };
}
function Ie(t) {
  if (!Array.isArray(t))
    return [];
  const e = /* @__PURE__ */ new Set(), i = [];
  for (let n = 0; n < t.length && i.length < w; n += 1)
    i.push(k(t[n], h, e));
  return i;
}
function Ve(t) {
  if (t.length >= w)
    return;
  const e = new Set(t.map((i) => i.id));
  return k(
    {
      ...h,
      id: d("wind"),
      name: `Station ${t.length + 1}`
    },
    h,
    e
  );
}
function Ue(t = 4, e = Math.random) {
  const i = Math.min(w, Math.max(1, Math.round(t))), n = /* @__PURE__ */ new Set(), o = [];
  for (let s = 0; s < i; s += 1)
    o.push(
      k(
        {
          id: d("wind"),
          name: `Station ${s + 1}`,
          enabled: !0,
          uvX: 0.08 + e() * 0.84,
          uvY: 0.08 + e() * 0.84,
          heading: e(),
          speed: 0.25 + e() * 0.6,
          spin: e() * 1.6 - 0.8,
          radius: 0.1 + e() * 0.2
        },
        h,
        n
      )
    );
  return o;
}
const S = {
  id: "wave-new",
  name: "Wave",
  enabled: !0,
  kind: "sine",
  rate: 0.25,
  phase: 0,
  from: 0,
  to: 1,
  scale: 1,
  band: 0.15
}, j = {
  id: "bind-new",
  emitterId: "",
  path: "vorticity",
  amount: 1
};
function L(t, e, i) {
  const n = t && typeof t == "object" ? t : {};
  let o = f(n.id, e.id);
  return i.has(o) && (o = d("wave")), i.add(o), {
    id: o,
    name: E(n.name, e.name),
    enabled: typeof n.enabled == "boolean" ? n.enabled : e.enabled,
    kind: ae(n.kind),
    rate: u(n.rate, e.rate, 0, 8),
    phase: u(n.phase, e.phase, 0, 1),
    from: u(n.from, e.from, -500, 500),
    to: u(n.to, e.to, -500, 500),
    scale: u(n.scale, e.scale, 0, 4),
    band: u(n.band, e.band, 0, 1)
  };
}
function Se(t) {
  if (!Array.isArray(t))
    return [];
  const e = /* @__PURE__ */ new Set(), i = [];
  for (let n = 0; n < t.length && i.length < T; n += 1)
    i.push(L(t[n], S, e));
  return i;
}
function q(t, e, i, n) {
  const o = t && typeof t == "object" ? t : {}, s = f(o.emitterId, e.emitterId);
  if (!i.valueEmitters.some((l) => l.id === s))
    return;
  const a = typeof o.path == "string" ? o.path.trim() : e.path;
  if (!ge(i, a))
    return;
  let r = f(o.id, e.id || d("bind"));
  return n.has(r) && (r = d("bind")), n.add(r), {
    id: r,
    emitterId: s,
    path: a,
    amount: u(o.amount, e.amount, 0, 1)
  };
}
function G(t, e) {
  if (!Array.isArray(t))
    return [];
  const i = /* @__PURE__ */ new Set(), n = [];
  for (let o = 0; o < t.length && n.length < X; o += 1) {
    const s = q(
      t[o],
      j,
      e,
      i
    );
    s && n.push(s);
  }
  return n;
}
function Fe(t) {
  if (t.length >= T)
    return;
  const e = new Set(t.map((i) => i.id));
  return L(
    {
      ...S,
      id: d("wave"),
      name: `Wave ${t.length + 1}`
    },
    S,
    e
  );
}
function Ne(t, e) {
  if (t.valueBindings.length >= X)
    return;
  const i = t.valueEmitters[0]?.id ?? "";
  if (!i)
    return;
  const n = new Set(t.valueBindings.map((o) => o.id));
  return q(
    {
      id: d("bind"),
      emitterId: i,
      path: e,
      amount: 1
    },
    { ...j, emitterId: i, path: e },
    t,
    n
  );
}
function we(t) {
  const e = I(t);
  e.noiseType = Y(e.noiseType), e.youtubeUrl = U(e.youtubeUrl), e.backgroundMode = ["video", "solid", "gradient", "transparent"].includes(
    e.backgroundMode
  ) ? e.backgroundMode : m.backgroundMode, e.backgroundColor = c(
    e.backgroundColor,
    m.backgroundColor
  ), e.backgroundColorB = c(
    e.backgroundColorB,
    m.backgroundColorB
  );
  for (const r of _) {
    if (r.kind !== "range" || r.min === void 0 || r.max === void 0)
      continue;
    const l = e[r.key];
    if (typeof l != "number")
      continue;
    const Q = r.step && r.step >= 1 ? Math.round(l / r.step) * r.step : l;
    e[r.key] = Math.min(
      r.max,
      Math.max(r.min, Q)
    );
  }
  e.dyeResolution < e.simResolution && (e.dyeResolution = e.simResolution);
  const i = /* @__PURE__ */ new Set();
  e.materials = e.materials.slice(0, B).map(
    (r, l) => C(
      r,
      g()[Math.min(l, 1)],
      i
    )
  ), e.materials.length < N && (e.materials = g());
  const n = new Set(e.materials.map((r) => r.id)), o = /* @__PURE__ */ new Set();
  e.emitters = e.emitters.slice(0, R).map(
    (r, l) => D(
      r,
      b()[Math.min(l, b().length - 1)],
      n,
      o
    )
  );
  const s = /* @__PURE__ */ new Set();
  e.windStations = (e.windStations ?? []).slice(0, w).map((r) => k(r, h, s));
  const a = /* @__PURE__ */ new Set();
  return e.valueEmitters = (e.valueEmitters ?? []).slice(0, T).map(
    (r) => L(r, S, a)
  ), e.valueBindings = G(e.valueBindings ?? [], e), e;
}
function Xe(t) {
  if (!t || typeof t != "object")
    return I(m);
  const e = t, i = I(m);
  i.youtubeUrl = "";
  for (const n of Object.keys(m)) {
    if (n === "materials" || n === "emitters" || n === "windStations" || n === "valueEmitters" || n === "valueBindings")
      continue;
    const o = e[n];
    if (o !== void 0) {
      if (n === "noiseType") {
        i.noiseType = Y(o);
        continue;
      }
      if (n === "backgroundMode" || n === "backgroundColor" || n === "backgroundColorB") {
        i[n] = o;
        continue;
      }
      if (n === "youtubeUrl") {
        i.youtubeUrl = U(o);
        continue;
      }
      (typeof m[n] == "number" && typeof o == "number" && Number.isFinite(o) || typeof m[n] == "boolean" && typeof o == "boolean") && (i[n] = o);
    }
  }
  return e.backgroundMode === void 0 && (i.videoReveal = 1), i.materials = be(e.materials, e), i.emitters = ve(e.emitters, i.materials), i.windStations = Ie(e.windStations), i.valueEmitters = Se(e.valueEmitters), i.valueBindings = G(e.valueBindings, i), we(i);
}
export {
  Y as $,
  ie as A,
  ke as B,
  M as C,
  p as D,
  fe as E,
  oe as F,
  Ae as G,
  x as H,
  v as I,
  P as J,
  K,
  $ as L,
  pe as M,
  F as N,
  Ne as O,
  b as P,
  g as Q,
  ce as R,
  me as S,
  le as T,
  de as U,
  Me as V,
  he as W,
  D as X,
  ue as Y,
  c as Z,
  C as _,
  _ as a,
  q as a0,
  L as a1,
  ae as a2,
  k as a3,
  Be as b,
  I as c,
  m as d,
  _e as e,
  B as f,
  R as g,
  Ee as h,
  w as i,
  we as j,
  Ce as k,
  xe as l,
  Te as m,
  Re as n,
  ge as o,
  X as p,
  d as q,
  Fe as r,
  Xe as s,
  T as t,
  se as u,
  Le as v,
  De as w,
  N as x,
  Ue as y,
  Ve as z
};
