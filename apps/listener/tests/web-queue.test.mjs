import { test } from "node:test";
import assert from "node:assert/strict";
import { WebQueue } from "../src/useTransport.web.ts";
class AudioStub {
  static created = [];
  constructor(uri) {
    this.src = uri;
    this.volume = 1;
    this.currentTime = 0;
    this.duration = 20;
    this.readyState = 4;
    this.paused = true;
    this.ended = false;
    AudioStub.created.push(this);
  }
  load() {}
  pause() {
    this.paused = true;
  }
  play() {
    this.paused = false;
    this.onplaying?.();
    return Promise.resolve();
  }
  removeAttribute() {
    this.src = "";
  }
}
const events = new EventTarget();
globalThis.window = Object.assign(events, { setInterval: () => 0 });
globalThis.Audio = AudioStub;
globalThis.document = Object.assign(new EventTarget(), {hidden:false});
test("manual change overlaps two sources, preserves volume and pauses both", () => {
  const queue = new WebQueue();
  queue.add("a");
  queue.add("b");
  queue.volume = 0.6;
  queue.play();
  const old = AudioStub.created[0],
    incoming = AudioStub.created[1];
  queue.next();
  assert.equal(queue.snapshot().currentIndex, 1);
  assert.equal(old.paused, false);
  assert.equal(incoming.paused, false);
  assert.equal(incoming.volume, 0);
  assert.equal(old.volume, 0.6);
  queue.blend.elapsed = 1;
  queue.levels();
  assert.ok(incoming.volume > 0 && incoming.volume < 0.6);
  assert.ok(old.volume > 0 && old.volume < 0.6);
  queue.pause();
  assert.equal(old.paused, true);
  assert.equal(incoming.paused, true);
  queue.destroy();
});
test("seeking cancels an overlap and restores the incoming track volume", async () => {
  const queue = new WebQueue();
  queue.add("c");
  queue.add("d");
  queue.volume = 0.4;
  queue.play();
  queue.next();
  const old = queue.outgoing;
  await queue.seekTo(7);
  assert.equal(queue.snapshot().currentTime, 7);
  assert.equal(queue.media.volume, 0.4);
  assert.equal(queue.outgoing, null);
  assert.equal(old.paused, true);
  queue.destroy();
});
test("buffering incoming audio does not fade away the outgoing record", () => {
  const queue = new WebQueue();
  queue.add("e");
  queue.add("f");
  queue.play();
  queue.next();
  queue.media.readyState = 1;
  const previous = queue.blend.elapsed;
  queue.tick();
  assert.equal(queue.blend.elapsed, previous);
  queue.destroy();
});
test("successor prefetch waits until the current clock can advance", () => {
  const queue = new WebQueue();
  queue.add("slow-current");
  queue.media.readyState = 1;
  const created = AudioStub.created.length;
  queue.add("slow-next");
  assert.equal(AudioStub.created.length, created);
  queue.media.readyState = 3;
  queue.tick();
  assert.equal(AudioStub.created.length, created + 1);
  queue.destroy();
});
test("a buffered successor starts its overlap near the outgoing track end", () => {
  const queue = new WebQueue();
  queue.add("g");
  queue.add("h");
  queue.play();
  const outgoing = queue.media;
  outgoing.currentTime = 18.5;
  queue.tick();
  assert.equal(queue.currentIndex, 1);
  assert.equal(queue.outgoing, outgoing);
  assert.equal(outgoing.paused, false);
  queue.blend.elapsed = 2;
  queue.tick();
  assert.equal(queue.outgoing, null);
  assert.equal(outgoing.paused, true);
  queue.destroy();
});

function hidden(value) {
  document.hidden = value;
  document.dispatchEvent(new Event("visibilitychange"));
}
function queuePair() {
  const q = new WebQueue(); q.start(); q.add("synthetic:first"); q.add("synthetic:next"); q.volume=0.6; q.play(); return q;
}
test("hiding mid-overlap restores audible incoming audio without another timer tick", () => {
  const q=queuePair(); q.next(); const outgoing=q.outgoing;
  assert.equal(q.media.volume,0);
  hidden(true);
  assert.equal(q.media.volume,0.6); assert.equal(outgoing.paused,true); assert.equal(q.blend,null);
  q.pause(); hidden(false); assert.equal(q.playing,false);
  q.destroy();
});
test("outgoing ended event settles an overlap even without visibility or timer callbacks", () => {
  const q=queuePair(); q.next(); const outgoing=q.outgoing;
  outgoing.ended=true; outgoing.paused=true; outgoing.onended();
  assert.equal(q.playing,true); assert.equal(q.media.volume,0.6); assert.equal(q.outgoing,null);
  q.destroy();
});
test("hidden track boundaries reuse the active element and advance from media events", () => {
  const q=queuePair(); hidden(true); const active=q.media;
  active.currentTime=20; active.ended=true; active.paused=true; active.onended();
  assert.equal(q.currentIndex,1); assert.equal(q.media,active); assert.equal(active.src,"synthetic:next");
  assert.equal(active.volume,0.6); assert.equal(q.blend,null);
  q.pause(); hidden(false); assert.equal(q.playing,false); q.destroy();
});
test("hidden near-end ticks do not begin a silent timer-driven overlap", () => {
  const q=queuePair(); hidden(true); q.media.currentTime=19; q.tick();
  assert.equal(q.currentIndex,0); assert.equal(q.media.volume,0.6); assert.equal(q.blend,null);
  hidden(false); q.destroy();
});
test("preserved page restoration does not resume an explicit pause", () => {
  const q=queuePair(); q.next(); q.pause();
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(q.media.volume,0.6); assert.equal(q.playing,false);
  window.dispatchEvent(new Event("pageshow")); assert.equal(q.playing,false);
  q.destroy();
});
test("released media callbacks cannot advance or analyse a later queue", () => {
  const q=queuePair(); const old=q.media; q.next(); q.finishBlend();
  assert.equal(old.onended,null); assert.equal(old.onplaying,null); assert.equal(old.ontimeupdate,null);
  q.destroy();
});

test("pause during a transient retry keeps the saved position and does not resume", () => {
  const q = queuePair();
  q.media.currentTime = 6.5;
  q.media.error = { code: 2 };
  q.media.onerror();
  assert.equal(q.recovery.snapshot().state, "interrupted");
  assert.equal(q.recovery.snapshot().position, 6.5);
  q.pause();
  assert.equal(q.playing, false);
  assert.equal(q.recovery.snapshot().playIntent, false);
  assert.equal(q.recovery.snapshot().position, 6.5);
  q.destroy();
});
test("an unsupported format fails without retrying", () => {
  const q = queuePair();
  q.media.error = { code: 4 };
  q.media.onerror();
  assert.equal(q.recovery.snapshot().state, "failed");
  assert.deepEqual(q.recovery.snapshot().actions, ["Retry", "Next"]);
  q.destroy();
});
test("a late rejected Play cannot override an explicit pause", async () => {
  const q=queuePair(); let reject; let errors=0;
  const listen=()=>errors++; window.addEventListener("sleeve:audio-error",listen);
  q.media.play=()=>new Promise((_,r)=>reject=r); q.play(); q.pause(); reject(Error("synthetic aborted play"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(q.playing,false); assert.equal(errors,0);
  window.removeEventListener("sleeve:audio-error",listen); q.destroy();
});
