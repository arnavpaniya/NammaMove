import { useCallback, useEffect, useState } from "react";
import {
  LayoutGrid,
  Map,
  Route,
  TrafficCone,
  Leaf,
  Search,
  MapPin,
  Users,
  Clock3,
  BusFront,
  Menu,
  X,
  ArrowRight,
  ArrowUpDown,
  ChevronRight,
} from "lucide-react";
import {
  modes,
  labels,
  colors,
  places,
  fleet,
  upcomingVisits,
  buses,
  matches,
  traffic,
  locate,
  journeys,
  factors,
} from "./network";
import CityMap from "./CityMap";
const pages = ["Overview", "Live map", "Journeys", "Traffic", "Eco impact"];
const nav = [LayoutGrid, Map, Route, TrafficCone, Leaf];
const majestic = places.findIndex(
  (p) => p.r.key === "purple" && p.name === "Majestic",
);
const indiranagar = places.findIndex(
  (p) => p.r.key === "purple" && p.name === "Indiranagar",
);
const stopOptions = places.map((p, i) => (
  <option key={i} value={i}>
    {p.name} · {p.r.title}
    {p.r.mode === "bus" ? " → " + p.r.names.at(-1) : ""}
  </option>
));
const duration = (s) => Math.ceil(s / 60) + " min";
const arrivalClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
});
function ArrivalBoard({ point, vehicles, delay, choose }) {
  const visits = upcomingVisits(point, vehicles, delay);
  const now = Date.now();
  return (
    <div className="arrivalBoard">
      <div className="row">
        <strong>Upcoming services</strong>
        <small>Estimated · IST</small>
      </div>
      {!visits.length && <p>No upcoming services at this stop.</p>}
      {visits.map(({ vehicle, seconds, destination, nextRun, departure }) => {
        const { r, id } = vehicle;
        const label = r.mode === "bus" ? "BMTC " + r.title : r.title;
        return (
          <button className="arrival" key={id} onClick={() => choose(id)}>
            <div>
              <strong>
                <i style={{ background: r.color || colors.bus }} />
                {label}
              </strong>
              <div>
                {departure ? "Departs for " : "To "}
                {destination}
              </div>
              <small>
                {id}
                {nextRun && !departure
                  ? r.mode === "metro"
                    ? " · Return trip"
                    : " · Next run"
                  : ""}
              </small>
            </div>
            <div>
              <b>
                {seconds === 0
                  ? "At stop"
                  : seconds < 60
                    ? "<1 min"
                    : duration(seconds)}
              </b>
              <small>{arrivalClock.format(now + seconds * 1000)}</small>
            </div>
          </button>
        );
      })}
    </div>
  );
}
function Details({
  vehicle: v,
  point,
  plan,
  close,
  vehicles,
  choose,
  delay,
  inspect,
}) {
  if (point) {
    return (
      <section className="panel details">
        <div className="row">
          <h2>Stop details</h2>
          <button aria-label="Close stop" onClick={close}>
            <X />
          </button>
        </div>
        {v && (
          <button className="backToRoute" onClick={() => choose(v.id)}>
            ← Back to {v.r.title}
          </button>
        )}
        <h3>{point.name}</h3>
        {point.r.key ? (
          <ArrivalBoard {...{ point, vehicles, delay, choose }} />
        ) : (
          <p>{point.r.title} pickup point</p>
        )}
        <button className="primary" onClick={() => plan(point)}>
          Plan trip here <ArrowRight />
        </button>
      </section>
    );
  }
  const { r, id, load } = v;
  return (
    <section
      className="panel details"
      style={{ "--accent": r.color || colors[r.mode] }}
    >
      <div className="row">
        <h2>Vehicle details</h2>
        <span className="status">
          <i />
          {v.seconds ? "Moving" : "At stop"}
        </span>
        <button onClick={close} aria-label="Close vehicle details">
          <X />
        </button>
      </div>
      <div
        className={"scene " + r.mode}
        style={
          r.color
            ? { "--tint": "color-mix(in srgb, " + r.color + " 26%, white)" }
            : undefined
        }
      >
        <img src={"/" + r.mode + ".svg#" + (r.key || r.mode)} alt="" />
      </div>
      <div className="row">
        <h3>
          {r.mode === "bus" ? "BMTC " : ""}
          {r.title}
        </h3>
        <small>{id}</small>
      </div>
      <p className="direction">Towards {v.end}</p>
      {r.key && (
        <details open className="routeStops" key={r.key}>
          <summary>
            {r.names.length} stops · {r.title}
          </summary>
          <ol>
            {places
              .filter((p) => p.r === r)
              .sort((a, b) => (v.reverse ? b.i - a.i : a.i - b.i))
              .map((p) => (
                <li
                  key={p.i}
                  aria-current={v.nextIndex === p.i ? "step" : undefined}
                >
                  <button onClick={() => inspect(p)}>{p.name}</button>
                </li>
              ))}
          </ol>
        </details>
      )}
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
        onClick={() =>
          plan(places.find((p) => p.r === r && p.i === v.nextIndex))
        }
      >
        <Route /> Plan a journey <ChevronRight />
      </button>
    </section>
  );
}
export default function Dashboard() {
  const [filter, setFilter] = useState("all");
  const [conditionName, setCondition] = useState("Moderate");
  const [page, go] = useState(1),
    [menu, open] = useState(false),
    [q, search] = useState(""),
    [show, results] = useState(false);
  const [running] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [time, tick] = useState({ rail: 0, road: 0 }),
    [id, select] = useState(null),
    [point, stop] = useState(null),
    [focus, zoom] = useState(null);

  const [from, start] = useState(majestic),
    [to, end] = useState(indiranagar);
  const delay = traffic[conditionName];
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () =>
        tick((t) => ({
          rail: t.rail + 0.2,
          road: t.road + 0.2 / delay,
        })),
      200,
    );
    return () => clearInterval(timer);
  }, [running, delay]);
  const all = fleet
    .filter((v) => v.batch < 4)
    .map((v) => locate(v, v.r.mode === "metro" ? time.rail : time.road));
  const visible = all.filter((v) => matches(v.r, filter));
  const vehicle = all.find((v) => v.id === id);
  const activeMode = filter === "all" ? "all" : visible[0].r.mode;
  function choose(key) {
    select(key);
    stop(null);
  }
  const dismiss = useCallback(() => {
    select(null);
    stop(null);
    open(false);
    results(false);
  }, []);
  useEffect(() => {
    const escape = (e) => {
      if (e.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [dismiss]);
  function change(m) {
    setFilter(m);
    zoom(null);
    choose(null);
  }
  function plan(p) {
    const n = places.indexOf(p);
    if (from === n) start(n === majestic ? indiranagar : majestic);
    end(n);
    go(2);
  }
  const options =
    page === 2 || page === 4 ? journeys(places[from], places[to], delay) : [];
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(timer);
  }, []);
  const clock = now.toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
  const condition = (
    <select
      aria-label="Traffic"
      value={conditionName}
      onChange={(e) => setCondition(e.target.value)}
    >
      {Object.keys(traffic).map((k) => (
        <option key={k}>{k}</option>
      ))}
    </select>
  );
  const selectStop = useCallback((p) => {
    stop(p);
  }, []);

  const picker = (label, n, fn) => (
    <label>
      {label}
      <select value={n} onChange={(e) => fn(+e.target.value)}>
        {stopOptions}
      </select>
    </label>
  );
  return (
    <div className={page === 1 ? "app fullscreen" : "app"}>
      <header>
        <button
          className="mobile"
          aria-label="Menu"
          aria-expanded={menu}
          onClick={() => open(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        <button
          className="brand"
          aria-label="NammaMove overview"
          onClick={() => {
            dismiss();
            go(0);
          }}
        >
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
              {q.trim() &&
                buses
                  .filter((r) =>
                    r.description
                      .toLowerCase()
                      .includes(q.trim().toLowerCase()),
                  )
                  .map((r) => (
                    <button
                      key={r.key}
                      onClick={() => {
                        change(r.key);
                        go(1);
                        results(false);
                        search("");
                      }}
                    >
                      <BusFront size={16} />
                      {r.description}
                    </button>
                  ))}
              {[...places, ...all]
                .filter((x) =>
                  [x.name, x.id, x.r.title, labels[x.r.mode]]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.trim().toLowerCase()),
                )
                .slice(0, 60)
                .map((x, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      change(x.r.key || x.r.mode);
                      if (x.id) choose(x.id);
                      else stop(x);
                      zoom({ ...x });
                      go(1);
                      results(false);
                      search("");
                    }}
                  >
                    {x.name || x.id} · {x.r.title}
                    {x.r.mode === "bus" ? " → " + x.r.names.at(-1) : ""}
                  </button>
                ))}
              <small>No matches</small>
            </div>
          )}
        </div>
      </header>
      {page === 1 && (
        <div className="mapActions">
          <select
            aria-label="Transport mode"
            value={activeMode}
            onChange={(e) => change(e.target.value)}
          >
            <option value="all">All transport</option>
            {modes.map((m) => (
              <option key={m} value={m}>
                {labels[m]}
              </option>
            ))}
          </select>
          <button
            className="primary"
            aria-label="Directions"
            onClick={() => {
              dismiss();
              go(2);
            }}
          >
            <Route />
            <span>Directions</span>
          </button>
        </div>
      )}
      <aside className={menu ? "open" : ""}>
        <nav>
          {pages.map((label, i) => {
            const Icon = nav[i];
            return (
              <button
                key={i}
                aria-current={i === page ? "page" : undefined}
                onClick={() => {
                  dismiss();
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
            <Clock3 /> {clock} <small>IST</small>
          </span>
        </div>
        {page === 0 && (
          <div className="cards">
            {modes.map((m) => (
              <button
                key={m}
                className={"card " + m}
                aria-pressed={m === activeMode}
                onClick={() => change(activeMode === m ? "all" : m)}
              >
                <strong>{labels[m]}</strong>
                <span>
                  <b>{all.filter((v) => v.r.mode === m).length}</b> active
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
                vehicles: vehicle?.r.key ? [vehicle] : visible,
                selected: vehicle?.id,
                selectedStop: point,
                dismiss,
                choose,
                stop: selectStop,
                focus,
              }}
            />
            {(vehicle || point) && (
              <Details
                key={point ? point.r.title + point.i : vehicle.id}
                {...{
                  vehicle,
                  point,
                  inspect: selectStop,
                  plan,
                  close: dismiss,
                  vehicles: all,
                  choose,
                  delay,
                }}
              />
            )}
          </div>
        ) : (
          <section className="panel sub">
            {(page === 2 || page === 4) && (
              <>
                <h2>{page === 2 ? "Compare journeys" : "Journey emissions"}</h2>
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
                                l.mode === "walk"
                                  ? "Walk"
                                  : l.line || labels[l.mode],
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
                  Road distances use 1.25 × straight-line distance for access
                  and direct rides. Allow four minutes per ride for pickup.
                  Fares are estimates.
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
                  light traffic. Metro times are unaffected. Vehicle locations
                  and arrival times are simulated.
                </p>
                {all.map((v) => (
                  <button
                    className="row line"
                    key={v.id}
                    onClick={() => {
                      change(v.r.key || v.r.mode);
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
          </section>
        )}
      </main>
    </div>
  );
}
