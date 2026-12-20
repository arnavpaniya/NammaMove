import test from "node:test";
import assert from "node:assert/strict";
import {
  buses,
  fleet,
  locate,
  places,
  journeys,
  routes,
  lines,
  railJourney,
} from "./network.js";
test("interpolation stays finite across cycles for every vehicle", () => {
  for (const v of fleet)
    for (let t = 0; t < 6000; t += 13) {
      const state = locate(v, t);
      assert.ok(state.point.every(Number.isFinite));
      assert.ok(state.seconds >= 0 && state.progress <= 1);
    }
});
test("a train dwells at the station and reverses at its terminus", () => {
  const r = routes.purple;
  const train = { r, offset: 0, reverse: false };
  const arrival = (r.legs[0].length / r.speed) * 3600;
  assert.deepEqual(locate(train, arrival + 1).point, r.legs[0].path.at(-1));
  assert.equal(locate(train, arrival + 17).seconds, 0);
  assert.equal(locate(train, arrival + 19).next, r.names[2]);
  const cycle = (r.length / r.speed) * 3600 + 18 * r.legs.length;
  assert.equal(locate(train, cycle + 1).end, "Challaghatta");
});
test("traffic changes road estimates and leaves a direct train unchanged", () => {
  const trip = (d) => journeys(station("Majestic"), station("Indiranagar"), d);
  for (const mode of ["cab", "metro"]) {
    const time = (d) => trip(d).find((t) => t.legs[0].mode === mode).minutes;
    if (mode === "metro") assert.equal(time(1), time(1.85));
    else assert.ok(time(1) < time(1.85));
  }
});
test("multi-leg emissions include access rides", () => {
  const t = journeys(places[0], station("Indiranagar"), 1).find((t) =>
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
test("operating sections have complete, continuous paths and bidirectional service", () => {
  assert.deepEqual(
    lines.map((r) => r.names.length),
    [37, 32, 16, 6],
  );
  assert.equal(new Set(lines.flatMap((r) => r.names)).size, 88);
  for (const r of lines) {
    assert.equal(r.names.length, r.legs.length + 1);
    r.legs.forEach((leg, i) => {
      assert.ok(leg.length > 0);
      if (i) assert.deepEqual(leg.path[0], r.legs[i - 1].path.at(-1));
    });
    assert.equal(
      new Set(
        fleet.filter((v) => v.r === r && v.batch < 2).map((v) => v.reverse),
      ).size,
      2,
    );
  }
});
test("transfers cover all four lines and work in both directions", () => {
  const legs = railJourney("Whitefield (Kadugodi)", "Hulimavu");
  assert.deepEqual(
    legs.map((l) => l.from),
    ["Whitefield (Kadugodi)", "Majestic", "RV Road", "Jayadeva Hospital"],
  );
  assert.deepEqual(
    railJourney("Hulimavu", "Whitefield (Kadugodi)").map((l) => l.line),
    legs.map((l) => l.line).reverse(),
  );
  const trip = journeys(station("Indiranagar"), station("Electronic City"), 1);
  assert.deepEqual(
    trip.find((t) => t.legs[0].mode === "metro").legs.map((l) => l.line),
    ["Purple Line", "Green Line", "Yellow Line"],
  );
  assert.equal(railJourney("RV Road", "Electronic City").length, 1);
});

function station(name) {
  return places.find((p) => p.r.mode === "metro" && p.name === name);
}
test("BMTC paths connect all ordered stops", () => {
  assert.equal(buses.length, 23);
  assert.equal(new Set(buses.flatMap((b) => b.ids)).size, 710);
  for (const r of buses) {
    assert.equal(r.legs.length + 1, r.names.length);
    assert.equal(r.ids.length, r.names.length);
    r.legs.forEach((l, i) => {
      assert.ok(l.length > 0);
      if (i) assert.deepEqual(l.path[0], r.legs[i - 1].path.at(-1));
    });
  }
});
test("campus variants follow published directions and appear in the planner", () => {
  const campus = buses.filter((r) => r.campus);
  assert.equal(campus.length, 5);
  assert.equal(campus.filter((r) => r.title === "500-D").length, 1);
  for (const r of campus) {
    const stops = places.filter((p) => p.r === r);
    const trips = journeys(stops[0], stops.at(-1), 1);
    assert.ok(
      trips.some(
        (t) => t.legs.length === 1 && t.legs[0].line === "BMTC " + r.title,
      ),
      r.description,
    );
  }
  assert.ok(
    campus.find((r) => r.title === "285-M" && r.names[0].startsWith("BMSIT"))
      .length < 25,
  );
});
