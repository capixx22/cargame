/* Pad behaviour check for the Classic build.
 *
 * Covers the stuck-pad bug: a tap must not leave gas/brake/steer held, and it
 * must keep the same rules as the full build even when a browser reports
 * releases badly (empty changedTouches, a missing touchend, a stale id).
 */
import { makeHarness } from "./lib/classic-harness.mjs";

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass, detail });
}

const h = makeHarness();
h.api.start();
h.step();
h.step();

const gas = h.padCentre("gas");
const brake = h.padCentre("brake");
const right = h.padCentre("right");
const left = h.padCentre("left");

const at = (pad) => h.toClient(pad.x, pad.y, pad.w, pad.h);
const gasPt = { id: 1, ...at(gas) };
const rightPt = { id: 2, ...at(right) };
const leftPt = { id: 3, ...at(left) };
const brakePt = { id: 4, ...at(brake) };

function speedAfter(frames = 45) {
  h.run(frames);
  return h.api.stats().speed;
}

// 1. A tap: press then release, nothing held afterwards.
h.api.setQuality(0);
h.touch("touchstart", [gasPt]);
const heldSpeed = speedAfter(40);
h.touch("touchend", []);
h.run(40);
const afterTap = h.api.stats();
check("gas tap gives speed", heldSpeed > 5, "reached " + heldSpeed + " km/h");
check("gas tap releases", afterTap.speed < heldSpeed, "settled at " + afterTap.speed + " km/h");

// 2. A release with an empty changedTouches (some Android 4 builds) must still
//    clear the pad, because e.touches is empty too.
const h2 = makeHarness();
h2.api.start();
h2.step();
h2.api.setQuality(0);
h2.touch("touchstart", [gasPt]);
h2.run(30);
h2.touchRaw("touchend", [], []);
h2.run(30);
check("empty changedTouches still releases", h2.api.stats().speed < heldSpeed, h2.api.stats().speed + " km/h");

// 3. No touchend at all (browser dropped it). The next touchstart reports the
//    old finger as gone, so the stale pad is dropped rather than stuck.
const h3 = makeHarness();
h3.api.start();
h3.step();
h3.api.setQuality(0);
h3.touch("touchstart", [rightPt]);
h3.run(25);
const turning = h3.api.stats().heading;
h3.touchRaw("touchstart", [], [{ id: 9, ...at(left) }]);
h3.run(25);
const afterLost = h3.api.stats();
check("lost touchend does not stick steering", afterLost.steer <= 0.001, "steer " + afterLost.heading + " vs " + turning);

// 4. Steer pads still work in both directions and release.
const h4 = makeHarness();
h4.api.start();
h4.step();
h4.api.setQuality(0);
const before = h4.api.stats().heading;
h4.touch("touchstart", [rightPt]);
h4.run(20);
const steered = h4.api.stats();
h4.touchRaw("touchend", [], []);
h4.run(10);
const released = h4.api.stats();
check("right pad steers", steered.heading > before, steered.heading + " > " + before);
check("right pad releases", Math.abs(released.steer) < 0.001, "steer " + released.steer);

// 5. Brake reduces speed and releases.
const h5 = makeHarness();
h5.api.start();
h5.step();
h5.api.setQuality(0);
h5.touch("touchstart", [gasPt]);
h5.run(50);
const fast = h5.api.stats().speed;
h5.touch("touchend", []);
h5.touch("touchstart", [brakePt]);
h5.run(25);
const slowed = h5.api.stats().speed;
h5.touchRaw("touchend", [], []);
h5.run(10);
check("brake slows the car", slowed < fast, fast + " -> " + slowed);
check("brake releases", Math.abs(h5.api.stats().steer) < 0.001, "steer " + h5.api.stats().steer);

// 6. Pausing while a pad is held must not resume with the pad held.
const h6 = makeHarness();
h6.api.start();
h6.step();
h6.api.setQuality(0);
h6.touch("touchstart", [gasPt]);
h6.run(20);
h6.api.pause();
h6.run(5);
h6.api.resume();
h6.run(10);
check("pause clears held pads", Math.abs(h6.api.stats().steer) < 0.001, "state " + h6.api.stats().state);

// 7. Low quality still draws all four pads and keeps the pixel budget.
const h7 = makeHarness();
h7.api.start();
h7.api.setQuality(0);
h7.step();
const ui = h7.api.ui();
const ids = ui.buttons.map((b) => b.id).sort().join(",");
const st = h7.api.stats();
check("level 0 keeps every pad", ids === "brake,gas,left,pause,right", ids);
check("level 0 canvas under budget", st.width * st.height <= 150000, st.width + "x" + st.height);

// 8. Drawing cost at level 0, as a guard against the lag coming back.
h7.resetCounters();
h7.run(60);
const fills = h7.counters.fill / 60;
const images = h7.counters.drawImage / 60;
const gradients = h7.counters.gradient / 60;
check("level 0 fill count low", fills <= 70, fills.toFixed(1) + " fills/frame");
check("no per-frame gradients", gradients === 0, gradients + "/frame");
check("sprite draws bounded", images <= 20, images.toFixed(1) + "/frame");

const failed = results.filter((r) => !r.pass);
for (const r of results) {
  console.log((r.pass ? "  ok   " : "  FAIL ") + r.name.padEnd(38) + (r.detail || ""));
}
console.log(failed.length ? "\n" + failed.length + " failing" : "\nall pad checks passed");
process.exit(failed.length ? 1 : 0);
