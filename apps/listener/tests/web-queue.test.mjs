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
