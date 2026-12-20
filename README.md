# NammaMove

### Smart Public Transport Tracking System for Bengaluru

NammaMove is an interactive EVS project website that brings BMTC buses, Namma Metro, auto-rickshaws and cabs into one city transport dashboard. It combines real Bengaluru geography, an animated transport simulation and a claymorphic interface to demonstrate how smarter journey planning can encourage sustainable urban mobility.

**Project status:** Runnable Next.js prototype. The roadmap below includes future work. All vehicle data is simulated.

## Current demo

The full-window Live map opens with 70 simulated vehicles by default. From All transport, choose BMTC buses, then BMSIT to show campus services. Select a direction in the route menu, then tap a bus to inspect the ordered stops. Select Namma Metro to see all four lines, then choose a line to zoom to its operating section. Search for a station or vehicle to open its details. Vehicles stay stationary when reduced motion is enabled.

- The map covers the [BMRCL operating corridors](https://english.bmrc.co.in/about-us/) and 12 selected BMTC service variants. The Purple, Green, Yellow and Pink sections have 37, 32, 16 and 6 stops respectively, with 88 distinct stations.
- `src/metro.json` contains ordered stations and paths split at station coordinates from the [India_GTFS Bengaluru Metro archive](https://github.com/reclaimchennai/India_GTFS/tree/main/karnataka) by [India Metro](https://metro.reclaim.city/). Auto and cab paths in `src/roads.json` were generated with [OSRM](https://project-osrm.org/). The geographic data files derive from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) and are available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Geometry is approximate. Trains reverse at the line ends. Road vehicles restart their trips.
- The planner uses the nearest modeled stops. It supports metro transfers at Majestic, RV Road and Jayadeva Hospital and adds walking or auto connections. Fares, congestion, passenger loads and emissions factors are teaching assumptions. See Eco impact for the calculations.

## Stop and station arrivals

Select a stop on the map or from an ordered route list. The board shows each modeled vehicle’s next visit in time order, with its route or line, destination, countdown and estimated IST time. The list uses the whole fleet even when a different route is highlighted. Tap a service to follow it.

Bus visits match the GTFS stop ID to distinguish platforms. Metro interchanges combine all lines at the station. Estimates include intervening travel, dwell time and the current traffic multiplier for buses. Departures from the start of a bus route and later runs are labeled separately. Times reflect the simulation and are independent of operator timetables.

## BMTC coverage

The [India_GTFS Bengaluru bus archive](https://github.com/reclaimchennai/India_GTFS/tree/main/karnataka) combines [Vonter BMTC](https://github.com/Vonter/bmtc-gtfs) and BMTC app data. This selection in `src/bmtc.json` is adapted under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The snapshot contains 23 directional paths and 710 distinct stop IDs. Each direction uses a representative trip from the most frequent shape for that variant, split by GTFS stop distances. Nine segments were shortened to remove apparent geometry loops. The paths are approximate and the moving fleet does not follow published schedules.

| Route | Selected connection |
| --- | --- |
| 285 | BMSIT ↔ Yelahanka Old Town |
| 285-M | BMSIT ↔ Majestic, plus Doddaballapura ↔ Majestic via Avalahalli |
| 500-D | BMSIT → Central Silk Board, plus Central Silk Board ↔ Hebbala |
| V-335E | Kadugodi ↔ Majestic |
| 401-K | Kengeri ↔ Yelahanka Old Town |
| KIA-8 | Electronic City ↔ Airport |
| 276 | Vidyaranyapura ↔ Majestic |
| 365 | Bannerughatta National Park ↔ Majestic |
| 201 | Srinagara ↔ Domlur |
| 600-F | Banashankari ↔ Attibele |

The planner compares up to three direct bus rides with access legs. It does not infer reverse service or bus-to-bus transfers.

## Problem statement

Passengers often need to consult separate services to compare buses, metro trains, autos and cabs. A unified transport interface could make available options easier to understand, help passengers plan transfers and illustrate the environmental advantages of shared transportation.

## Objectives

- Visualize selected Bengaluru public transport routes and stops on an interactive map.
- Demonstrate vehicle tracking, arrival estimates and traffic-related delays with simulated data.
- Compare journeys across multiple transport modes, including last-mile connections.
- Communicate illustrative environmental benefits of choosing shared and public transit.
- Build an approachable, responsive dashboard suitable for an EVS project demonstration.

## Planned features

| Module | Functionality |
| --- | --- |
| Overview | Active vehicles, route activity, passenger occupancy and environmental indicators |
| City map | Real Bengaluru street map with route overlays, animated vehicle markers, zoom, pan and clickable stops |
| BMTC | Selected verified bus routes and stops, simulated bus movement and arrival estimates |
| Namma Metro | Selected verified metro lines, stations, interchange points and simulated train movement |
| Autos and cabs | Simulated last-mile options, availability and indicative fares |
| Journey planner | Origin and destination search with journey comparisons by duration, cost, transfers and estimated emissions |
| Traffic monitor | Illustrative congestion, delays and service alerts |
| Eco impact | Transparent, assumption-based CO₂e comparisons between transport choices |
| Filters | Transport modes, bus variants and metro lines |

## Design direction

### Claymorphism dashboard

The interface uses soft, rounded cards, layered shadows, raised buttons and approachable typography. Keep information readable and prioritize the map rather than decorative elements.

| Token | Value | Purpose |
| --- | --- | --- |
| Forest green | `#237C59` | Primary actions and positive status |
| Mint | `#A8DDB5` | Supporting surfaces and accents |
| Cream | `#F7F3E8` | Light-mode background |
| Amber | `#F5C45F` | Traffic and warning accents |
| Slate | `#253747` | Main text and dark accents |

**Typography:** Outfit or a comparable rounded sans-serif.

### Vehicle art and animation

- Overview illustrations of BMTC buses, metro trains, Bengaluru-style autos and cabs.
- Clay-style icons and vehicle illustrations with consistent colours and proportions.
- Smooth movement along predefined paths, brief station stops and clickable vehicle information.
- The overview cards stay still when hovered or pressed. Respect reduced-motion preferences and keep controls usable with a keyboard.

### Map and navigation

Search, mode selection and Directions float above the edge-to-edge map. The menu opens Overview, Journeys, Traffic and Eco impact. Overview offers static mode cards for filtering. Select a bus or train to isolate its route, fit all stops in view and display their names in travel order. Select a stop from the list or map to inspect it, then return to the route or close the panel to restore your previous view. Close the panel with the × button, a tap on the map background or Escape. On phones, details open as a bottom sheet.

## Bengaluru transport network

- **BMTC:** Bengaluru Metropolitan Transport Corporation city buses.
- **Namma Metro:** Metro trains operated by Bangalore Metro Rail Corporation Limited (BMRCL).
- **Auto-rickshaws and cabs:** Complementary first- and last-mile transport, not government-operated services by default.
- **Walking:** Connections between nearby stops, stations and destinations.

Initial demo locations may include Majestic, Indiranagar, Whitefield, Yeshwanthpur, Banashankari, Silk Board and Electronic City. Only routes and station connections verified against suitable sources should be labelled as actual services; illustrative paths should be clearly identified.

### Real-route demonstration requirements

Use actual public-facing route numbers rather than invented identifiers such as “Route A”. Initial candidates, subject to confirming the current route variant and stop sequence before implementation:

| BMTC service | Example corridor | Reference |
| --- | --- | --- |
| 500-D | Marathahalli / Bellandur to Central Silk Board on a listed variant | [Route listing](https://moovitapp.com/index/en/public_transit-map-500_d-Bengaluru-3620-3781867-297273331-0) |
| Ex-V500D | Central Silk Board to Hebbal via the Outer Ring Road | [Reported service](https://timesofindia.indiatimes.com/city/bengaluru/bengaluru-corporations-orr-express-doesnt-stick-to-promised-time-but-cuts-short-journey-by-15-20-minutes/articleshow/123003931.cms) |
| KIA-8 | Electronic City to Kempegowda International Airport on a listed variant | [Route listing](https://www.accountable.social/bengaluru/bus/routes/kia-8) |

Model Namma Metro using its real line colours, route geometry and complete ordered station sequences for selected corridors. The [BMRCL network overview](https://english.bmrc.co.in/about-us/) lists the following operating corridors at the planning date (20 December 2026); verify the latest operating status before implementation.

| Metro line | Corridor |
| --- | --- |
| Purple | Challaghatta – Whitefield |
| Green | Madavara – Silk Institute |
| Yellow | RV Road – Delta Electronics Bommasandra |
| Pink | Suddaguntepalya – Kalena Agrahara (operating section listed by BMRCL) |

- Animate multiple trains independently along their own tracks in both directions, with scheduled station dwell periods.
- Show line, direction, previous station, next station, destination and simulated countdown on selection.
- Represent transfers only where actual operational connections are verified.
- Animate buses along road-following route geometry rather than straight lines between stops; pause at the correct stops in route order.
- Distinguish the public-facing BMTC route number from the fictional demo vehicle ID.
- Label unverified or simplified segments as illustrative; do not show under-construction segments as operational.
- Show train and bus progress using synthetic telemetry, not as official live location data.

## Next.js project structure

The Next.js App Router serves a single dashboard. The browser loads the interactive dashboard client-side because Leaflet needs the DOM. The app uses React Leaflet, Outfit, CSS variables and native progress bars. Map tiles require an internet connection.

| Path | Purpose |
| --- | --- |
| `src/app/` | App Router page, layout and responsive styles |
| `src/Dashboard.jsx` | Navigation, vehicle details, traffic and journey views |
| `src/CityMap.jsx` | OpenStreetMap tiles, interactive routes and markers |
| `src/network.js` | Fleet, route interpolation, trip and emissions calculations |
| `src/roads.json` | Sample road paths |
| `public/` | Original SVG vehicle and city illustrations |
| `src/network.test.js`, `scripts/check.mjs` | Model tests and Chrome smoke checks |

## Simulation and data model

Each selected route has an ID, mode, ordered stops and a path. Each simulated vehicle has an ID, route, position, speed, capacity, occupancy and service status. The simulation advances each vehicle along its path, pauses at stops and updates estimated arrivals based on remaining travel distance and simulated traffic conditions.

Journey comparisons use a small curated demo network. They will not promise exhaustive Bengaluru routing or real-time navigation.

| Geographic / reference data | Synthetic demo data |
| --- | --- |
| Real streets and neighbourhoods | Vehicle positions and speeds |
| Selected verified stations and stops | Occupancy and availability |
| Selected verified route geometry | Arrival times and service delays |
| City landmarks | Fare estimates and emissions assumptions |

The Traffic page explains the simulated vehicle data and estimates. Do not imply a live connection to BMTC, BMRCL, traffic authorities or cab operators.

## Environmental impact methodology

For illustrative passenger journeys:

`Estimated CO₂e (kg) = journey distance (km) × assumed emissions factor (kg CO₂e per passenger-km)`

`Illustrative saving = baseline journey emissions − selected journey emissions`

Use documented, mode-specific assumptions and consistent units. Explain occupancy and emissions-factor choices in the dashboard, including uncertainty. For multimodal trips, sum the estimates for each journey leg. These are comparative estimates, not measured emissions or guaranteed savings.

## Demo workflow

1. Open the map.
2. Select a vehicle on the map to see its route, next stop and simulated arrival.
3. Filter the map by BMTC, Metro, auto or cab.
4. Choose an origin and destination and compare sample journeys.
5. Increase traffic congestion to demonstrate changes in estimated arrivals.
6. Open Eco Impact to compare estimated emissions.
7. Reload the page to return to the initial map.

## Development roadmap

- [x] Agree on the project concept and Bengaluru focus.
- [x] Choose a name, dashboard style and proposed feature set.
- [x] Initialize the Next.js application and design system.
- [x] Build the responsive dashboard and navigation.
- [x] Integrate the Bengaluru map and curate sample route and station data.
- [x] Create original vehicle illustrations and transport markers.
- [x] Implement vehicle movement, tracking and traffic adjustments.
- [x] Implement the multimodal journey planner and traffic demonstrator.
- [x] Add environmental calculations with documented assumptions.
- [ ] Verify precise station and road geometry and add more corridors.
- [ ] Complete testing of functionality, accessibility, responsiveness and error states.
- [ ] Prepare the final demo and deployment.

## Running the project

Use Node.js 24 and npm. From the project root run

```bash
npm ci
npm run dev
```

Visit [localhost:3000](http://localhost:3000) or the URL printed by Next.js. Run `npm test` for model tests. With the development server on port 3000 and Google Chrome installed, run `node scripts/check.mjs` for browser checks.

Use `npm run build` to compile the production app. Stop the development server before running `npm start` on the same port.

## Reference sources and attribution

- [BMTC official website](https://mybmtc.karnataka.gov.in/) — source for verifying selected bus services.
- [BMRCL official website](https://english.bmrc.co.in/) and [schematic route map](https://english.bmrc.co.in/schematic-route-map/) — source for verifying selected metro lines and stations.
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) — map data attribution. Follow the chosen tile provider's usage requirements.

NammaMove is an independent educational prototype, not an official government website and not affiliated with BMTC, BMRCL or private transport operators. It is not intended for real-time travel decisions.

## Future scope

Subject to authorized data access, the prototype could be extended with official transit feeds, real GPS updates, improved arrival prediction, accessible route planning, and additional modes of transport.
# NammaMove
