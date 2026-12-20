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
const stations = [
  [12.9757, 77.5728],
  [12.9743, 77.5842],
  [12.9797, 77.5929],
  [12.9809, 77.5979],
  [12.9755, 77.6068],
  [12.9729, 77.617],
  [12.9645, 77.6266],
  [12.9784, 77.6389],
];
const purple = stations.slice(1).map((point, i) => [
  stations[i],
  ...[
    [[12.9744, 77.578]],
    [
      [12.975, 77.588],
      [12.9787, 77.591],
    ],
    [],
    [
      [12.9806, 77.6005],
      [12.979, 77.6025],
      [12.976, 77.6046],
    ],
    [[12.9749, 77.611]],
    [
      [12.971, 77.6204],
      [12.965, 77.624],
    ],
    [
      [12.9644, 77.63],
      [12.967, 77.633],
      [12.9768, 77.637],
      [12.9782, 77.638],
    ],
  ][i],
  point,
]);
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
  bus: route(
    "bus",
    "V-335E",
    [
      "HAL Main Gate",
      "Manipal Hospital",
      "Domlur",
      "Richmond Circle",
      "Corporation",
      "Majestic",
    ],
    roads.bus,
    28,
    60,
  ),
  metro: route(
    "metro",
    "Purple Line",
    [
      "Majestic",
      "Central College",
      "Vidhana Soudha",
      "Cubbon Park",
      "MG Road",
      "Trinity",
      "Halasuru",
      "Indiranagar",
    ],
    purple,
    43,
    900,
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
export const places = Object.values(routes).flatMap((r) =>
  r.names.map((name, i) => ({
    name,
    r,
    i,
    point: i ? r.legs[i - 1].path.at(-1) : r.legs[0].path[0],
  })),
);
export const fleet = [0.48, 0.82, 0.17, 0.66, 0.97, 0.33].flatMap((offset, i) =>
  modes.map((mode) => {
    const r = routes[mode],
      reverse = mode === "metro" && i % 2 === 1;
    return {
      r,
      reverse,
      id: mode.toUpperCase() + "-" + (101 + i),
      load: Math.ceil((r.capacity * (0.64 + i * 0.13)) % r.capacity),
      offset:
        mode === "metro" ? [0.13, 0.61, 0.89, 0.34, 0.57, 0.9][i] : offset,
    };
  }),
);
export const traffic = { Light: 1, Moderate: 1.3, Heavy: 1.85 };
export function locate(v, time) {
  const { r } = v;
  const dwell = 18,
    travel = (r.length / r.speed) * 3600,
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
        next: r.names[i + Number(!reverse)],
        end: r.names[reverse ? 0 : r.names.length - 1],
        seconds: Math.max(0, duration - t),
        progress: (j + f) / r.legs.length,
      };
    }
    t -= duration + dwell;
  }
}
// Hypothetical kg CO2e per passenger-km, fixed typical loads.
export const factors = {
  bus: 0.04,
  metro: 0.025,
  auto: 0.09,
  cab: 0.18,
  walk: 0,
};
export function journeys(from, to, delay) {
  const distance = km(from.point, to.point) * 1.25;
  const options = ["auto", "cab"].map((mode) => [{ mode, distance }]);
  for (const mode of ["bus", "metro"]) {
    const r = routes[mode],
      stops = places.filter((p) => p.r === r);
    const nearest = (p) =>
      stops.reduce((a, b) =>
        km(a.point, p.point) < km(b.point, p.point) ? a : b,
      );
    const a = nearest(from),
      b = nearest(to);
    if (a === b || (mode === "bus" && a.i > b.i)) continue;
    const access = (d) => ({ mode: d < 0.7 ? "walk" : "auto", distance: d });
    options.push(
      [
        access(km(from.point, a.point) * 1.25),
        {
          mode,
          distance: r.legs
            .slice(Math.min(a.i, b.i), Math.max(a.i, b.i))
            .reduce((n, l) => n + l.length, 0),
          via: r.title + " · " + a.name + " → " + b.name,
        },
        access(km(to.point, b.point) * 1.25),
      ].filter((l) => l.distance > 0.001),
    );
  }
  return options
    .map((legs) => {
      let minutes = 0,
        cost = 0,
        co2 = 0;
      for (const { mode, distance: d } of legs) {
        minutes +=
          ((60 * d) / (routes[mode]?.speed || 5)) *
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
