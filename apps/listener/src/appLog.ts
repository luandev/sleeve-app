// Only fixed descriptions and explicitly selected diagnostics cross this boundary.
const events = {
  start: ["Info", "App", "Listening session started"],
  exception: ["Error", "Runtime", "Uncaught JavaScript exception"],
  fatal: ["Error", "Runtime", "Fatal JavaScript exception"],
  rejection: ["Error", "Runtime", "Unhandled promise rejection"],
  render: ["Error", "Interface", "Screen could not render"],
  retry: ["Info", "Interface", "Retry requested"],
  request: ["Error", "Library", "Request failed"],
  timeout: ["Warning", "Library", "Request timed out"],
  decode: ["Error", "Library", "Invalid server response"],
  load: ["Info", "Player", "Album requested"],
  queue: ["Info", "Player", "Queue update requested"],
  loadFailed: ["Error", "Player", "Could not load tracks"],
  audio: ["Error", "Player", "Audio output failed"],
  mode: ["Error", "Player", "Audio session setup failed"],
  select: ["Info", "Player", "Track selected"],
  next: ["Info", "Player", "Next track requested"],
  previous: ["Info", "Player", "Previous track requested"],
  stop: ["Info", "Player", "Stop requested"],
  playing: ["Info", "Player", "Playback started"],
  paused: ["Info", "Player", "Playback paused"],
  buffering: ["Warning", "Player", "Waiting for audio"],
  interrupted: ["Warning", "Player", "Playback interrupted"],
  failed: ["Error", "Player", "Playback recovery failed"],
  read: ["Warning", "Settings", "Could not restore preferences"],
  save: ["Error", "Settings", "Could not save preferences"],
  importFile: ["Warning", "Settings", "Could not open preset"],
  preset: ["Warning", "Settings", "Invalid preset"],
  exportFile: ["Error", "Settings", "Could not export preset"],
  local: ["Error", "Settings", "Could not open local audio"],
  visual: ["Warning", "Visuals", "Invalid visualizer message"],
} as const;

type Code = keyof typeof events;
type Details = {
  error?: unknown;
  status?: number;
  elapsed?: number;
  line?: number;
  column?: number;
  route?: string;
};
export type LogRow = Readonly<{
  id: number;
  time: number;
  code: Code;
  level: (typeof events)[Code][0];
  source: string;
  title: string;
  detail: string;
  count: number;
}>;
export const LOG_LIMIT = 100;
const classes = new Set(["Error", "TypeError", "RangeError", "ReferenceError",
  "SyntaxError", "URIError", "AbortError", "NotAllowedError", "NetworkError",
  "NotSupportedError", "TimeoutError", "SecurityError", "QuotaExceededError"]);
const routes = new Set(["albums", "sections", "tracks", "search", "health", "recommendations"]);
function describe(d: Details) {
  const parts: string[] = [];
  if (d.route && routes.has(d.route)) parts.push(d.route);
  if (d.status && Number.isInteger(d.status) && d.status >= 100 && d.status <= 599)
    parts.push("HTTP " + d.status);
  if (typeof d.elapsed === "number" && Number.isFinite(d.elapsed) && d.elapsed >= 0)
    parts.push(Math.round(d.elapsed) + " ms");
  let {line, column} = d;
  try {
    const e = d.error as {name?: string; stack?: string} | undefined;
    const name = e?.name;
    if (name && classes.has(name)) parts.push(name);
    // Ignore the message line and retain only coordinates of a JS bundle frame.
    const stack = e?.stack;
    if (!line && typeof stack === "string") {
      const frame = stack.slice(0, 4096).match(/\n[^\n]*?\.(?:js|bundle)(?:\?[^\n]*)?:(\d{1,8}):(\d{1,8})\)?\s*$/m);
      if (frame) [line, column] = [Number(frame[1]), Number(frame[2])];
    }
  } catch { /* A rejected value may have throwing accessors. */ }
  if (line && Number.isSafeInteger(line) && line > 0) {
    parts.push("line " + line + (column && Number.isSafeInteger(column) && column > 0 ? ", column " + column : ""));
  }
  return parts.join(" · ");
}

export function createAppLog() {
  let rows: readonly LogRow[] = [];
  let sequence = 0;
  const listeners = new Set<() => void>();
  function publish(next: readonly LogRow[]) {
    rows = Object.freeze(next);
    for (const notify of listeners) {
      try { notify(); } catch { /* Diagnostics must never break the caller. */ }
    }
  }
  return {
    snapshot: () => rows,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    clear: () => publish([]),
    record(code: Code, details: Details = {}) {
      if (!Object.prototype.hasOwnProperty.call(events, code)) return;
      const [level, source, title] = events[code];
      const time = Date.now();
      const detail = describe(details);
      const last = rows[0];
      const repeat = last?.code === code && last.detail === detail && time - last.time < 2000;
      const row = Object.freeze({id: ++sequence, time, code, level, source, title, detail,
        count: repeat ? last.count + 1 : 1});
      publish([row, ...rows.slice(repeat ? 1 : 0, LOG_LIMIT - (repeat ? 0 : 1))]);
    },
  };
}

export const appLog = createAppLog();

type Handler = (error: unknown, fatal?: boolean) => void;
export type NativeErrors = {
  getGlobalHandler: () => Handler;
  setGlobalHandler: (handler: Handler) => void;
};

export function installHandlers(target?: EventTarget, native?: NativeErrors) {
  const exception = (event: Event) => {
    const e = event as ErrorEvent;
    appLog.record("exception", {error: e.error, line: e.lineno, column: e.colno});
  };
  const rejection = (event: Event) =>
    appLog.record("rejection", {error: (event as PromiseRejectionEvent).reason});
  target?.addEventListener("error", exception);
  target?.addEventListener("unhandledrejection", rejection);
  const prior = native?.getGlobalHandler();
  const handler: Handler = (error, fatal) => {
    try { appLog.record(fatal ? "fatal" : "exception", {error}); }
    finally { prior?.(error, fatal); }
  };
  if (prior) native?.setGlobalHandler(handler);
  return () => {
    target?.removeEventListener("error", exception);
    target?.removeEventListener("unhandledrejection", rejection);
    if (prior && native?.getGlobalHandler() === handler) native.setGlobalHandler(prior);
  };
}
