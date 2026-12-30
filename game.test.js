// node game.test.js: a rock may never close the last gap, and standing still may not get you through.
var assert = require("assert"), Run = require("./game.js");
var worst = Infinity, spawned = 0, kinds = {}, idle = [];
for (var n = 0; n < 1000; n++) {
  var run = Run.create(), died = 0;
  // The balloon stands far outside, so nothing is hit and every rock falls through.
  for (var t = 0; t < Run.SECONDS; t += 1 / 60) {
    run.step(1 / 60, -9999);
    var cursor = 0, widest = 0;
    run.rocks.filter(function (o) { return Math.abs(o.y - Run.LANE) < o.r + Run.HIT; })
      .sort(function (a, b) { return (a.x - a.r) - (b.x - b.r); })
      .forEach(function (o) { widest = Math.max(widest, o.x - o.r - cursor); cursor = Math.max(cursor, o.x + o.r); kinds[o.kind] = 1; });
    worst = Math.min(worst, Math.max(widest, Run.W - cursor));
  }
  var still = Run.create();
  while (!died) if (still.step(1 / 60, Run.W / 2).some(function (e) { return e.hit; })) died = still.time;
  idle.push(died);
}
idle.sort(function (a, b) { return a - b; });
console.log("narrowest gap", worst.toFixed(1), "balloon", (Run.HIT * 2).toFixed(1), "| kinds", Object.keys(kinds).join(), "| standing still lasts", idle[500].toFixed(1) + " s");
assert(worst > Run.HIT * 2, "a gap got too narrow for the balloon");
assert.equal(Object.keys(kinds).length, 3);
assert(idle[500] < Run.SECONDS, "standing still should not work");
