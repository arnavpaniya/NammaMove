import test from "node:test";
import assert from "node:assert/strict";
import {
  buses,
  upcomingVisits,
  fleet,
  locate,
  places,
  journeys,
  emissionsPerKm,
} from "./network.js";
test("interpolation stays finite across cycles for every vehicle", () => {
  for (const v of fleet)
    for (let t = 0; t < 6000; t += 13) {
      const state = locate(v, t);
      assert.ok(state.point.every(Number.isFinite));
      assert.ok(state.seconds >= 0 && state.progress <= 1);
    }
});
test("BMTC paths connect all ordered stops", () => {
  assert.equal(buses.length, 28);
  assert.equal(new Set(buses.flatMap((b) => b.ids)).size, 734);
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
test("BMSIT lists campus arrivals and departures across all five directional paths", () => {
  const point = places.find((p) => p.name.startsWith("BMSIT"));
  const vehicles = fleet.map((v) => locate(v, 0));
  const rows = upcomingVisits(point, vehicles, 1.3);
  assert.equal(rows.length, 10);
  assert.equal(rows.filter((x) => x.departure).length, 6);
  assert.ok(rows.every((x, i) => !i || x.seconds >= rows[i - 1].seconds));
  assert.equal(new Set(rows.map((x) => x.vehicle.id)).size, 10);
  assert.deepEqual(
    new Set(rows.map((x) => x.vehicle.r.title)),
    new Set(["285", "285-M", "500-D"]),
  );
});
test("bus estimates include intermediate travel and dwell, and respect platform and traffic", () => {
  const r = buses.find(
    (b) => b.title === "285" && b.names[0].startsWith("BMSIT"),
  );
  const v = locate({ r, offset: 0 }, 0);
  const point = places.find((p) => p.r === r && p.i === 2);
  const opposite = places.find(
    (p) =>
      p.name === point.name &&
      p.r.mode === "bus" &&
      p.r.ids[p.i] !== point.r.ids[point.i],
  );
  const [row] = upcomingVisits(point, [v], 1.85);
  assert.ok(
    Math.abs(
      row.seconds -
        (v.seconds + 18 + (r.legs[1].length * 3600) / r.speed) * 1.85,
    ) < 0.001,
  );
  assert.deepEqual(upcomingVisits(opposite, [v], 1), []);
});

test("only buses run and every path has two active buses", () => {
  assert.equal(fleet.length, 56);
  assert.ok(fleet.every((v) => v.r.mode === "bus"));
  for (const r of buses) assert.equal(fleet.filter((v) => v.r === r).length, 2);
});
test("directions use bus-only trips with at most one shared-stop transfer", () => {
  const from = places.find((p) => p.name.startsWith("BMSIT"));
  const to = places.find((p) => p.name.includes("Majestic"));
  const trips = journeys(from, to, 1);
  assert.equal(trips[0].legs[0].line, "BMTC 285-M");
  assert.equal(trips[0].legs.length, 1);
  assert.ok(journeys(from, to, 1.85)[0].minutes > trips[0].minutes);
  assert.ok(trips.some((t) => t.legs.length === 2));
  for (const t of trips) {
    assert.ok(t.legs.every((l) => l.mode === "bus"));
    assert.equal(
      t.co2,
      t.legs.reduce((sum, l) => sum + l.distance, 0) * emissionsPerKm,
    );
  }
  assert.deepEqual(
    journeys(
      from,
      places.find((p) => p.name === "Attibele"),
      1,
    ),
    [],
  );
});
test("nearby routes include Avalahalli and Nagenahalli without mislabeling campus service", () => {
  const local = buses.filter((r) => r.nearby);
  assert.equal(local.length, 12);
  assert.deepEqual(
    new Set(local.filter((r) => !r.campus).map((r) => r.title)),
    new Set(["285-M", "285-AA", "285-A", "285-CC"]),
  );
  assert.ok(
    local
      .filter((r) => !r.campus)
      .every((r) => r.names.includes("Nagenahalli Gate")),
  );
});
