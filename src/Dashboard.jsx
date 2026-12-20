import { useCallback, useEffect, useState } from "react";
import {
  LayoutGrid,
  Map as MapIcon,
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
  busColor,
  campusStop,
  localStops,
  places,
  fleet,
  upcomingVisits,
  buses,
  matches,
  traffic,
  locate,
  journeys,
  emissionsPerKm,
} from "./network";
import CityMap from "./CityMap";
const pages = ["Overview", "Live map", "Journeys", "Traffic", "Eco impact"];
const nav = [LayoutGrid, MapIcon, Route, TrafficCone, Leaf];
const campus = places.indexOf(campusStop);
const majestic = places.findIndex((p) => p.name.includes("Majestic"));
const searchStops = [...new Set([...localStops, ...places])];
const stopByName = new Map();
places.forEach((p, i) => {
  if (!stopByName.has(p.name)) stopByName.set(p.name, i);
});
const stopOptions = [...stopByName]
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([name, i]) => (
    <option key={i} value={i}>
      {name}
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
        const label = "BMTC " + r.title;
        return (
          <button className="arrival" key={id} onClick={() => choose(id)}>
            <div>
              <strong>
                <i style={{ background: busColor }} />
                {label}
              </strong>
              <div>
                {departure ? "Departs for " : "To "}
                {destination}
              </div>
              <small>
                {id}
                {nextRun && !departure ? " · Next run" : ""}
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
        <ArrivalBoard {...{ point, vehicles, delay, choose }} />
        <button className="primary" onClick={() => plan(point)}>
          Plan trip here <ArrowRight />
        </button>
      </section>
    );
  }
  const { r, id, load } = v;
  return (
    <section className="panel details" style={{ "--accent": busColor }}>
      <div className="row">
        <h2>Bus details</h2>
        <span className="status">
          <i />
          {v.seconds ? "Moving" : "At stop"}
        </span>
        <button onClick={close} aria-label="Close vehicle details">
          <X />
        </button>
      </div>
      <div className="scene bus">
        <img src="/bus.svg" alt="" />
      </div>
      <div className="row">
        <h3>BMTC {r.title}</h3>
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
          {v.seconds ? duration(v.seconds * delay) : "Arrived"}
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
  const [filter, setFilter] = useState("area");
  const [conditionName, setCondition] = useState("Moderate");
  const [page, go] = useState(1),
    [menu, open] = useState(false),
    [q, search] = useState(""),
    [show, results] = useState(false);
  const [running] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [time, tick] = useState(0),
    [id, select] = useState(null),
    [point, stop] = useState(null),
    [focus, zoom] = useState(null);

  const [from, start] = useState(campus),
    [to, end] = useState(majestic);
  const delay = traffic[conditionName];
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => tick((t) => t + 0.2 / delay), 200);
    return () => clearInterval(timer);
  }, [running, delay]);
  const all = fleet.map((v) => locate(v, time));
  const query = q
    .trim()
    .toLowerCase()
    .replace(/bmsit\s*(?:&|and)\s*m/g, "bmsit");
  const visible = all.filter((v) => matches(v.r, filter));
  const vehicle = all.find((v) => v.id === id);

  function choose(key) {
    if (key) go(1);
    select(key);
    stop(null);
  }
  function switchPanel(next) {
    open(false);
    results(false);
    go(next);
  }
  const dismiss = useCallback(() => {
    go(1);
    select(null);
    stop(null);
    open(false);
    results(false);
  }, []);
  useEffect(() => {
    const escape = (e) => {
      if (e.key !== "Escape") return;
      if (menu || show) switchPanel(page);
      else if (page !== 1) switchPanel(1);
      else dismiss();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [dismiss, menu, show, page]);
  function change(m) {
    setFilter(m);
    zoom(null);
    choose(null);
  }
  function plan(p) {
    const n = stopByName.get(p.name);
    if (from === n) start(n === majestic ? campus : majestic);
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
    go(1);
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
    <div className="app fullscreen">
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
          onClick={() => switchPanel(0)}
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
            placeholder="Search stops, routes or buses"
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
              {(!query || "bmsit".includes(query)) && (
                <button
                  onClick={() => {
                    change("area");
                    go(1);
                    stop(campusStop);
                    results(false);
                    search("");
                  }}
                >
                  <MapPin /> BMSIT&amp;M · Campus arrivals
                </button>
              )}
              {q.trim() &&
                buses
                  .filter((r) => r.description.toLowerCase().includes(query))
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
              {[...searchStops, ...all]
                .filter((x) =>
                  [x.name, x.id, x.r.title, "BMTC"]
                    .join(" ")
                    .toLowerCase()
                    .includes(query),
                )
                .slice(0, 60)
                .map((x, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      change(x.r.key);
                      if (x.id) choose(x.id);
                      else stop(x);
                      zoom({ ...x });
                      go(1);
                      results(false);
                      search("");
                    }}
                  >
                    {x.name || x.id} · {x.r.title}→ {x.r.names.at(-1)}
                  </button>
                ))}
              <small>No matches</small>
            </div>
          )}
        </div>
      </header>
      {page === 1 && (
        <div className="mapActions">
          <button
            className="primary"
            aria-label="Directions"
            onClick={() => switchPanel(2)}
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
                onClick={() => switchPanel(i)}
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
      <main>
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
          {page === 1 && (vehicle || point) && (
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
        {page !== 1 && (
          <section
            key={page}
            className="panel sub mapDrawer"
            aria-labelledby="panel-title"
          >
            <div className="row drawerTitle">
              <h2 id="panel-title">
                {page === 0 ? "BMTC overview" : pages[page]}
              </h2>
              {page === 0 && (
                <small>
                  <Clock3 /> {clock} IST
                </small>
              )}
              <button aria-label="Close panel" onClick={() => switchPanel(1)}>
                <X />
              </button>
            </div>
            {page === 0 && (
              <div className="cards">
                {[
                  ["area", "BMSIT&M area"],
                  ["campus", "Campus buses"],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    className="card bus"
                    aria-pressed={filter === key}
                    onClick={() => change(key)}
                  >
                    <strong>{label}</strong>
                    <span>
                      <b>{all.filter((v) => matches(v.r, key)).length}</b>{" "}
                      active
                    </span>
                    <img src="/bus.svg" alt="" />
                  </button>
                ))}
              </div>
            )}
            {(page === 2 || page === 4) && (
              <>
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
                ) : !options.length ? (
                  <p>
                    No direct bus or single transfer connects these stops in the
                    current network.
                  </p>
                ) : (
                  options.map(({ legs, minutes, cost, co2 }, i) => (
                    <div className="result" key={i}>
                      <div>
                        <strong>{legs.map((l) => l.line).join(" → ")}</strong>
                        {legs.map((l) => (
                          <small key={l.line}>
                            {l.via} ({l.distance.toFixed(1)} km)
                          </small>
                        ))}
                      </div>
                      <b>{minutes} min</b>
                      <b>₹{cost}</b>
                      <span>{legs.length === 1 ? "Direct" : "1 transfer"}</span>
                      <b>{co2.toFixed(2)} kg CO₂e</b>
                      {page === 4 && (
                        <div className="bar">
                          <progress
                            aria-label="Bus emissions"
                            max={Math.max(...options.map((x) => x.co2))}
                            value={co2}
                          />
                        </div>
                      )}
                    </div>
                  ))
                )}
                <p>
                  Trips include four minutes of waiting per bus. Fares and
                  travel times are estimates.
                </p>
                {page === 2 ? (
                  <button className="primary" onClick={() => go(4)}>
                    Compare emissions <Leaf />
                  </button>
                ) : (
                  <>
                    <h3>How we estimate impact</h3>
                    <p>
                      We multiply the distance travelled on each bus by{" "}
                      {emissionsPerKm} kg CO₂e per passenger-km. This assumes 1
                      kg CO₂e per bus-km shared by 25 passengers. Actual
                      emissions depend on the bus, occupancy and traffic.
                    </p>
                  </>
                )}
              </>
            )}
            {page === 3 && (
              <>
                <div className="row">
                  <strong>Road conditions</strong>
                  {condition}
                </div>
                <p>
                  Road travel takes {Math.round((delay - 1) * 100)}% longer than
                  light traffic. Bus locations and arrival times are simulated.
                </p>
                {all.map((v) => (
                  <button
                    className="row line"
                    key={v.id}
                    onClick={() => {
                      change(v.r.key);
                      choose(v.id);
                      zoom({ ...v });
                      go(1);
                    }}
                  >
                    <b>{v.id}</b>
                    {v.next}
                    <span>
                      {duration(v.seconds * delay)}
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
