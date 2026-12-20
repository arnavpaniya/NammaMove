import { memo, useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  useMapEvent,
  ZoomControl,
} from "react-leaflet";
import L from "leaflet";
import { LocateFixed } from "lucide-react";
import { buses, colors, corridors, places, matches, lines } from "./network";
// Filled transit pictograms with cutouts that show the route color.
const symbols = {
  metro:
    '<path fill-rule="evenodd" d="M4 6Q4 2 12 2T20 6V15Q20 18 17 18L20 22H17L15.5 20H8.5L7 22H4L7 18Q4 18 4 15ZM7 6Q6 6 6 7V11H18V7Q18 6 17 6ZM9 15A1.5 1.5 0 1 0 6 15A1.5 1.5 0 1 0 9 15M18 15A1.5 1.5 0 1 0 15 15A1.5 1.5 0 1 0 18 15"/>',
  bus: '<path fill-rule="evenodd" d="M3 6Q3 2 7 2H17Q21 2 21 6V18H19V21H16V18H8V21H5V18H3ZM9 4V5.5H15V4ZM5 7V12H19V7ZM8 15A1.4 1.4 0 1 0 5.2 15A1.4 1.4 0 1 0 8 15M18.8 15A1.4 1.4 0 1 0 16 15A1.4 1.4 0 1 0 18.8 15"/>',
  auto: '<path fill-rule="evenodd" d="M3 5Q3 3 6 3H18Q21 3 21 6V17H2V14L5 7H3ZM8 7L5.5 13H10V7ZM12 7V15H15V12H18V7Z"/><circle cx="5.5" cy="19" r="2.5"/><circle cx="17.5" cy="19" r="2.5"/>',
  cab: '<path fill-rule="evenodd" d="M9 5V2H15V5H17Q19 5 20 8L22 13V20H19V18H5V20H2V13L4 8Q5 5 7 5ZM7 7L5 12H19L17 7ZM8 15A1.5 1.5 0 1 0 5 15A1.5 1.5 0 1 0 8 15M19 15A1.5 1.5 0 1 0 16 15A1.5 1.5 0 1 0 19 15"/>',
};
const icons = {};
for (const { mode, key = mode, color = colors[mode] } of corridors)
  for (const active of [true, false]) {
    const size = active ? 36 : 28;
    icons[key + active] = L.divIcon({
      className:
        "vehicle " +
        (mode === "bus" ? "bus" : key) +
        (active ? " selected" : ""),
      iconSize: [size, size],
      html: `<div style="--color:${color}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">${symbols[mode]}</svg></div>`,
    });
  }
const center = [12.968, 77.608];
function viewport(map, filter) {
  const { x, y } = map.getSize();
  if (filter !== "all")
    map.fitBounds(
      corridors
        .filter((r) => matches(r, filter))
        .flatMap((r) => r.legs.flatMap((l) => l.path)),
      {
        paddingTopLeft: [30, Math.min(145, y * 0.33)],
        paddingBottomRight: [30, 42],
        animate: false,
      },
    );
  else
    map.setView(
      center,
      Math.min(
        13.7,
        Math.max(12, Math.log2((Math.min(x / 0.085, y / 0.052) * 360) / 256)),
      ),
      { animate: false },
    );
}
function fitSelection(map, route, point) {
  const container = map.getContainer();
  const full = container.closest(".fullscreen");
  const { y } = map.getSize();
  const mobile = window.matchMedia("(max-width:940px)").matches;
  const panel = container.closest(".workspace").querySelector(".details");
  const bottom = mobile
    ? Math.max(
        0,
        container.getBoundingClientRect().bottom -
          (panel?.getBoundingClientRect().top ?? innerHeight),
      )
    : 0;
  const right = full && !mobile ? 380 : 0;
  const top = full
    ? container.parentElement
        .querySelector(".lineFilters,.busFilters")
        ?.getBoundingClientRect().bottom || (innerWidth <= 760 ? 108 : 76)
    : 0;
  const paddingTopLeft = L.point(30, Math.min(y * 0.35, top + 48));
  const paddingBottomRight = L.point(
    right + 30,
    Math.min(y * 0.52, bottom + 44),
  );
  if (point) {
    const pixel = map
      .project(point.point, 16)
      .add(paddingBottomRight.subtract(paddingTopLeft).divideBy(2));
    map.setView(map.unproject(pixel, 16), 16, { animate: false });
  } else
    map.fitBounds(
      route.legs.flatMap((l) => l.path),
      { paddingTopLeft, paddingBottomRight, animate: false },
    );
}
function Controls({ filter, focus, dismiss, route, selectedStop }) {
  const before = useRef(null);
  useMapEvent("click", dismiss);
  const map = useMap();
  useEffect(() => {
    const sizeMarkers = () =>
      map.getContainer().classList.toggle("wide-area", map.getZoom() < 12);
    map.on("zoomend", sizeMarkers);
    sizeMarkers();
    const saved = before.current;
    if (route && !saved)
      before.current = { center: map.getCenter(), zoom: map.getZoom(), filter };
    if (!route) before.current = null;
    const observer = new ResizeObserver(() => {
      map.invalidateSize({ pan: false });
      if (route) {
        fitSelection(map, route, selectedStop);
        return;
      }
      if (saved?.filter === filter) {
        map.setView(saved.center, saved.zoom, { animate: false });
        return;
      }
      if (focus) map.setView(focus.point, 15, { animate: false });
      else viewport(map, filter);
    });
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
      map.off("zoomend", sizeMarkers);
    };
  }, [map, filter, focus, route, selectedStop]);
  return (
    <>
      <ZoomControl position="bottomleft" />
      <button
        className="locate"
        aria-label="Recenter map"
        onClick={() =>
          route ? fitSelection(map, route) : viewport(map, filter)
        }
      >
        <LocateFixed />
      </button>
    </>
  );
}
export default function CityMap({
  filter,
  setFilter,
  dismiss,
  vehicles,
  selected,
  selectedStop,
  choose,
  stop,
  focus,
}) {
  const chosen = vehicles.find((v) => v.id === selected);
  const route = chosen?.r.key ? chosen.r : null;
  const metro = filter === "metro" || lines.some((r) => r.key === filter);
  const [failed, fail] = useState(false);
  return (
    <section className={route ? "map panel inspecting" : "map panel"}>
      {(filter === "bus" ||
        filter === "campus" ||
        buses.some((r) => r.key === filter)) && (
        <div className="busFilters">
          <button
            aria-pressed={filter === "campus"}
            onClick={() => setFilter("campus")}
          >
            BMSIT
          </button>
          <select
            aria-label="BMTC route"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="bus">All BMTC routes</option>
            <option value="campus">BMSIT campus routes</option>
            {[true, false].map((campus) => (
              <optgroup
                key={String(campus)}
                label={campus ? "BMSIT campus" : "Across Bengaluru"}
              >
                {buses
                  .filter((r) => r.campus === campus)
                  .map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.description}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button
            aria-label="Clear bus filter"
            onClick={() => setFilter("all")}
          >
            Clear
          </button>
        </div>
      )}
      {metro && (
        <div className="lineFilters">
          <button
            aria-pressed={filter === "metro"}
            onClick={() => setFilter("metro")}
          >
            All lines
          </button>
          {lines.map((r) => (
            <button
              key={r.key}
              aria-pressed={filter === r.key}
              onClick={() => setFilter(r.key)}
            >
              <i style={{ background: r.color }} />
              {r.title.split(" ")[0]}
            </button>
          ))}
        </div>
      )}
      <MapContainer
        center={center}
        zoom={13}
        minZoom={8}
        maxZoom={18}
        zoomSnap={0.1}
        zoomControl={false}
        attributionControl={true}
      >
        <Controls
          route={route}
          selectedStop={selectedStop}
          filter={filter}
          focus={focus}
          dismiss={dismiss}
        />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          eventHandlers={{
            tileerror: () => fail(true),
            tileload: () => fail(false),
          }}
        />
        {route ? (
          <SelectedRoute
            key={route.key}
            route={route}
            stop={stop}
            selectedStop={selectedStop}
          />
        ) : (
          <NetworkLayer filter={filter} stop={stop} />
        )}
        {(route ? [chosen] : vehicles).map((v) => (
          <Marker
            key={v.id}
            position={v.point}
            icon={icons[(v.r.key || v.r.mode) + (v.id === selected)]}
            zIndexOffset={v.id === selected ? 1000 : 100}
            title={v.id}
            alt={v.id}
            eventHandlers={{ click: () => choose(v.id) }}
          >
            {!route && (
              <Tooltip>
                {v.r.title} · {v.id}
              </Tooltip>
            )}
          </Marker>
        ))}
      </MapContainer>
      {failed && <small className="caption">Street tiles unavailable</small>}
    </section>
  );
}

const NetworkLayer = memo(function NetworkLayer({ filter, stop }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useEffect(() => {
    const update = () => setZoom(map.getZoom());
    map.on("zoomend", update);
    return () => {
      map.off("zoomend", update);
    };
  }, [map]);
  return (
    <>
      {" "}
      {corridors
        .filter((r) => matches(r, filter))
        .map(({ mode: m, key = m, color = colors[m], legs }) => (
          <Polyline
            key={key}
            positions={legs.flatMap((l) => l.path)}
            pathOptions={{
              color,
              weight:
                m === "bus" && filter !== key
                  ? 2.5
                  : ["cab", "auto"].includes(m)
                    ? 3
                    : 5,
              opacity: m === "bus" && filter !== key ? 0.55 : 0.85,
              dashArray: ["cab", "auto"].includes(m) ? "6 6" : null,
            }}
          />
        ))}
      {places
        .filter(
          (p) =>
            matches(p.r, filter) &&
            (p.r.mode !== "bus" ||
              filter === p.r.key ||
              p.name.startsWith("BMSIT") ||
              filter === "campus" ||
              zoom >= 14),
        )
        .map((p) => (
          <CircleMarker
            center={p.point}
            key={(p.r.key || p.r.mode) + p.i}
            radius={p.r.mode === "bus" && zoom < 14 ? 3.5 : 5}
            pathOptions={{
              color: p.r.color || colors[p.r.mode],
              fillColor: "white",
              fillOpacity: 1,
              weight: 2.5,
            }}
            eventHandlers={{ click: () => stop(p) }}
          >
            <Tooltip>
              {p.name} · {p.r.title}
            </Tooltip>
          </CircleMarker>
        ))}
    </>
  );
});

const SelectedRoute = memo(function SelectedRoute({
  route,
  stop,
  selectedStop,
}) {
  const color = route.color || colors.bus;
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvent("zoomend", () => setZoom(map.getZoom()));
  const stops = places.filter((p) => p.r === route);
  const midpoint = L.latLngBounds(stops.map((p) => p.point)).getCenter();
  return (
    <>
      <Polyline
        positions={route.legs.flatMap((l) => l.path)}
        pathOptions={{
          className: "activeRoute",
          color,
          weight: 6,
          opacity: 1,
          interactive: false,
        }}
      />
      {/* Draw endpoints last so dense stop clusters cannot cover their tap targets. */}
      {[...stops.slice(1, -1), stops[0], stops.at(-1)].map((p) => {
        const i = p.i;
        const terminal = i === 0 || i === stops.length - 1;
        const label = terminal || selectedStop === p || zoom >= 16;
        return (
          <CircleMarker
            key={i}
            center={p.point}
            radius={terminal || selectedStop === p ? 7 : zoom >= 14 ? 5 : 3.5}
            bubblingMouseEvents={false}
            pathOptions={{
              className: terminal ? "routeStop terminalStop" : "routeStop",
              color,
              weight: terminal ? 4 : 2,
              fillColor: "white",
              fillOpacity: 1,
            }}
            eventHandlers={{ click: () => stop(p) }}
          >
            <Tooltip
              key={String(label)}
              permanent={label}
              interactive={terminal}
              bubblingMouseEvents={false}
              eventHandlers={{ click: () => stop(p) }}
              direction={
                terminal
                  ? p.point[1] < midpoint.lng
                    ? "right"
                    : "left"
                  : "auto"
              }
              offset={
                terminal ? [4, p.point[0] >= midpoint.lat ? -16 : 16] : [0, 0]
              }
              className="stationLabel"
            >
              {p.name}
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
});
