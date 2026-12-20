import test from "node:test";
import assert from "node:assert/strict";
import { fleet, locate, places, journeys, routes } from "./network.js";
test("interpolation stays finite across cycles for every vehicle", () => {
  for (const v of fleet)
    for (let t = 0; t < 6000; t += 13) {
      const state = locate(v, t);
      assert.ok(state.point.every(Number.isFinite));
      assert.ok(state.seconds >= 0 && state.progress <= 1);
    }
});
test("a train dwells at the station and reverses at its terminus", () => {
  const r = routes.metro;
  const train = { r, offset: 0, reverse: false };
  const arrival = (r.legs[0].length / r.speed) * 3600;
  assert.deepEqual(locate(train, arrival + 1).point, r.legs[0].path.at(-1));
  assert.equal(locate(train, arrival + 17).seconds, 0);
  assert.equal(locate(train, arrival + 19).next, r.names[2]);
  const cycle = (r.length / r.speed) * 3600 + 18 * r.legs.length;
  assert.equal(locate(train, cycle + 1).end, "Majestic");
});
test("traffic changes road estimates and leaves a direct train unchanged", () => {
  const trip = (d) => journeys(places[6], places[13], d);
  for (const mode of ["cab", "metro"]) {
    const time = (d) => trip(d).find((t) => t.legs[0].mode === mode).minutes;
    if (mode === "metro") assert.equal(time(1), time(1.85));
    else assert.ok(time(1) < time(1.85));
  }
});
test("multi-leg emissions include access rides", () => {
  const t = journeys(places[0], places[13], 1).find((t) =>
    t.legs.some((l) => l.mode === "bus"),
  );
  assert.ok(t.legs.length > 1);
  assert.equal(
    t.co2,
    t.legs.reduce(
      (total, l) =>
        total + l.distance * { auto: 0.09, bus: 0.04, walk: 0 }[l.mode],
      0,
    ),
  );
});
