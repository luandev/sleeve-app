import React, { useEffect, useState } from "react";
import { AppState, Text } from "react-native";
import { ui } from "./controls";
import { endpoint } from "./api";
import { createStatusSession } from "./card-status.mjs";

type StatusReply = {
  albumId: string;
  trackId?: string | null;
  revision: number;
  visible: string;
  spoken: string;
  etag?: string;
};

async function readStatus(albumId: string, etag: string | null, signal: AbortSignal) {
  const headers: Record<string, string> = {};
  if (etag) headers["If-None-Match"] = etag;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  const onAbort = () => controller.abort();
  if (signal.aborted) controller.abort();
  else signal.addEventListener("abort", onAbort, { once: true });
  try {
    const response = await fetch(endpoint("/api/card-status?album=" + encodeURIComponent(albumId)), {
      headers,
      signal: controller.signal,
    });
    if (response.status === 304) return { notModified: true as const, etag };
    if (!response.ok) throw new Error("Card status unavailable");
    const body = (await response.json()) as StatusReply;
    return { notModified: false as const, body, etag: response.headers.get("ETag") || body.etag || null };
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", onAbort);
  }
}

export function CardStatus({ albumId }: { albumId: string }) {
  const [shown, setShown] = useState({ albumId: "", line: "Checking card status…" });
  const line = shown.albumId === albumId ? shown.line : "Checking card status…";

  useEffect(() => {
    const session = createStatusSession();
    session.select(albumId);
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;
    let etag: string | null = null;
    const abort = new AbortController();

    const stop = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    const load = async () => {
      if (!active) return;
      try {
        const reply = await readStatus(albumId, etag, abort.signal);
        if (!active) return;
        if (reply.notModified) {
          session.acceptNotModified();
        } else {
          etag = reply.etag;
          const accepted = session.accept({ ...reply.body, generation: session.generation() });
          if (accepted.accepted && accepted.announce && accepted.spoken) {
            setShown({ albumId, line: accepted.spoken });
          }
        }
        const delay = session.nextPollMs();
        if (delay != null) timer = setTimeout(() => void load(), delay);
      } catch {
        if (active) setShown({ albumId, line: "Card status unavailable" });
      }
    };

    const onApp = (state: string) => {
      const visible = state === "active";
      session.setVisible(visible);
      if (!visible) stop();
      else void load();
    };
    const sub = AppState.addEventListener("change", onApp);
    void load();
    return () => {
      active = false;
      abort.abort();
      session.dispose();
      stop();
      sub.remove();
    };
  }, [albumId]);

  return (
    <Text accessibilityLiveRegion="polite" style={ui.note}>
      {line}
    </Text>
  );
}
