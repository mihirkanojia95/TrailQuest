# TrailQuest — AI Travel Planner (fresh reference-based edition)

This is an independent project, built around the supplied AI Travel Planner reference. Your previous TrailQuest source is not changed. It follows a single form → flight recommendations → flight comparison cards → hotel recommendations → hotel cards → selected travel details → day-by-day itinerary → estimated budget flow, with the navy/green TrailQuest identity.

## Run locally

Node.js 22 or newer. Extract this ZIP into a new directory, then:
```bash
cd TrailQuest-TravelPlanner
npm ci
cp .env.example .env    # only if .env does not exist
npm run dev
```
Open http://localhost:3000. Use **Try Chicago example** and **Search trips & generate itinerary**. No external credentials required. In sample mode routes are SFO→ORD or DEL/BOM/BLR→GOI/JAI/KUU. All displayed sample flight carriers, hotel names, prices and ratings are fictional; dates and calculations are dynamic. The guide contains actual general destination information, not verified accessibility, admission, operating hours or live routes.

## Connect live search and AI (optional)

- SerpApi: https://serpapi.com/users/sign_up and https://serpapi.com/manage-api-key — create an eligible free account and copy your API key privately. See https://serpapi.com/pricing (250 successful searches per month advertised as of 24 Dec 2026; confirm eligibility and limits). TrailQuest reserves 2 searches for both flight legs and 1 for hotels when enabled, capped at 240 requests/month internally. No paid plan needed for development. Keep automatic renewal/billing off if not wanted. No actual API call was made in this project during development.
- Gemini: https://aistudio.google.com/apikey — create your API key under a dedicated project; select a model allowed by your free tier. The template defaults to Gemini 3.8 Flash; check https://aistudio.google.com/docs/pricing. No paid grounding or billing enabled. 
- MongoDB Atlas: https://www.mongodb.com/cloud/atlas — create free cluster, a dedicated DB user with readWrite only for trailquest_planner, allow your current IP, copy Node driver URI. Never share credentials in chat, screenshots, GitHub or browser-facing environment variables.

Edit **your local** .env:
```dotenv
ENABLE_LIVE=true
SERPAPI_API_KEY=YOUR_PRIVATE_KEY
ENABLE_AI=true
GEMINI_API_KEY=YOUR_PRIVATE_KEY
GEMINI_MODEL=gemini-3.8-flash
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER.mongodb.net/
MONGODB_DB=trailquest_planner
```
Only enable each integration after its key is configured. Restart the dev server. Select Live search and/or Use Gemini AI in the form. A known three-letter IATA airport code or another three-letter code plus destination city can be entered for live searches. If errors occur use sample mode or rules recommendation; never silently present sample prices as live.

**Important:** two independent one-way flight searches for a single adult (outbound and return) are combined for comparison, not a bundled/confirmed round-trip fare. Group total is an estimate. Hotels are queried for the requested adults and dates; room counts not supplied by the API remain unknown. Rates and availability may change. Links only appear if provider supplies a valid HTTPS URL. No payments or reservations.

## Deployment
1. Create a separate GitHub repository after confirming which version you want to publish. Push source excluding .env, node_modules, dist.
2. Import to Vercel, framework Vite, output dist, npm run build. vercel.json maps all /api routes to one Express serverless handler.
3. Deploy sample-only first. Verify UI and /api/config. To safely enable live search/AI on Vercel, configure MongoDB first (persistent quotas and short-lived result snapshots), then server-side env variables. No VITE_ prefixes. Confirm Atlas network rules and free-plan limits.
4. Redeploy and verify real calls with your own authorized credentials. This has not been deployed/tested on Vercel yet.
5. Before wider public deployment add proper verified accounts, distributed abuse protection and monitoring. Drafts are anonymous browser-session scoped, not authenticated shared accounts. Hosted sample mode uses browser storage; local mode demo memory clears on server restart. MongoDB draft records store trip preferences only. Search snapshots expire after 30 minutes and are owner-isolated.

## Verification
```bash
npm test
npm run build
npm start
# Separate terminal; localhost:3000, sample mode
npx playwright install chromium
npm run test:browser
node tests/provider-browser.mjs
```
Eight automated Node tests cover validation, sample planning, currency/budget, optional hotel, provider normalization, mock Gemini structured output and owner-isolated routes. Browser tests cover sample search, three flight pairs/eight stays, selection changes, modal, saving and loading, no hotel, mobile. Provider-browser test uses injected mock data, not actual external API. See docs/ARCHITECTURE.md.

## Visual redesign
The upgraded search-first UI adds a real Manali landscape hero, locally hosted and credited destination/food photos for Chicago, Goa, Jaipur and Manali, hotel photos, responsive horizontally scrolling guide cards, individual shareable hash-route guides, and a print-friendly itinerary with budget. Sample hotel imagery is explicitly illustrative; live hotels use restricted HTTPS provider photos only where available. Unavailable imagery remains a clearly labeled placeholder. The photo sources are in `public/photo-credits.html` and the credits JSON files.

- Type a city or three-letter airport code into the route fields and select a suggestion. The built-in airport list is a starting list, not the full IATA database.
- Refine flights by max individual fare, airline, total duration or nonstop; refine hotels by nightly rate, rating and known amenity. Existing selections are preserved when filtering.
- Click a hotel photograph or View details to inspect the property. Click a destination guide card to open its own route (supports reload/back). Use route overview to select a day and inspect approximate landmark locations; directions links open Google Maps. The diagram is not road navigation and no external maps key is required.
- Select alternatives to update the itinerary and budget. **Print / Save PDF** opens the browser print dialog; choose Save as PDF. It exports the itinerary and estimated budget.
- Save or edit trip preferences under My trips. Open a draft, change the form, rerun a search and save to update it; save as new is also available. Provider prices are refreshed on search, not kept as guaranteed prices.
- Create an account using Name, Email and a password of at least 12 characters. Local development uses temporary in-memory accounts when MongoDB is absent. Hosted registration is disabled unless MongoDB is configured. Passwords are salted with scrypt; randomized opaque sessions are stored hashed, expire after 7 days, and use HttpOnly/SameSite cookies. Guest and signed-in drafts are separate. After signing in, the navbar displays the account name and initials. Open the account menu to visit My trips or sign out; the name is restored from the authenticated session on refresh. This demo does not include email verification, password resets or production account recovery. Use a test email and unique test password; do not reuse real account credentials for the portfolio demo.

### Additional tests
`npm test` includes account registration, invalid password, session invalidation, draft edits and owner isolation. With the built preview server running, execute:
```sh
BASE_URL=http://127.0.0.1:3000 node tests/redesign-browser.mjs
# Run on a fresh server to avoid demo rate limits.
BASE_URL=http://127.0.0.1:3000 node tests/account-navbar-browser.mjs
```
Set CHROMIUM_PATH to an installed Chrome or Chromium binary where needed, or run `npx playwright install chromium`. Live provider tests remain mocked until the actual private credentials are configured. There is no payment or real booking.

### Account endpoints
- GET /api/auth/me; POST /api/auth/register, /api/auth/login, /api/auth/logout.
- PUT /api/drafts/:id updates an owner-scoped preference draft.
- Mongo collections: accounts, sessions (TTL), drafts, searches (TTL), quotas (TTL). Account authentication is a portfolio demo, not a complete identity system.

Hotel quick view includes a full hotel-details page for the active search. The street-map button optionally loads an OpenStreetMap embed for the selected landmark, with pan/zoom and contributor attribution; the local route overview remains available when offline. Actual road directions are opened separately in Google Maps. See [OpenStreetMap's embed documentation](https://wiki.openstreetmap.org/wiki/Export). No map API key is required for the embed.

### Flight comparison refinement
The original blue recommendation panel again sits directly above three compact flight-pair cards on desktop. Flight filters are available through the **Flight filters** toggle; they do not interrupt the default layout. When more than three flights match, **Show all flights** reveals the remaining returned options. Sort and selection continue to update without a new provider search.

## Dependency security update

The MongoDB Node.js driver is pinned to 7.9.0 to address the SRV validation and OIDC advisories affecting older driver versions. After extracting this release, run `npm ci` to install the version in package-lock.json and `npm audit` to check the current registry advisories. No `--force` upgrade is required. Sample mode needs no .env file; to enable optional services, copy .env.example to .env and set credentials privately.

## Selection and My trips update

The default Recommended first sort is based on the original search recommendation. Picking a different flight or hotel updates the selected badge, outline, comparison, itinerary and budget without moving cards; sorting and filtering remain explicit controls. Sample flight pairs have fictional carrier names 1–3, with distinct outbound and return flight numbers. My trips is a separate page with saved trip preferences and an explicit re-search flow, not a booking or frozen quote.

## Hotel card interaction and Chicago food photography
Click anywhere on a hotel card (including its image, title, amenities or price) to select that hotel. The separate Select stay control remains keyboard-accessible, and View details opens the hotel dialog without changing selection. Flight cards still use their Select flight buttons. The Chicago breakfast and casual dinner photographs are generic illustrative examples, bundled locally with CC0 source credits in public/photo-credits.html.

### Live route maps and latency
Flight legs and hotels are requested in parallel. Gemini compares returned options afterwards; its optional request uses a short timeout, one attempt, and low thinking on Gemini 3.8 Flash. Failed AI calls are shown with a safe explanation and the itinerary falls back to deterministic planning. Response timings show travel search and AI planning separately.
Delhi and Bengaluru have added route-only landmark catalogs (no additional API calls); live hotel coordinates are used when available. Other destinations without exact coordinates use Google Maps links for named stops rather than invented pins. On a travel-only day, the map can show the hotel base or a city lookup. Verify routes, opening hours and access independently.
Landmark references: https://delhitourism.gov.in/itinerary/metro_itinerary.html and https://karnatakatourism.org/en/attractions/cubbon-park/; approximate map positions are not navigation. See https://developers.google.com/maps/documentation/urls/get-started for map URLs and https://serpapi.com/google-hotels-api for provider hotel coordinates.
To test Gemini independently without using travel credits, choose Chicago sample, enable Gemini, and look for the Gemini recommendation label. If the AI fallback notice appears, check the displayed cause and your project limits at https://aistudio.google.com/rate-limit.

### Worldwide airport autocomplete
Search both fields by IATA code, city, country or airport name. Vietnam, for example, suggests Hanoi (HAN), Ho Chi Minh City (SGN), Da Nang (DAD) and other airports. Choose one airport to search that route. The browser loads the bundled OurAirports directory once when a search field is first focused; autocomplete uses zero SerpApi or Gemini credits. Records include airports without scheduled service; availability depends on the returned live flights and dates. Manual three-letter IATA entry remains possible, and the known destination city is filled automatically.
The directory snapshot contains 9,055 unique non-closed airport/facility records with IATA codes and 249 country/territory records. Source: https://ourairports.com/data/ (public domain, no accuracy guarantee). To regenerate it from newer CSV downloads, run `python3 scripts/build-airport-directory.py airports.csv countries.csv`. Sample flight inventory is unchanged; enable live search for other routes.
