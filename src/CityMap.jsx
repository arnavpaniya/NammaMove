import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  CircleMarker,
  Tooltip,
  useMap,
  ZoomControl,
} from "react-leaflet";
import L from "leaflet";
import { LocateFixed, Expand, Shrink } from "lucide-react";
import { modes, colors, routes, places } from "./network";
const icons = {};
for (const mode of modes)
  for (const active of [true, false]) {
    icons[mode + active] = L.divIcon({
      className: "vehicle " + (active ? "selected" : ""),
      iconSize: active ? [50, 50] : [36, 36],
      html:
        '<div style="--color:' +
        colors[mode] +
        '"><img alt="" src="/' +
        mode +
        '.svg"></div>',
    });
  }
const center = [12.968, 77.608];
function viewport(map, filter) {
  const { x, y } = map.getSize();
  if (filter !== "all")
    map.fitBounds(
      routes[filter].legs.flatMap((l) => l.path),
      { padding: [34, 34] },
    );
  else
    map.setView(
      center,
      Math.min(
        13.7,
        Math.max(12, Math.log2((Math.min(x / 0.085, y / 0.052) * 360) / 256)),
      ),
    );
}
function Controls({ filter, focus }) {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(map.getContainer());
    viewport(map, filter);
    return () => observer.disconnect();
  }, [map, filter]);
  useEffect(() => {
    if (focus) map.setView(focus.point, 15);
  }, [map, focus]);
  return (
    <>
      <ZoomControl position="bottomleft" />
      <button
        className="locate"
        aria-label="Recenter map"
        onClick={() => viewport(map, filter)}
      >
        <LocateFixed />
      </button>
    </>
  );
}
export default function CityMap({
  filter,
  setFilter,
  vehicles,
  selected,
  choose,
  stop,
  focus,
  large,
  setLarge,
}) {
  const [failed, fail] = useState(false);
  return (
    <section className="map panel">
      <div className="mapHead">
        <h2>City map</h2>
        <div className="filters">
          {["all", ...modes].map((m, i) => (
            <button
              key={m}
              aria-pressed={filter === m}
              onClick={() => setFilter(m)}
            >
              {i > 0 && <i style={{ background: colors[m] }} />}
              {["All", "BMTC", "Metro", "Auto", "Cab"][i]}
            </button>
          ))}
        </div>
        <button
          aria-label={large ? "Exit expanded map" : "Expand map"}
          onClick={() => setLarge(!large)}
        >
          {large ? <Shrink /> : <Expand />}
        </button>
      </div>
      <MapContainer
        center={center}
        zoom={13}
        minZoom={10}
        maxZoom={18}
        zoomSnap={0.1}
        zoomControl={false}
        attributionControl={true}
      >
        <Controls filter={filter} focus={focus} />
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          eventHandlers={{
            tileerror: () => fail(true),
            tileload: () => fail(false),
          }}
        />
        {modes
          .filter((m) => filter === "all" || m === filter)
          .map((m) => (
            <Polyline
              key={m}
              positions={routes[m].legs.flatMap((l) => l.path)}
              pathOptions={{
                color: colors[m],
                weight: ["cab", "auto"].includes(m) ? 3 : 5,
                opacity: 0.85,
                dashArray: ["cab", "auto"].includes(m) ? "6 6" : null,
              }}
            />
          ))}
        {places
          .filter((p) => filter === "all" || filter === p.r.mode)
          .map((p) => (
            <CircleMarker
              center={p.point}
              key={p.r.mode + p.name}
              radius={5}
              pathOptions={{
                color: colors[p.r.mode],
                fillColor: "white",
                fillOpacity: 1,
                weight: 2.5,
              }}
              eventHandlers={{ click: () => stop(p) }}
            >
              <Tooltip>{p.name}</Tooltip>
            </CircleMarker>
          ))}
        {vehicles.map((v) => (
          <Marker
            key={v.id}
            position={v.point}
            icon={icons[v.r.mode + (v.id === selected)]}
            zIndexOffset={v.id === selected ? 1000 : 100}
            title={v.id}
            alt={v.id}
            eventHandlers={{ click: () => choose(v.id) }}
          >
            <Tooltip>
              {v.r.title} · {v.id}
            </Tooltip>
          </Marker>
        ))}
      </MapContainer>
      <small className="caption">
        {failed ? "Street tiles unavailable · " : ""}Illustrative paths ·
        Selected stops only
      </small>
    </section>
  );
}
