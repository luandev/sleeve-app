import { Engine } from "../../../public/vendor/engine.js";
import { cloneConfig, defaultConfig } from "../../../public/vendor/config.js";
import {
  extractPalette,
  fallbackPalette,
  interpolateLook,
} from "../../../public/album-look.js";
import { expressiveLook } from "../../../public/material-character.js";
import { curateTracks, pigmentWeights } from "../../../public/curator.js";
import { approvedA } from "../../../public/defaults.js";
import {
  mapSignals,
  validate,
  clamp,
  sources,
} from "../../../public/mapping.js";
import { smoothSignals } from "../../../public/audio-analysis.js";
import { TempoTracker, rhythmResponse } from "../../../public/rhythm.js";
const canvas = document.querySelector("canvas");
const config = {
  ...cloneConfig(defaultConfig),
  backgroundColor: "#101c1a",
  backgroundMode: "solid",
  pointerEnabled: false,
  valueEmitters: [],
  valueBindings: [],
  warmupSteps: 16,
  noiseTime: 0.08,
};
config.materials = config.materials.map((material, index) => ({
  ...material,
  color: fallbackPalette[index % 4],
  colorB: fallbackPalette[index % 4],
  glow: 0.01,
}));
function report(data) {
  const message = JSON.stringify({ type: "sleeve:visual-report", ...data });
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(message);
  else if (window.parent !== window)
    window.parent.postMessage(message, window.location.origin);
}
try {
  const engine = new Engine(canvas, config, {
    eco: true,
    ecoSimulationResolution: 128,
    onError: (error) => report({ error: error.message }),
  });
  engine.start();
  let revision = 0,
    options = {},
    preset = structuredClone(approvedA),
    palette = fallbackPalette,
    materialColors = fallbackPalette,
    genres = [],
    transition = null,
    current = engine.getConfig(),
    lastPatch = 0,
    lastStats = 0,
    lastTime = 0,
    disposed = false,
    energy = 0,
    beatSerial = 0,
    lastTrack = "";
  const rates = config.emitters.map((e) => e.rate),
    palettes = new Map(),
    tempo = new TempoTracker(),
    signals = Object.fromEntries(sources.map((s) => [s, 0]));
  async function receive(event) {
    let data;
    try {
      data =
        typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    } catch {
      return;
    }
    if (data?.type === "sleeve:features") {
      const frame = data.frame;
      if (!frame?.signals) return;
      const time = Number(frame.time) || 0,
        dt = lastTime ? Math.max(0, time - lastTime) : 0.05;
      lastTime = time;
      const clean = Object.fromEntries(
        sources.map((key) => [
          key,
          Number.isFinite(frame.signals[key]) ? clamp(frame.signals[key]) : 0,
        ]),
      );
      smoothSignals(signals, clean, dt, preset.smoothing, preset.gain);
      energy = signals.rms;
      if (frame.beat) {
        tempo.onset(Number(frame.eventTime) || time);
        if (options.beatEnabled && preset.accent) {
          const response = rhythmResponse({
            profile: current.profile?.key,
            ...tempo.read(time),
            energy,
            onset: signals.onset,
            amount: options.rhythmAmount ?? 1,
          });
          const a = ++beatSerial * 2.39996;
          const strength = 0.025 * preset.intensity * response.impulseScale;
          engine.inject({
            uv: [0.5 + Math.cos(a) * 0.3, 0.5 + Math.sin(a) * 0.3],
            delta: [
              Math.cos(a + Math.PI / 2) * strength,
              Math.sin(a + Math.PI / 2) * strength,
            ],
          });
        }
      }
      return;
    }
    if (data?.type === "sleeve:quiet") {
      for (const source of sources) signals[source] = 0;
      energy = 0;
      return;
    }
    if (data?.type !== "sleeve:look") return;
    const request = ++revision;
    options = data.options || {};
    try {
      preset = validate(data.preset || approvedA);
    } catch {
      preset = structuredClone(approvedA);
    }
    if (data.trackId !== lastTrack) {
      lastTrack = data.trackId;
      tempo.reset();
      lastTime = 0;
      for (const source of sources) signals[source] = 0;
    }
    palette = palettes.get(data.albumId) || fallbackPalette;
    if (data.image && !palettes.has(data.albumId)) {
      try {
        const image = new Image();
        image.src = data.image;
        await image.decode();
        const surface = document.createElement("canvas");
        surface.width = 64;
        surface.height = 64;
        const ctx = surface.getContext("2d");
        ctx.drawImage(image, 0, 0, 64, 64);
        palette = extractPalette(ctx.getImageData(0, 0, 64, 64).data, 8);
        if (palettes.size >= 8) palettes.delete(palettes.keys().next().value);
        palettes.set(data.albumId, palette);
      } catch {}
    }
    if (request !== revision) return;
    const identities = curateTracks(
      data.albumId,
      data.tracks?.length ? data.tracks : [{ id: data.trackId }],
      palette,
      data.identities || {},
    );
    const identity =
      identities.find((item) => item.id === data.trackId) || identities[0];
    genres =
      options.genreOverride && options.genreOverride !== "auto"
        ? [
            options.genreOverride === "hiphop"
              ? "hip hop"
              : options.genreOverride === "neutral"
                ? ""
                : options.genreOverride,
          ]
        : data.genres || [];
    materialColors =
      options.coverColors === false ? fallbackPalette : identity.colors;
    const look = expressiveLook(
      engine.getConfig(),
      options.coverColors === false ? fallbackPalette : identity.colors,
      genres,
      energy,
    );
    const weights = pigmentWeights(identity.balance);
    look.emitters = look.emitters.map((emitter, index) => ({
      ...emitter,
      rate: rates[index] * weights[index % 4],
    }));
    transition = {
      from: current,
      to: look,
      start: performance.now(),
      duration: Math.max(200, Math.min(6000, options.transitionMs || 1800)),
    };
    engine.applyConfig({ emitters: look.emitters });
    report({
      palette,
      colors: identity.colors,
      identities,
      description: look.description,
    });
  }
  function animate(now) {
    if (disposed) return;
    requestAnimationFrame(animate);
    if (document.hidden || now - lastPatch < 50) return;
    lastPatch = now;
    let patch = {};
    if (transition) {
      const t = clamp((now - transition.start) / transition.duration);
      const eased = t * t * (3 - 2 * t);
      current = {
        ...transition.to,
        ...interpolateLook(transition.from, transition.to, eased),
      };
      Object.assign(patch, current);
      if (t >= 1) transition = null;
    }
    if (!transition) {
      const styled = expressiveLook(config, materialColors, genres, energy);
      current = { ...current, materials: styled.materials };
      Object.assign(patch, {
        materials: styled.materials,
        noiseScale: styled.motion.noiseScale,
        composerFine: styled.motion.composerFine,
        dyeDecay: styled.motion.dyeDecay,
      });
      if (
        !preset.routes.some(
          (route) => route.target === "contrast" && route.enabled,
        )
      )
        patch.contrast = styled.motion.contrast;
    }
    Object.assign(patch, mapSignals(preset, signals, config));
    if (options.rhythmEnabled) {
      const response = rhythmResponse({
        profile: current.profile?.key,
        ...tempo.read(lastTime),
        energy,
        onset: signals.onset,
        amount: options.rhythmAmount ?? 1,
      });
      patch.vorticity = Math.min(
        40,
        (patch.vorticity ?? config.vorticity) + response.vorticityBoost,
      );
      patch.windStrength = Math.min(
        80,
        (patch.windStrength ?? config.windStrength) + response.windBoost,
      );
      patch.composerStrength = Math.min(
        80,
        (patch.composerStrength ?? config.composerStrength) +
          response.composerBoost,
      );
    }
    engine.applyConfig(patch);
    if (now - lastStats > 1000) {
      lastStats = now;
      const estimate = tempo.read(lastTime);
      report({
        type: "sleeve:rhythm",
        ...estimate,
        chaos: rhythmResponse({
          profile: current.profile?.key,
          ...estimate,
          energy,
          amount: options.rhythmAmount ?? 1,
        }).chaos,
      });
    }
  }
  window.addEventListener("message", receive);
  document.addEventListener("message", receive);
  requestAnimationFrame(animate);
  document.addEventListener("visibilitychange", () =>
    document.hidden ? engine.pause() : engine.resume(),
  );
  window.addEventListener("pagehide", () => {
    disposed = true;
    engine.dispose();
  });
} catch (error) {
  console.error("Fluid surface failed", error);
  report({ error: String(error) });
}
