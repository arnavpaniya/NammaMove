# NammaMove

### Bengaluru BMTC bus tracking and journey planning

NammaMove is a Next.js educational prototype for exploring selected Bengaluru Metropolitan Transport Corporation (BMTC) services. Bus positions, arrival times, traffic, occupancy, fares and emissions are simulated.

## Using the map

- The map opens around BMSIT&M in Yelahanka with 24 simulated buses on 12 directional paths. Tap the green campus marker for arrivals. Use Campus buses only for direct services or Citywide to see all 56 buses. The BMSIT&M button brings you back to the area.
- Search for a route number, stop or bus ID. Tap a bus to isolate its route and see every stop in order. Close the details panel with × or Escape to return to the previous view.
- Tap a stop to see upcoming buses from all modeled routes serving that stop ID. The board lists destinations, countdowns and estimated times in IST. It accounts for intermediate stops and the traffic multiplier. Departures and later runs are labeled separately.
- Use Directions to compare bus trips. Change congestion in Traffic to see the impact on travel times. Reduced-motion users see stationary buses.

## BMTC coverage

The [India_GTFS Bengaluru bus archive](https://github.com/reclaimchennai/India_GTFS/tree/main/karnataka) combines [Vonter BMTC](https://github.com/Vonter/bmtc-gtfs) and BMTC app data. This selection in `src/bmtc.json` is adapted under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The snapshot contains 28 directional paths and 734 distinct stop IDs. Each direction uses a representative trip from the most frequent shape for that variant, split by GTFS stop distances. Ten segments were shortened to remove apparent geometry loops. The paths are approximate and the moving fleet does not follow published schedules.

| Route | Selected connection |
| --- | --- |
| 285 | BMSIT ↔ Yelahanka Old Town |
| 285-A | Nagadasanahalli ↔ KR Market via Nagenahalli Gate |
| 285-AA | Rajanukunte ↔ Majestic via Avalahalli |
| 285-CC | Chikka Tumkur → Hebbala via Avalahalli |
| 285-M | BMSIT ↔ Majestic, plus Doddaballapura ↔ Majestic via Avalahalli |
| 500-D | BMSIT → Central Silk Board, plus Central Silk Board ↔ Hebbala |
| V-335E | Kadugodi ↔ Majestic |
| 401-K | Kengeri ↔ Yelahanka Old Town |
| KIA-8 | Electronic City ↔ Airport |
| 276 | Vidyaranyapura ↔ Majestic |
| 365 | Bannerughatta National Park ↔ Majestic |
| 201 | Srinagara ↔ Domlur |
| 600-F | Banashankari ↔ Attibele |

## Journey estimates

The planner matches the origin and destination by stop name and checks the published direction of each route. It compares up to three direct or single-transfer bus options. Transfers require a shared stop ID. A trip outside this limited network may have no results.

Travel times assume 28 km/h before traffic, 18 seconds at intermediate stops and four minutes of waiting per boarding. Estimated fares use ₹10 per boarding and ₹2 per kilometre. Eco impact sums the distance of each bus leg and multiplies it by 0.04 kg CO₂e per passenger-km, assuming 1 kg CO₂e per bus-km shared among 25 riders. These figures illustrate the model and are independent of operator schedules and fares.

## Next.js project structure

The Next.js App Router serves a single dashboard. The browser loads the interactive dashboard client-side because Leaflet needs the DOM. The app uses React Leaflet, Outfit, CSS variables and native progress bars. Map tiles require an internet connection.

| Path | Purpose |
| --- | --- |
| `src/app/` | App Router page, layout and responsive styles |
| `src/Dashboard.jsx` | Navigation, vehicle details, traffic and journey views |
| `src/CityMap.jsx` | OpenStreetMap tiles, interactive routes and markers |
| `src/network.js` | Fleet, route interpolation, trip and emissions calculations |
| `src/bmtc.json` | BMTC stop IDs, names and directional paths |
| `public/` | Original SVG vehicle and city illustrations |
| `src/network.test.js`, `scripts/check.mjs` | Model tests and Chrome smoke checks |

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
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) — map data attribution. Follow the chosen tile provider's usage requirements.

NammaMove is an independent educational prototype unaffiliated with BMTC. Check operator information before travelling.
