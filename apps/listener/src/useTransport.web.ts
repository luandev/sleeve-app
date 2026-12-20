import { useEffect, useState, useSyncExternalStore } from "react";
import type { AudioMetadata, AudioSource } from "expo-audio";
import { AudioAnalysis } from "./analysis-runtime.mjs";
import { observeMedia, playbackMeasure } from "./playback-measure.mjs";
import { createPlaybackRecovery } from "./playback-recovery.mjs";
type Status = {
  currentIndex: number;
  currentTime: number;
  duration: number;
  playing: boolean;
  isLoaded: boolean;
  isBuffering: boolean;
};
// Audio elements own playback. The UI observes this service; fluid never touches it.
export class WebQueue {
  sources: { uri: string }[] = [];
  currentIndex = 0;
  crossfade = 2;
  loop = "none";
  private media: HTMLAudioElement | null = null;
  private ahead: HTMLAudioElement | null = null;
  private outgoing: HTMLAudioElement | null = null;
  private gain = 0.65;
  private blend: { elapsed: number; duration: number } | null = null;
  private listeners = new Set<() => void>();
  private last = performance.now();
  private status: Status = {
    currentIndex: 0,
    currentTime: 0,
    duration: 0,
    playing: false,
    isLoaded: false,
    isBuffering: false,
  };
  private timer: number | null = null;
  private background = false;
  private playGeneration = 0;
  recovery = createPlaybackRecovery({
    onResume: (detail) => this.resumeSamePart(detail),
    onTerminal: (snap) => {
      if (snap.failure?.class === "transient") {
        window.dispatchEvent(
          new CustomEvent("sleeve:audio-error", {
            detail: snap.failure.reason,
          }),
        );
      }
    },
  });
  private get hidden() {
    return this.background || (typeof document !== "undefined" && document.hidden);
  }
  private lifecycle = () => {
    this.background = typeof document !== "undefined" && document.hidden;
    playbackMeasure.record({ type: "visibility" });
    this.last = performance.now();
    if (this.hidden) { this.finishBlend(); this.stopAnalysis(); }
    else if (this.media && this.playing) void this.analyse(this.media);
    this.emit();
  };
  private pagehide = () => {
    this.background = true;
    this.finishBlend();
    this.stopAnalysis();
  };
  start() {
    if (this.timer !== null) return;
    this.timer = window.setInterval(() => this.tick(), 100);
    document.addEventListener("visibilitychange", this.lifecycle);
    window.addEventListener("pagehide", this.pagehide);
    window.addEventListener("pageshow", this.lifecycle);
  }
  private declarePlayback() {
    const platform = navigator as Navigator & { audioSession?: { type: string } };
    try { if (platform.audioSession) platform.audioSession.type = "playback"; } catch {}
  }
  private finishBlend() {
    this.release(this.outgoing);
    this.outgoing = null;
    this.blend = null;
    this.levels();
  }
  private context: AudioContext | null = null;
  private analysis: AudioAnalysis | null = null;
  private analysisSource: MediaStreamAudioSourceNode | null = null;
  private lastFrame = 0;
  private analysisGeneration = 0;
  private stopAnalysis() {
    this.analysisGeneration++;
    this.analysis?.dispose();
    this.analysisSource?.disconnect();
    this.analysis = null;
    this.analysisSource = null;
  }
  private async analyse(media: HTMLAudioElement) {
    this.stopAnalysis();
    if (this.hidden) return;
    const generation = this.analysisGeneration;
    let analysis: AudioAnalysis | null = null;
    try {
      const capture = media as HTMLAudioElement & {
        captureStream?: () => MediaStream;
      };
      if (!capture.captureStream)
        throw Error(
          "Live analysis is unavailable in this browser; playback is independent.",
        );
      this.context ??= new AudioContext();
      await this.context.resume();
      if (this.media !== media || generation !== this.analysisGeneration) return;
      const stream = capture.captureStream();
      if (!stream.getAudioTracks().length)
        throw Error("Waiting for an audio capture stream.");
      const source = this.context.createMediaStreamSource(stream);
      this.analysisSource = source;
      analysis = new AudioAnalysis(this.context, source, {
        onFrame: (frame) => {
          const now = performance.now();
          if (
            generation === this.analysisGeneration && this.media === media &&
            (now - this.lastFrame >= 50 || frame.beat)
          ) {
            this.lastFrame = now;
            window.dispatchEvent(
              new CustomEvent("sleeve:features", { detail: frame }),
            );
          }
        },
        onStatus: (status) => {
          if (generation === this.analysisGeneration && this.media === media)
            window.dispatchEvent(new CustomEvent("sleeve:analysis-status", { detail: status }));
        },
      });
      this.analysis = analysis;
      await analysis.start();
      if (generation !== this.analysisGeneration) analysis.dispose();
    } catch (error) {
      analysis?.dispose();
      if (generation !== this.analysisGeneration) return;
      this.stopAnalysis();
      window.dispatchEvent(
        new CustomEvent("sleeve:analysis-status", { detail: String(error) }),
      );
    }
  }
  configure(crossfade: number) {
    this.crossfade = crossfade;
  }
  setVolume = (volume: number) => {
    this.volume = volume;
  };
  get trackCount() {
    return this.sources.length;
  }
  get currentTime() {
    return this.media?.currentTime || 0;
  }
  get playing() {
    return !!this.media && !this.media.paused && !this.media.ended;
  }
  get volume() {
    return this.gain;
  }
  set volume(value: number) {
    this.gain = Math.max(0, Math.min(1, value));
    this.levels();
    this.emit();
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.status;
  private emit() {
    this.status = {
      currentIndex: this.currentIndex,
      currentTime: this.currentTime,
      duration: Number.isFinite(this.media?.duration)
        ? this.media!.duration
        : 0,
      playing: this.playing,
      isLoaded: !!this.media && this.media.readyState >= 1,
      isBuffering:
        !!this.media && !this.media.paused && this.media.readyState < 3,
    };
    if('mediaSession' in navigator){try{navigator.mediaSession.playbackState=this.media?(this.playing?'playing':'paused'):'none';if(this.status.duration>0)navigator.mediaSession.setPositionState({duration:this.status.duration,position:Math.min(this.status.duration,this.currentTime),playbackRate:1});}catch{}}
    for (const listener of this.listeners) listener();
  }
  private observers = new WeakMap<HTMLAudioElement, () => void>();
  private release(media: HTMLAudioElement | null) {
    if (!media) return;
    this.observers.get(media)?.();
    this.observers.delete(media);
    media.onended = null;
    media.onerror = null;
    media.onplaying = null;
    media.onpause = null;
    media.ontimeupdate = null;
    media.pause();
    media.removeAttribute("src");
    media.load();
  }
  private create(index: number) {
    const source = this.sources[index];
    if (!source) return null;
    const media = new Audio(source.uri);
    media.preload = "auto";
    media.volume = this.gain;
    playbackMeasure.record({ type: "request" });
    this.observers.set(media, observeMedia(media, playbackMeasure));
    media.onplaying = () => {
      if (this.media === media) void this.analyse(media);
    };
    media.onended = () => {
      if (this.outgoing === media) { this.finishBlend(); this.emit(); return; }
      if (this.media === media) {
        if (this.currentIndex + 1 < this.trackCount)
          this.change(this.currentIndex + 1, true, false);
        else this.emit();
      }
    };
    media.ontimeupdate = () => {
      if (this.media !== media) return;
      this.prepare();
      if (this.hidden || this.outgoing?.ended) this.finishBlend();
      if (media.currentTime > 0) this.recovery.progress(media.currentTime);
      this.emit();
    };
    media.onpause = () => {
      if (this.media === media) { this.outgoing?.pause(); this.emit(); }
    };
    media.onerror = () => {
      if (this.media !== media) {
        this.emit();
        return;
      }
      const code = media.error?.code;
      this.recovery.fail({
        code: code ?? 2,
        position: media.currentTime || 0,
        seekable: Number.isFinite(media.duration) && media.duration > 0,
      });
      if (this.recovery.snapshot().state === "failed" && this.recovery.snapshot().failure?.class !== "transient") {
        window.dispatchEvent(
          new CustomEvent("sleeve:audio-error", {
            detail: "This audio file could not be played. Try another track.",
          }),
        );
      }
      this.emit();
    };
    media.load();
    return media;
  }
  private prepare() {
    if (!this.media || this.media.readyState < 3) return;
    if (!this.ahead && this.sources[this.currentIndex + 1])
      this.ahead = this.create(this.currentIndex + 1);
  }
  private levels() {
    if (this.blend) {
      const t = Math.min(1, this.blend.elapsed / this.blend.duration);
      if (this.media)
        this.media.volume = this.gain * Math.sin((t * Math.PI) / 2);
      if (this.outgoing)
        this.outgoing.volume = this.gain * Math.cos((t * Math.PI) / 2);
    } else if (this.media) this.media.volume = this.gain;
  }
  private tick() {
    const now = performance.now(),
      dt = Math.min(0.5, (now - this.last) / 1000);
    this.last = now;
    this.prepare();
    if (
      this.blend &&
      this.playing &&
      this.media &&
      this.media.readyState >= 3
    ) {
      this.blend.elapsed += dt;
      this.levels();
      if (this.blend.elapsed >= this.blend.duration) {
        this.release(this.outgoing);
        this.outgoing = null;
        this.blend = null;
        this.levels();
        this.prepare();
      }
    }
    if (
      !this.hidden &&
      !this.blend &&
      this.playing &&
      this.crossfade > 0 &&
      this.media &&
      Number.isFinite(this.media.duration) &&
      this.media.duration > this.crossfade * 2 &&
      this.media.duration - this.media.currentTime <= this.crossfade &&
      this.ahead &&
      this.ahead.readyState >= 3
    )
      this.change(this.currentIndex + 1, true, true);
    this.emit();
  }
  private change(index: number, play: boolean, fade: boolean) {
    if (!this.sources[index]) return;
    const old = this.media;
    // Reuse the active element while hidden: sequential handoff needs no fade timer.
    const reuse = this.hidden && !!old;
    const incoming = reuse ? old :
      index === this.currentIndex + 1 && this.ahead
        ? this.ahead
        : this.create(index);
    if (incoming !== this.ahead) this.release(this.ahead);
    this.ahead = null;
    this.release(this.outgoing);
    this.outgoing = null;
    this.blend = null;
    this.currentIndex = index;
    this.media = incoming;
    if (reuse && incoming) { incoming.src = this.sources[index].uri; incoming.load(); }
    if (!this.hidden && fade && play && old && !old.paused && this.crossfade > 0) {
      this.outgoing = old;
      this.blend = { elapsed: 0, duration: this.crossfade };
    } else if (old !== incoming) this.release(old);
    this.levels();
    this.recovery.skip();
    if (play) this.play();
    else this.recovery.pause();
    this.prepare();
    this.emit();
  }
  private resumeSamePart(detail: {
    position: number;
    seekable: boolean;
  }) {
    const media = this.media;
    const source = this.sources[this.currentIndex];
    if (!media || !source || !this.recovery.snapshot().playIntent) return;
    const position = detail.seekable ? detail.position : 0;
    media.pause();
    media.src = source.uri;
    media.load();
    const restore = () => {
      if (this.media !== media || !this.recovery.snapshot().playIntent) return;
      if (detail.seekable) {
        try {
          media.currentTime = position;
        } catch {}
      }
      this.play();
    };
    if (media.readyState >= 1) restore();
    else media.addEventListener("loadedmetadata", restore, { once: true });
  }
  // Only the fading audio element survives a manual replacement. Discard
  // its old queue and preloaded successor before switching media.
  replacePlaying = (uris: string[]) => {
    this.release(this.ahead);
    this.ahead = null;
    this.sources = uris.map(uri => ({uri}));
    this.change(0, true, true);
  };
  add(source: AudioSource) {
    const uri =
      typeof source === "string"
        ? source
        : source && typeof source === "object" && "uri" in source
          ? source.uri
          : undefined;
    if (!uri) throw Error("A playable audio URL is required.");
    this.sources.push({ uri });
    if (!this.media) {
      this.recovery.select();
      this.media = this.create(0);
    }
    this.prepare();
    this.emit();
  }
  insert(source: AudioSource, index: number) {
    if (index === this.trackCount) this.add(source);
    else throw Error("Insert is only supported at queue end.");
  }
  remove(index: number) {
    if (index >= 0 && index < this.currentIndex) {
      this.sources.splice(index, 1);
      this.currentIndex--;
      this.emit();
      return;
    }
    if (index <= this.currentIndex)
      throw Error("Cannot remove the active source.");
    if (index === this.currentIndex + 1) {
      this.release(this.ahead);
      this.ahead = null;
    }
    this.sources.splice(index, 1);
    this.prepare();
    this.emit();
  }
  clear() {
    this.playGeneration++;
    this.recovery.stop();
    this.stopAnalysis();
    this.release(this.media);
    this.release(this.ahead);
    this.release(this.outgoing);
    this.media = this.ahead = this.outgoing = null;
    this.blend = null;
    this.sources = [];
    this.currentIndex = 0;
    this.emit();
  }
  play() {
    if (!this.media) return;
    this.declarePlayback();
    this.recovery.play();
    const media = this.media;
    const generation = ++this.playGeneration;
    media.play().catch((error) => {
      if (this.media !== media || generation !== this.playGeneration) return;
      if (error?.name === "NotAllowedError") {
        this.recovery.fail({
          name: error.name,
          code: "permission",
          position: media.currentTime || 0,
          seekable: true,
        });
      }
      window.dispatchEvent(
        new CustomEvent("sleeve:audio-error", {
          detail: "Playback could not start. Press Play to try again.",
        }),
      );
    });
    if (this.outgoing) void this.outgoing.play().catch(() => {});
    this.emit();
  }
  pause() {
    this.playGeneration++;
    this.recovery.pause();
    this.media?.pause();
    this.outgoing?.pause();
    this.emit();
  }
  retry() {
    this.recovery.explicitRetry();
  }
  next() {
    this.change(this.currentIndex + 1, this.playing, true);
  }
  previous() {
    if (this.currentIndex === 0) void this.seekTo(0);
    else this.change(Math.max(0, this.currentIndex - 1), this.playing, true);
  }
  skipTo(index: number) {
    this.change(index, this.playing, true);
  }
  async seekTo(seconds: number) {
    if (!this.media) return;
    this.release(this.outgoing);
    this.outgoing = null;
    this.blend = null;
    this.media.currentTime = Math.max(
      0,
      Math.min(
        Number.isFinite(this.media.duration) ? this.media.duration : seconds,
        seconds,
      ),
    );
    this.levels();
    this.emit();
  }
  setActiveForLockScreen(active: boolean, metadata?: AudioMetadata) {
    if (!("mediaSession" in navigator)) return;
    if (!active) {
      navigator.mediaSession.metadata = null;
      return;
    }
    if (metadata) this.updateLockScreenMetadata(metadata);
    for (const [action, handler] of [
      ["play", () => this.play()],
      ["pause", () => this.pause()],
      ["previoustrack", () => this.previous()],
      ["nexttrack", () => this.next()],
    ] as const) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {}
    }
    try {
      navigator.mediaSession.setActionHandler("seekto", (event) => {
        if (event.seekTime !== undefined) void this.seekTo(event.seekTime);
      });
    } catch {}
  }
  updateLockScreenMetadata(metadata: AudioMetadata) {
    if ("mediaSession" in navigator)
      navigator.mediaSession.metadata = new MediaMetadata({
        title: metadata.title,
        artist: metadata.artist,
        album: metadata.albumTitle,
        artwork: metadata.artworkUrl ? [{ src: metadata.artworkUrl }] : [],
      });
  }
  clearLockScreenControls() {
    this.setActiveForLockScreen(false);
  }
  destroy() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    document.removeEventListener("visibilitychange", this.lifecycle);
    window.removeEventListener("pagehide", this.pagehide);
    window.removeEventListener("pageshow", this.lifecycle);
    this.clear();
    this.clearLockScreenControls();
    this.stopAnalysis();
    void this.context?.close();
  }
}
export function useTransport(crossfade: number) {
  const [playlist] = useState(() => new WebQueue());
  const status = useSyncExternalStore(
    playlist.subscribe,
    playlist.snapshot,
    playlist.snapshot,
  );
  useEffect(() => {
    playlist.configure(crossfade);
  }, [playlist, crossfade]);
  useEffect(() => {
    playlist.start();
    return () => playlist.destroy();
  }, [playlist]);
  return {
    playlist,
    status,
    crossfadeSupported: true,
    replacePlaying: playlist.replacePlaying,
    setVolume: playlist.setVolume,
    recovery: playlist.recovery,
  };
}
