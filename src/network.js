import bmtc from "./bmtc.json" with { type: "json" };
export const busColor = "#2181db";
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
const campusName = "BMSIT College Campus Yelahanka";
export const buses = Object.entries(bmtc).map(([key, data], index) => {
  const number = data.title.split(" ")[0];
  return {
    ...route("bus", number, data.names, data.paths, 28, 60),
    key,
    variant: data.title,
    ids: data.ids,
    index,
    campus: data.names.includes(campusName),
    nearby:
      data.names.includes(campusName) ||
      data.names.includes("Nagenahalli Gate") ||
      data.names.includes("Avalahalli Doddaballapura Road"),
    description: number + " · " + data.names[0] + " → " + data.names.at(-1),
  };
});
export const matches = (r, filter) =>
  filter === "all" ||
  (filter === "area" && r.nearby) ||
  (filter === "campus" && r.campus) ||
  filter === r.key;
export const places = buses.flatMap((r) =>
  r.names.map((name, i) => ({
    name,
    r,
    i,
    point: i ? r.legs[i - 1].path.at(-1) : r.legs[0].path[0],
  })),
);
export const campusStop = places.find((p) => p.name === campusName);
export const localStops = places
  .filter((p) => km(p.point, campusStop.point) < 2)
  .sort(
    (a, b) => km(a.point, campusStop.point) - km(b.point, campusStop.point),
  );
export const fleet = [0.48, 0.17].flatMap((offset, i) =>
  buses.map((r) => ({
    r,
    id: "BUS-" + (101 + r.index + 200 * i),
    load: Math.ceil(r.capacity * (0.64 + i * 0.26)),
    offset: (offset + 0.22 + r.index * 0.137) % 1,
  })),
);
export const traffic = { Light: 1, Moderate: 1.3, Heavy: 1.85 };
const dwell = 18;
export function locate(v, time) {
  const { r } = v;
  const travel = (r.length / r.speed) * 3600,
    cycle = travel + dwell * r.legs.length;
  const elapsed = time + v.offset * cycle;
  let t = elapsed % cycle;
  for (let i = 0; i < r.legs.length; i++) {
    const { path, distances, length } = r.legs[i],
      duration = (length / r.speed) * 3600;
    if (t < duration + dwell) {
      const f = Math.min(1, t / duration),
        d = length * f;
      const k = distances.findIndex((x, n) => n > 0 && x >= d);
      const ratio =
        (d - distances[k - 1]) / (distances[k] - distances[k - 1] || 1);
      const point = path[k].map(
        (x, n) => path[k - 1][n] + (x - path[k - 1][n]) * ratio,
      );
      return {
        ...v,
        point,
        previous: r.names[i],
        nextIndex: i + 1,
        next: r.names[i + 1],
        end: r.names.at(-1),
        seconds: Math.max(0, duration - t),
        untilDeparture: duration + dwell - t,
        progress: (i + f) / r.legs.length,
      };
    }
    t -= duration + dwell;
  }
}
// Each bus repeats the same directional trip. Stop IDs distinguish platforms.
export function upcomingVisits(point, vehicles, delay) {
  const visits = [];
  const stopId = point.r.ids[point.i];
  for (const v of vehicles) {
    const { r, nextIndex } = v;
    const current = r.ids.indexOf(stopId, nextIndex);
    const target = current < 0 ? r.ids.indexOf(stopId) : current;
    if (target < 0) continue;
    let seconds = v.seconds;
    if (target !== nextIndex) {
      seconds = v.untilDeparture;
      for (let i = nextIndex; i < (current < 0 ? r.legs.length : target); i++) {
        seconds += (r.legs[i].length * 3600) / r.speed;
        if (current < 0 || i + 1 < target) seconds += dwell;
      }
      if (current < 0)
        for (let i = 0; i < target; i++) {
          seconds += (r.legs[i].length * 3600) / r.speed;
          if (i + 1 < target) seconds += dwell;
        }
    }
    visits.push({
      vehicle: v,
      seconds: seconds * delay,
      destination: r.names.at(-1),
      nextRun: current < 0,
      departure: target === 0,
    });
  }
  return visits.sort((a, b) => a.seconds - b.seconds);
}

export const emissionsPerKm = 0.04;
function ride(r, start, end) {
  const distance = r.legs
    .slice(start, end)
    .reduce((total, leg) => total + leg.length, 0);
  return {
    mode: "bus",
    line: "BMTC " + r.title,
    via: r.names[start] + " → " + r.names[end],
    distance,
    minutes: (distance * 60) / r.speed + ((end - start - 1) * dwell) / 60,
  };
}

// Match boarding and arrival areas by name. Transfers require the same platform ID.
export function journeys(from, to, delay) {
  if (from.name === to.name) return [];
  const options = [];
  const starts = places.filter((p) => p.name === from.name);
  const ends = places.filter((p) => p.name === to.name);
  for (const a of starts)
    for (const b of ends) {
      if (a.r === b.r) {
        if (a.i < b.i) options.push([ride(a.r, a.i, b.i)]);
        continue;
      }
      if (a.r.title === b.r.title) continue;
      for (let i = a.i + 1; i < a.r.ids.length; i++) {
        const j = b.r.ids.indexOf(a.r.ids[i]);
        if (j >= 0 && j < b.i)
          options.push([ride(a.r, a.i, i), ride(b.r, j, b.i)]);
      }
    }
  const seen = new Set();
  return options
    .map((legs) => {
      const distance = legs.reduce((n, l) => n + l.distance, 0);
      const minutes = Math.ceil(
        legs.reduce((n, l) => n + 4 + l.minutes * delay, 0),
      );
      return {
        legs,
        minutes,
        cost: Math.round(10 * legs.length + 2 * distance),
        co2: distance * emissionsPerKm,
      };
    })
    .sort((a, b) => a.legs.length - b.legs.length || a.minutes - b.minutes)
    .filter(({ legs }) => {
      const key = legs.map((l) => l.line).join("/");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 3);
}
