import {test} from "node:test";
import assert from "node:assert/strict";
import {appLog, createAppLog, installHandlers, LOG_LIMIT} from "../src/appLog.ts";

test("session log is bounded, coalesces adjacent repeats and clears subscribers' view", () => {
  const log = createAppLog();
  let updates = 0;
  const off = log.subscribe(() => { updates++; });
  for (let i = 0; i < LOG_LIMIT + 3; i++) log.record(i % 2 ? "next" : "previous");
  const before = log.snapshot();
  log.record(before[0].code);
  assert.equal(log.snapshot().length, LOG_LIMIT);
  assert.equal(log.snapshot()[0].count, 2);
  assert.equal(before[0].count, 1);
  assert.equal(log.snapshot().at(-1).id, 4);
  assert.ok(Object.isFrozen(log.snapshot()[0]));
  off();
  log.clear();
  assert.deepEqual(log.snapshot(), []);
  assert.equal(updates, LOG_LIMIT + 4);
});

test("redaction keeps diagnostic fields and drops messages, identifiers and arbitrary inputs", () => {
  const log = createAppLog();
  const secret = "private-library-canary";
  const error = new TypeError(secret);
  error.stack = secret + "\n    at callback (https://" + secret + "/file.js?token=" + secret + ":42:87)";
  log.record("request", {error, status:503, route:"tracks", elapsed:13.1, extra:secret});
  assert.equal(log.snapshot()[0].detail, "tracks · HTTP 503 · 13 ms · TypeError · line 42, column 87");
  log.record("rejection", {error:{name:secret, message:secret}, route:secret, line:secret});
  log.record("exception", {error:new Proxy({}, {get(){throw Error(secret);}})});
  log.record(secret);
  assert.equal(log.snapshot().length, 3);
  assert.ok(!JSON.stringify(log.snapshot()).includes(secret));
});

test("global listeners preserve browser defaults and detach on cleanup", () => {
  appLog.clear();
  const window = new EventTarget();
  const off = installHandlers(window);
  const event = Object.assign(new Event("error", {cancelable:true}), {lineno:12,colno:4,error:new RangeError()});
  assert.ok(window.dispatchEvent(event));
  window.dispatchEvent(Object.assign(new Event("unhandledrejection"), {reason:new SyntaxError()}));
  off();
  window.dispatchEvent(event);
  assert.deepEqual(appLog.snapshot().map(row=>row.detail), ["SyntaxError","RangeError · line 12, column 4"]);
});

test("native delegation forwards the original fatal flag and respects newer handlers", () => {
  appLog.clear();
  const calls = [];
  const previous = (...args) => calls.push(args);
  let handler = previous;
  const native = {getGlobalHandler:()=>handler,setGlobalHandler:h=>{handler=h;}};
  const off = installHandlers(undefined, native);
  const error = Error("secret");
  handler(error, true);
  assert.deepEqual(calls, [[error, true]]);
  assert.equal(appLog.snapshot()[0].code, "fatal");
  off();
  assert.equal(handler, previous);
  const again = installHandlers(undefined, native);
  const other = ()=>{};
  handler = other;
  again();
  assert.equal(handler, other);
});
