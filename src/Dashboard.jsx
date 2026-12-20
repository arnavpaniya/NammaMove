import { useEffect, useState } from "react";
import {
  LayoutGrid,
  Map,
  Route,
  TrafficCone,
  Leaf,
  Settings,
  Search,
  Moon,
  Sun,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Users,
  Clock3,
  BusFront,
  Menu,
  X,
  ArrowRight,
  ArrowUpDown,
  ChevronRight,
  Activity,
} from "lucide-react";
import {
  modes,
  labels,
  colors,
  places,
  fleet,
  traffic,
  locate,
  journeys,
  factors,
} from "./network";
import CityMap from "./CityMap";
const pages = [
  "Overview",
  "Live map",
  "Journeys",
  "Traffic",
  "Eco impact",
  "Settings",
];
const nav = [LayoutGrid, Map, Route, TrafficCone, Leaf, Settings];
const defaults = {
  dark: false,
  density: 4,
  filter: "all",
  speed: 1,
  traffic: "Moderate",
};
function saved() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem("namma-v1")) };
  } catch {
    return defaults;
  }
}
const duration = (s) => Math.ceil(s / 60) + " min";
function Details({ vehicle: v, point, plan, close, vehicles, choose, delay }) {
  if (point)
    return (
      <section className="panel details">
        <div className="row">
          <h2>Stop details</h2>
          <button aria-label="Close stop" onClick={close}>
            <X />
          </button>
        </div>
        <h3>{point.name}</h3>
        {point.r.title}
        <p>Approaching vehicles</p>
        {vehicles
          .filter((x) => x.r === point.r && x.next === point.name)
          .map((x) => (
            <button
              className="row line"
              key={x.id}
              onClick={() => choose(x.id)}
            >
              {x.id}
              <b>{duration(x.seconds * (x.r.mode === "metro" ? 1 : delay))}</b>
            </button>
          ))}
        {!vehicles.some((x) => x.r === point.r && x.next === point.name) && (
          <p>No vehicle on the preceding segment.</p>
        )}
        <button className="primary" onClick={() => plan(point)}>
          Plan trip here <ArrowRight />
        </button>
      </section>
    );
  const { r, id, load } = v;
  return (
    <section className="panel details" style={{ "--accent": colors[r.mode] }}>
      <div className="row">
        <h2>Vehicle details</h2>
        <span className="status">
          <i />
          {v.seconds ? "Moving" : "At stop"}
        </span>
      </div>
      <div className={"scene " + r.mode}>
        <img src={"/" + r.mode + ".svg"} alt="" />
      </div>
      <div className="row">
        <h3>
          {r.mode === "bus" ? "BMTC " : ""}
          {r.title}
        </h3>
        <small>{id}</small>
      </div>
      <p className="direction">Towards {v.end}</p>
      <div className="track">
        <div>
          <small>Previous stop</small>
          <strong>{v.previous}</strong>
        </div>
        <div>
          <small>{v.seconds ? "Next stop" : "At stop"}</small>
          <strong>{v.next}</strong>
        </div>
        <b>
          <Clock3 size={15} />
          {v.seconds
            ? duration(v.seconds * (r.mode === "metro" ? 1 : delay))
            : "Arrived"}
        </b>
      </div>
      <div className="row">
        <span>
          <Users size={17} /> Occupancy
        </span>
        <b>
          {load} / {r.capacity}
        </b>
      </div>
      <progress value={load} max={r.capacity} />
      <button
        className="trip"
        onClick={() => plan(places.find((p) => p.r === r && p.name === v.next))}
      >
        <Route /> Plan a journey <ChevronRight />
      </button>
    </section>
  );
}
export default function Dashboard() {
  const [prefs, set] = useState(saved),
    { dark, density, filter, speed } = prefs;
  const update = (values) => set((p) => ({ ...p, ...values }));
  const [page, go] = useState(0),
    [menu, open] = useState(false),
    [q, search] = useState(""),
    [show, results] = useState(false);
  const [running, run] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [time, tick] = useState({ rail: 0, road: 0 }),
    [id, select] = useState("BUS-101"),
    [point, stop] = useState(null),
    [focus, zoom] = useState(null);
  const [collapsed, collapse] = useState(true);
  const [from, start] = useState(6),
    [to, end] = useState(13);
  const delay = traffic[prefs.traffic];
  useEffect(() => {
    try {
      localStorage.setItem("namma-v1", JSON.stringify(prefs));
    } catch {}
  }, [prefs]);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () =>
        tick((t) => ({
          rail: t.rail + 0.2 * speed,
          road: t.road + (0.2 * speed) / delay,
        })),
      200,
    );
    return () => clearInterval(timer);
  }, [running, speed, delay]);
  const all = fleet
    .slice(0, density * 4)
    .map((v) => locate(v, v.r.mode === "metro" ? time.rail : time.road));
  const visible = all.filter((v) => filter === "all" || filter === v.r.mode);
  const vehicle = visible.find((v) => v.id === id) || visible[0];
  function choose(key) {
    select(key);
    stop(null);
    collapse(false);
  }
  function change(m) {
    update({ filter: m });
    zoom(null);
    choose((all.find((v) => v.r.mode === m) || all[0]).id);
  }
  function plan(p) {
    const n = places.indexOf(p);
    if (from === n) start(n === 6 ? 13 : 6);
    end(n);
    go(2);
  }
  function reset() {
    tick({ rail: 0, road: 0 });
    set({ ...defaults, dark });
    choose("BUS-101");
    zoom(null);
    collapse(true);
    run(false);
    go(0);
  }
  const options = journeys(places[from], places[to], delay);
  const passengers = all.reduce((n, v) => n + v.load, 0);
  const clock = new Date((8 * 3600 + time.rail) * 1000)
    .toISOString()
    .slice(11, 19);
  const condition = (
    <select
      aria-label="Traffic"
      value={prefs.traffic}
      onChange={(e) => update({ traffic: e.target.value })}
    >
      {Object.keys(traffic).map((k) => (
        <option key={k}>{k}</option>
      ))}
    </select>
  );
  const picker = (label, n, fn) => (
    <label>
      {label}
      <select value={n} onChange={(e) => fn(+e.target.value)}>
        {places.map((p, i) => (
          <option key={i} value={i}>
            {p.name} · {p.r.title}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          onClick={() => open(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        <button className="brand" onClick={() => go(0)}>
          <span>
            <BusFront size={27} />
          </span>
          Namma<em>Move</em>
        </button>
        <div
          className="search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) results(false);
          }}
        >
          <Search />
          <input
            placeholder="Search stops, routes or vehicles"
            aria-label="Search"
            value={q}
            onFocus={() => results(true)}
            onKeyDown={(e) => {
              if (e.key === "Escape") results(false);
              if (e.key === "Enter")
                e.currentTarget.parentNode.querySelector("button")?.click();
            }}
            onChange={(e) => {
              search(e.target.value);
              results(true);
            }}
          />
          {show && (
            <div className="results panel">
              {[...places, ...all]
                .filter((x) =>
                  [x.name, x.id, x.r.title, labels[x.r.mode]]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.trim().toLowerCase()),
                )
                .map((x, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      change(x.r.mode);
                      if (x.id) choose(x.id);
                      else stop(x);
                      zoom({ ...x });
                      go(1);
                      results(false);
                      search("");
                    }}
                  >
                    {x.name || x.id} · {x.r.title}
                  </button>
                ))}
              <small>No matches</small>
            </div>
          )}
        </div>
        <div className="tools">
          <button
            className="theme"
            aria-label="Toggle theme"
            onClick={() => update({ dark: !dark })}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <span className="demo" title="Simulated data only">
            <i />
            Demo mode
          </span>
        </div>
      </header>
      <aside className={menu ? "open" : ""}>
        <nav>
          {pages.map((label, i) => {
            const Icon = nav[i];
            return (
              <button
                key={i}
                aria-current={i === page ? "page" : undefined}
                onClick={() => {
                  go(i);
                  open(false);
                }}
              >
                <Icon />
                {label}
              </button>
            );
          })}
        </nav>
        <div className="city">
          <img src="/city.svg" alt="" />
          <b>
            <MapPin size={16} /> Bengaluru
          </b>
          <small>Karnataka, India</small>
        </div>
      </aside>
      <main className={page === 1 ? "large" : ""}>
        <div className="row heading">
          <h1>{page === 0 ? "City overview" : pages[page]}</h1>
          <span>
            <Clock3 /> {clock} <small>IST · Simulation</small>
          </span>
        </div>
        {page === 0 && (
          <div className="cards">
            {modes.map((m) => (
              <button
                key={m}
                className={"card " + m}
                aria-pressed={filter === m}
                onClick={() => change(filter === m ? "all" : m)}
              >
                <strong>{labels[m]}</strong>
                <span>
                  <b>{density}</b> active
                </span>
                <img src={"/" + m + ".svg"} alt="" />
              </button>
            ))}
          </div>
        )}
        {page < 2 ? (
          <div className="workspace">
            <CityMap
              {...{
                filter,
                setFilter: change,
                vehicles: visible,
                selected: point ? "" : vehicle.id,
                choose,
                stop: (p) => {
                  stop(p);
                  collapse(false);
                },
                focus,
                large: page === 1,
                setLarge: (b) => go(+b),
              }}
            />
            <button
              className="mobile-detail"
              aria-expanded={!collapsed}
              onClick={() => collapse(!collapsed)}
            >
              {point?.name || vehicle.id} · {collapsed ? "Show" : "Hide"}{" "}
              details <ChevronRight />
            </button>
            <Details
              {...{
                vehicle,
                point,
                plan,
                close: () => stop(null),
                vehicles: visible,
                choose,
                delay,
              }}
            />
          </div>
        ) : (
          <section className="panel sub">
            {(page === 2 || page === 4) && (
              <>
                <h2>
                  {page === 2 ? "Compare sample journeys" : "Journey emissions"}
                </h2>
                <div className="fields">
                  {picker("From", from, start)}
                  <button
                    aria-label="Swap"
                    onClick={() => {
                      start(to);
                      end(from);
                    }}
                  >
                    <ArrowUpDown />
                  </button>
                  {picker("To", to, end)}
                </div>
                {places[from].name === places[to].name ? (
                  <p>Choose two different places.</p>
                ) : (
                  options.map(({ legs, minutes, cost, co2 }, i) => {
                    const baseline = options.find(
                      (x) => x.legs[0].mode === "cab",
                    ).co2;
                    return (
                      <div className="result" key={i}>
                        <div>
                          <strong>
                            {legs
                              .map((l) =>
                                l.mode === "walk" ? "Walk" : labels[l.mode],
                              )
                              .join(" → ")}
                          </strong>
                          <small>
                            {legs
                              .map(
                                (l) =>
                                  (l.via || l.mode) +
                                  " (" +
                                  l.distance.toFixed(1) +
                                  " km)",
                              )
                              .join(" · ")}
                          </small>
                        </div>
                        <b>{minutes} min</b>
                        <b>₹{cost}</b>
                        <span>{legs.length - 1} transfers</span>
                        <b>{co2.toFixed(2)} kg CO₂e</b>
                        {page === 4 && (
                          <div className="bar">
                            <progress
                              max={Math.max(...options.map((x) => x.co2))}
                              value={co2}
                            />
                            {Math.abs(baseline - co2).toFixed(2)} kg{" "}
                            {co2 > baseline ? "more" : "less"} than cab
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <p>
                  Illustrative trips between selected stops. Road distances use
                  1.25 × straight-line distance for access and direct rides.
                  Allow four minutes per ride for pickup. Fares are sample
                  estimates.
                </p>
                {page === 2 ? (
                  <button className="primary" onClick={() => go(4)}>
                    Compare emissions <Leaf />
                  </button>
                ) : (
                  <>
                    <h3>How we estimate impact</h3>
                    <p>
                      We multiply each leg’s km by kg CO₂e per passenger-km and
                      add the results. Example factors use assumed average
                      loads, independent of the moving vehicles.
                    </p>
                    {Object.entries(factors).map(([m, n], i) => (
                      <div key={m} className="row line">
                        {labels[m] || "Walk"}
                        <span>
                          {
                            [
                              "1 kg ÷ 25 riders",
                              "10 kg ÷ 400 riders",
                              "0.18 kg ÷ 2 riders",
                              "0.18 kg ÷ 1 rider",
                              "No motor",
                            ][i]
                          }{" "}
                          = {n} kg/km per person
                        </span>
                      </div>
                    ))}
                    <p>
                      These hypothetical operating values illustrate shared
                      travel. Actual results vary with occupancy, electricity
                      supply and vehicle efficiency. Manufacturing is excluded.
                    </p>
                  </>
                )}
              </>
            )}
            {page === 3 && (
              <>
                <div className="row">
                  <h2>Road conditions</h2>
                  {condition}
                </div>
                <p>
                  Road travel takes {Math.round((delay - 1) * 100)}% longer than
                  light traffic. Metro times are unaffected.
                </p>
                {all.map((v) => (
                  <button
                    className="row line"
                    key={v.id}
                    onClick={() => {
                      change(v.r.mode);
                      choose(v.id);
                      zoom({ ...v });
                      go(1);
                    }}
                  >
                    <b>{v.id}</b>
                    {v.next}
                    <span>
                      {duration(v.seconds * (v.r.mode === "metro" ? 1 : delay))}
                      <ChevronRight />
                    </span>
                  </button>
                ))}
              </>
            )}
            {page === 5 && (
              <>
                <h2>Saved on this device</h2>
                <label className="row line">
                  Dark theme
                  <input
                    type="checkbox"
                    checked={dark}
                    onChange={() => update({ dark: !dark })}
                  />
                </label>
                <label className="row line">
                  Vehicles per mode
                  <select
                    value={density}
                    onChange={(e) => update({ density: +e.target.value })}
                  >
                    {[2, 4, 6].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label className="row line">
                  Map filter
                  <select
                    value={filter}
                    onChange={(e) => change(e.target.value)}
                  >
                    {["all", ...modes].map((x) => (
                      <option key={x} value={x}>
                        {labels[x] || "All"}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  NammaMove uses simulated data and approximate paths. This
                  independent educational demo is unsuitable for travel
                  decisions.
                </p>
                <button className="primary" onClick={() => set(defaults)}>
                  Restore preferences
                </button>
              </>
            )}
          </section>
        )}
        <section className="controls panel">
          <button className="primary" onClick={() => run(!running)}>
            {running ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
            {running ? "Pause" : "Play"}
          </button>
          <div className="speed">
            {[1, 2, 5, 10].map((n) => (
              <button
                key={n}
                aria-pressed={n === speed}
                onClick={() => update({ speed: n })}
              >
                {n}×
              </button>
            ))}
          </div>
          <label>
            <TrafficCone /> Traffic {condition}
          </label>
          <button onClick={reset}>
            <RotateCcw /> Reset
          </button>
        </section>
        <footer>
          <span>
            <Activity />
            {all.length} vehicles · {passengers.toLocaleString("en-IN")}{" "}
            passengers
          </span>
          Simulated data only
        </footer>
      </main>
    </div>
  );
}
