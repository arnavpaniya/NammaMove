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
import {
  buses,
  busColor,
  places,
  matches,
  campusStop,
  localStops,
} from "./network";
const icons = [false, true].map((active) => {
  const size = active ? 36 : 28;
  return L.divIcon({
    className: "vehicle bus" + (active ? " selected" : ""),
    iconSize: [size, size],
    html: `<div style="--color:${busColor}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path fill-rule="evenodd" d="M3 6Q3 2 7 2H17Q21 2 21 6V18H19V21H16V18H8V21H5V18H3ZM9 4V5.5H15V4ZM5 7V12H19V7ZM8 15A1.4 1.4 0 1 0 5.2 15A1.4 1.4 0 1 0 8 15M18.8 15A1.4 1.4 0 1 0 16 15A1.4 1.4 0 1 0 18.8 15"/></svg></div>`,
  });
});
const center = [12.968, 77.608];
const areaCenter = [13.1328, 77.5709];
const campusIcon = L.divIcon({
  className: "campusMarker",
  iconSize: [118, 44],
  iconAnchor: [109, 44],
  html: '<span><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M1 8L12 3L23 8L12 13ZM5 12L12 15L19 12V17Q12 22 5 17ZM21 10H23V18H21Z"/></svg>BMSIT&amp;M</span>',
});
const nearbyLabels = new Map();
const nearbyPlatforms = new Map();
for (const p of localStops) {
  const id = p.r.ids[p.i];
  if (!nearbyPlatforms.has(id)) nearbyPlatforms.set(id, p);
  if (!nearbyLabels.has(p.name)) nearbyLabels.set(p.name, p);
}

function viewport(map, filter) {
  const { x, y } = map.getSize();
  if (filter === "area") {
    const zoom = Math.max(
      14,
      Math.min(15.6, Math.log2((Math.min(x / 0.014, y / 0.025) * 360) / 256)),
    );
    // Leave room for the campus label to the west of its stop on small screens.
    const projected = map.project(areaCenter, zoom);
    const pin = map.project(campusStop.point, zoom);
    projected.x = Math.min(projected.x, pin.x + x / 2 - 128);
    map.setView(map.unproject(projected, zoom), zoom, { animate: false });
  } else if (filter !== "all")
    map.fitBounds(
      buses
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
        .querySelector(".busFilters")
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
function Controls({ filter, focus, dismiss, route, selectedStop, homeCount }) {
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
  }, [map, filter, focus, route, selectedStop, homeCount]);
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

  const [homeCount, setHomeCount] = useState(0);
  const [failed, fail] = useState(false);
  return (
    <section className={route ? "map panel inspecting" : "map panel"}>
      <div className="busFilters">
        <button
          aria-label="Recenter on BMSIT&M area"
          aria-pressed={filter === "area"}
          onClick={() => {
            setFilter("area");
            setHomeCount((c) => c + 1);
          }}
        >
          BMSIT&amp;M
        </button>
        <select
          aria-label="BMTC route"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="area">Nearby routes</option>
          <option value="campus">Campus buses only</option>
          <option value="all">All BMTC routes</option>
          {["Campus services", "Near campus", "Across Bengaluru"].map(
            (group) => (
              <optgroup key={group} label={group}>
                {buses
                  .filter(
                    (r) =>
                      (r.campus
                        ? "Campus services"
                        : r.nearby
                          ? "Near campus"
                          : "Across Bengaluru") === group,
                  )
                  .map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.description}
                    </option>
                  ))}
              </optgroup>
            ),
          )}
        </select>
        <button aria-label="Clear bus filter" onClick={() => setFilter("all")}>
          Citywide
        </button>
      </div>
      <MapContainer
        center={filter === "area" ? areaCenter : center}
        zoom={filter === "area" ? 15 : 13}
        minZoom={8}
        maxZoom={18}
        zoomSnap={0.1}
        zoomControl={false}
        attributionControl={true}
      >
        <Controls
          homeCount={homeCount}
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
            icon={icons[Number(v.id === selected)]}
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
      {buses
        .filter((r) => matches(r, filter))
        .map(({ key, legs }) => (
          <Polyline
            key={key}
            positions={legs.flatMap((l) => l.path)}
            pathOptions={{
              color: busColor,
              weight: filter === key ? 5 : 2.5,
              opacity: filter === key ? 0.85 : 0.55,
            }}
          />
        ))}
      {(filter === "area" || filter === "campus") && (
        <Marker
          position={campusStop.point}
          icon={campusIcon}
          title="BMSIT&M campus arrivals"
          zIndexOffset={1200}
          eventHandlers={{ click: () => stop(campusStop) }}
        />
      )}
      {places
        .filter(
          (p) =>
            matches(p.r, filter) &&
            (filter !== "area" ||
              !nearbyPlatforms.has(p.r.ids[p.i]) ||
              nearbyPlatforms.get(p.r.ids[p.i]) === p) &&
            (filter === p.r.key ||
              p.name.startsWith("BMSIT") ||
              filter === "campus" ||
              zoom >= 14),
        )
        .map((p) => (
          <CircleMarker
            center={p.point}
            key={p.r.key + p.i}
            radius={zoom < 14 ? 3.5 : 5}
            pathOptions={{
              color: busColor,
              fillColor: "white",
              fillOpacity: 1,
              weight: 2.5,
            }}
            eventHandlers={{ click: () => stop(p) }}
          >
            {filter === "area" &&
            zoom >= 14 &&
            nearbyLabels.get(p.name) === p &&
            p.name !== campusStop.name &&
            p.name !== "Nagenahalli Puttenahalli Road" ? (
              <Tooltip
                key="area"
                permanent
                direction={p.point[1] > 77.5705 ? "left" : "right"}
                offset={[8, 0]}
                interactive
                bubblingMouseEvents={false}
                eventHandlers={{ click: () => stop(p) }}
                className="localStopLabel"
              >
                {p.name}
              </Tooltip>
            ) : (
              <Tooltip key="regular">
                {p.name} · {p.r.title}
              </Tooltip>
            )}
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
  const color = busColor;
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
