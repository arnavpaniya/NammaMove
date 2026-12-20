import bmtc from "./bmtc.json" with { type: "json" };
import rail from "./metro.json" with { type: "json" };
import roads from "./roads.json" with { type: "json" };
export const modes = ["bus", "metro", "auto", "cab"];
export const labels = {
  bus: "BMTC buses",
  metro: "Namma Metro",
  auto: "Autos",
  cab: "Cabs",
};
export const colors = {
  bus: "#2181db",
  metro: "#9351cc",
  auto: "#15975d",
  cab: "#ed9b17",
};
export const km = (a, b) =>
  Math.hypot(111.2 * (b[0] - a[0]), 108.4 * (b[1] - a[1]));
function route(mode, title, names, paths, speed, capacity) {
  const legs = paths.map((path) => {
    let distances = [0];
    for (let i = 1; i < path.length; i++)
      distances.push(distances.at(-1) + km(path[i - 1], path[i]));
    return { path, distances, length: distances.at(-1) };
  });
  return {
    mode,
    title,
    names,
    legs,
    speed,
    capacity,
    length: legs.reduce((n, l) => n + l.length, 0),
  };
}
export const routes = {
  ...Object.fromEntries(
    Object.entries(bmtc).map(([key, data], index) => {
      const number = data.title.split(" ")[0];
      return [
        key,
        {
          ...route("bus", number, data.names, data.paths, 28, 60),
          key,
          variant: data.title,
          ids: data.ids,
          index,
          campus: data.names.some((n) => n.startsWith("BMSIT")),
          description:
            number + " · " + data.names[0] + " → " + data.names.at(-1),
        },
      ];
    }),
  ),
  ...Object.fromEntries(
    Object.entries(rail).map(([key, line]) => [
      key,
      {
        ...route("metro", line.title, line.names, line.paths, 43, 900),
        key,
        color: line.color,
      },
    ]),
  ),
  auto: route(
    "auto",
    "Auto-rickshaw",
    ["Benson Town", "Cubbon Park East", "Brigade Road", "Koramangala"],
    roads.auto,
    24,
    3,
  ),
  cab: route(
    "cab",
    "City cab",
    [
      "Banashankari",
      "Lalbagh",
      "Richmond Town",
      "Indiranagar East",
      "Baiyappanahalli",
    ],
    roads.cab,
    31,
    4,
  ),
};
export const corridors = Object.values(routes);
export const lines = corridors.filter((r) => r.mode === "metro");
export const buses = corridors.filter((r) => r.mode === "bus");
export const matches = (r, filter) =>
  filter === "all" ||
  (filter === "campus" && r.campus) ||
  filter === r.mode ||
  filter === r.key;
export const places = corridors.flatMap((r) =>
  r.names.map((name, i) => ({
    name,
    r,
    i,
    point: i ? r.legs[i - 1].path.at(-1) : r.legs[0].path[0],
  })),
);
export const fleet = [0.48, 0.82, 0.17, 0.66, 0.97, 0.33].flatMap((offset, i) =>
  corridors
    .filter((r) => r.mode !== "bus" || i % 2 === 0)
    .map((r) => {
      const mode = r.mode,
        reverse = mode === "metro" && i % 2 === 1;
      return {
        r,
        reverse,
        batch: i,
        id:
          mode === "bus"
            ? "BUS-" + (101 + r.index + 100 * i)
            : (r.key || mode).toUpperCase() + "-" + (101 + i),
        load: Math.ceil((r.capacity * (0.64 + i * 0.13)) % r.capacity),
        offset:
          mode === "bus"
            ? (offset + 0.22 + r.index * 0.137) % 1
            : mode === "metro"
              ? [0.14, 0.36, 0.45, 0.12, 0.27, 0.25][i]
              : offset,
      };
    }),
);
export const traffic = { Light: 1, Moderate: 1.3, Heavy: 1.85 };
const dwell = 18;
export function locate(v, time) {
  const { r } = v;
  const travel = (r.length / r.speed) * 3600,
    cycle = travel + dwell * r.legs.length;
  const elapsed = time + v.offset * cycle;
  const reverse =
    r.mode === "metro" &&
    v.reverse !== Boolean(Math.floor(elapsed / cycle) % 2);
  let t = elapsed % cycle;
  for (let j = 0; j < r.legs.length; j++) {
    const i = reverse ? r.legs.length - 1 - j : j;
    const { path, distances, length } = r.legs[i],
      duration = (length / r.speed) * 3600;
    if (t < duration + dwell) {
      const f = Math.min(1, t / duration),
        d = length * (reverse ? 1 - f : f);
      const k = distances.findIndex((x, n) => n > 0 && x >= d);
      const ratio =
        (d - distances[k - 1]) / (distances[k] - distances[k - 1] || 1);
      const point = path[k].map(
        (x, n) => path[k - 1][n] + (x - path[k - 1][n]) * ratio,
      );
      return {
        ...v,
        reverse,
        point,
        previous: r.names[i + Number(reverse)],
        nextIndex: i + Number(!reverse),
        next: r.names[i + Number(!reverse)],
        end: r.names[reverse ? 0 : r.names.length - 1],
        seconds: Math.max(0, duration - t),
        untilDeparture: duration + dwell - t,
        progress: (j + f) / r.legs.length,
      };
    }
    t -= duration + dwell;
  }
}
// Find the next visit of each vehicle, including the remaining dwell at its current stop.
// Bus stop IDs distinguish opposite platforms. Metro interchanges share station names.
export function upcomingVisits(point, vehicles, delay) {
  const mode = point.r.mode;
  const visits = [];
  for (const v of vehicles) {
    const { r } = v;
    if (r.mode !== mode) continue;
    const serves = (i) =>
      mode === "bus"
        ? r.ids[i] === point.r.ids[point.i]
        : r.names[i] === point.name;
    const add = (seconds, reverse, nextRun, departure = false) => {
      visits.push({
        vehicle: v,
        seconds: seconds * (mode === "metro" ? 1 : delay),
        destination: r.names[reverse ? 0 : r.names.length - 1],
        nextRun,
        departure,
      });
    };
    if (serves(v.nextIndex)) {
      add(v.seconds, v.reverse, false);
      continue;
    }
    let seconds = v.untilDeparture,
      index = v.nextIndex,
      reverse = v.reverse;
    // Trains turn around at the terminal. Buses restart their assigned one-way trip.
    for (let run = 0; run < 2; run++) {
      if (run) {
        if (mode === "metro") reverse = !reverse;
        else {
          index = 0;
          if (serves(index)) {
            add(seconds, false, true, true);
            break;
          }
        }
      }
      const terminal = reverse ? 0 : r.names.length - 1;
      while (index !== terminal) {
        const leg = r.legs[reverse ? index - 1 : index];
        seconds += (3600 * leg.length) / r.speed;
        index += reverse ? -1 : 1;
        if (serves(index)) break;
        seconds += dwell;
      }
      if (serves(index)) {
        add(seconds, reverse, Boolean(run));
        break;
      }
    }
  }
  return visits.sort((a, b) => a.seconds - b.seconds);
}

// Hypothetical kg CO2e per passenger-km, fixed typical loads.
export const factors = {
  bus: 0.04,
  metro: 0.025,
  auto: 0.09,
  cab: 0.18,
  walk: 0,
};

// Each interchange is one node shared by the lines serving it.
const links = new Map();
for (const r of lines) {
  r.names.forEach((name) => links.set(name, links.get(name) || []));
  r.legs.forEach(({ length }, i) => {
    const a = r.names[i],
      b = r.names[i + 1];
    links.get(a).push({ to: b, r, length });
    links.get(b).push({ to: a, r, length });
  });
}
export function railJourney(start, end) {
  const queue = [start],
    previous = new Map([[start, null]]);
  for (const name of queue) {
    if (name === end) break;
    for (const edge of links.get(name) || []) {
      if (previous.has(edge.to)) continue;
      previous.set(edge.to, { from: name, ...edge });
      queue.push(edge.to);
    }
  }
  if (!previous.has(end)) return [];
  const edges = [];
  for (let edge = previous.get(end); edge; edge = previous.get(edge.from))
    edges.push(edge);
  const legs = [];
  for (const edge of edges.reverse()) {
    if (legs.at(-1)?.line !== edge.r.title)
      legs.push({
        mode: "metro",
        line: edge.r.title,
        from: edge.from,
        distance: 0,
      });
    const leg = legs.at(-1);
    leg.distance += edge.length;
    leg.via = leg.line + " · " + leg.from + " → " + edge.to;
  }
  return legs;
}
export function journeys(from, to, delay) {
  const distance = km(from.point, to.point) * 1.25;
  const options = ["auto", "cab"].map((mode) => [{ mode, distance }]);
  const access = (d) => ({ mode: d < 0.7 ? "walk" : "auto", distance: d });
  const railStops = places.filter((p) => p.r.mode === "metro");
  const nearest = (p) =>
    railStops.reduce((a, b) =>
      km(a.point, p.point) < km(b.point, p.point) ? a : b,
    );
  const a = nearest(from),
    b = nearest(to);
  if (a.name !== b.name)
    options.push(
      [
        access(km(from.point, a.point) * 1.25),
        ...railJourney(a.name, b.name),
        access(km(to.point, b.point) * 1.25),
      ].filter((l) => l.distance > 0.001),
    );
  // Check each direction independently. Never reverse a one-way service.
  const choices = [];
  for (const r of buses) {
    const stops = places.filter((p) => p.r === r);
    const closest = (p) =>
      stops.reduce((a, b) =>
        km(a.point, p.point) < km(b.point, p.point) ? a : b,
      );
    const start = closest(from),
      end = closest(to);
    if (start.i >= end.i) continue;
    const first = km(from.point, start.point) * 1.25,
      last = km(end.point, to.point) * 1.25;
    if (first + last > Math.max(2, distance * 0.6)) continue;
    const ride = r.legs.slice(start.i, end.i).reduce((n, l) => n + l.length, 0);
    const leg = {
      mode: "bus",
      line: "BMTC " + r.title,
      distance: ride,
      via: r.title + " · " + start.name + " → " + end.name,
    };
    choices.push({
      score: 3 * (first + last) + ride,
      legs: [access(first), leg, access(last)].filter(
        (l) => l.distance > 0.001,
      ),
    });
  }
  options.push(
    ...choices
      .sort((a, b) => a.score - b.score)
      .slice(0, 3)
      .map((c) => c.legs),
  );
  return options
    .map((legs) => {
      let minutes = 0,
        cost = 0,
        co2 = 0;
      for (const { mode, distance: d } of legs) {
        minutes +=
          ((60 * d) /
            (mode === "bus"
              ? buses[0].speed
              : mode === "metro"
                ? lines[0].speed
                : routes[mode]?.speed || 5)) *
            (["metro", "walk"].includes(mode) ? 1 : delay) +
          (mode === "walk" ? 0 : 4);
        cost += {
          walk: 0,
          bus: 10 + 2 * d,
          metro: 10 + 3 * d,
          auto: 30 + 13 * d,
          cab: 55 + 19 * d,
        }[mode];
        co2 += d * factors[mode];
      }
      return { legs, minutes: Math.ceil(minutes), cost: Math.round(cost), co2 };
    })
    .sort((a, b) => a.minutes - b.minutes);
}
