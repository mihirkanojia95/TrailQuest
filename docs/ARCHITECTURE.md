# Problem statement and architecture

Travel planning often requires comparing flight schedules, staying options, budgets and sightseeing on different websites. TrailQuest provides one coordinated planning flow. It is a planning tool, not a booking/payment service.

## Requirements
- Enter origin/destination IATA codes, travel dates, destination city, travelers, budget and currency.
- Optional location and specific check-in/check-out dates for hotels.
- Retrieve outbound/return and hotels from either explicit demo or configured SerpApi.
- Select a recommendation using Gemini or a transparent deterministic comparison.
- Show comparative price/duration/stops/class and hotel price/rating/location/amenities, without guessing unknown values.
- Customize selected flight and hotel without new provider searches, recalculate itinerary and budget.
- Day-by-day scheduled arrival/return, transfers, hotel, meals, activity suggestions, flexible time and warnings.
- Save private browser-scoped trip preferences and search again to refresh.
- Responsive UI, clear loading/error states, sample/live data provenance and server-side credential handling.

## Request flow
```
React form ── POST /api/trips/search ── Express validates request
                          |
        +-----------------+---------------------+
        |                 |                     |
  sample catalog      SerpApi search      persistent quota
 (explicit mock)    outbound / return     optional MongoDB
                         / hotel
        |                 |
        +--------- normalized known options
                          |
               Gemini selects option IDs
               OR rules-based comparator
                          |
                Node validates selection
                + schedules day windows
                + calculates group costs
                          |
                JSON: options + plan
                          |
          React recommendations / cards / itinerary
```

### Files
- src/main.jsx — reusable cards, form, recommendations, itinerary timeline, budget, modal and draft controls.
- src/style.css — responsive navy/green design, no external scripts or remote images.
- server/validate.js — validated date ranges, IATA, budget, traveler count, optional hotel dates.
- server/catalog.js — clearly fictional demo flights/hotels and curated general activities.
- server/serp.js — bounded provider fetch, normalization, no exposed key, independent one-way leg pairing and hotel rates.
- server/gemini.js — Google GenAI Interactions structured JSON; supplied IDs validated. For unsupported cities, AI proposes unverified activities; the application computes timing.
- server/planner.js — exact comparative facts, budget and day scheduling, route estimates, optional hotel and over-budget warnings.
- server/store.js — memory or MongoDB; opaque owner cookie hashed server-side, expiring search cache, scoped draft preferences, atomic quota counters.
- server/app.js — Express API, JSON body limits, same-origin check, rate limit and errors.
- api/index.js/vercel.json — single hosted handler, static Vite build.
- tests — unit, HTTP and browser verification; no live credentials used.

### Schedule and budget
Each day is generated dynamically from selected dates. Actual provider timestamps are preserved as airport-local times. The itinerary uses estimated 60-minute airport transfers, 60-minute arrival processing, 120-minute airport departure buffer, and 30-minute local sightseeing transfers each way; these are **not GPS/traffic data**. Early-morning departures may need airport transfer the prior evening. The model chooses activity IDs from known catalog; unknown cities can receive clearly labeled unverified suggestions with Gemini. Activities that do not fit are deferred or omitted and surfaced. Estimates include both one-way flight prices times travelers, selected hotel stay quote (sample rooms × nights), fixed local/meal/activity allowances, and over-budget or remaining amount. Hotel omitted or partial hotel dates exclude uncovered night costs. Model cannot supply prices or override server totals.

### User-facing APIs
- GET /api/config — allowed status and airport suggestions, never credential values.
- POST /api/trips/search — {trip, useAI}; returns normalized options and plan.
- POST /api/trips/customize — {searchId, flightId, hotelId, trip}; resolves known options from server snapshot, no new provider search.
- GET /api/drafts — owner-specific draft preferences.
- POST /api/drafts — {trip}; stores preferences only.
- DELETE /api/drafts/:id — owner-scoped delete.

### MongoDB
Collections: searches (owner, normalized option snapshot, expiry; TTL field expiresAt), drafts (owner, preferences, updatedAt), quotas (time period ID, count, expiry). Use separate readWrite limited database user; no service passwords exposed to frontend. Hosted browsing sample works without Mongo; live/AI requires persistent limit counters. In local demo a restart clears in-memory data. Never commit secrets.

## Official documentation
- https://serpapi.com/google-flights-api
- https://serpapi.com/google-flights-results
- https://serpapi.com/google-hotels-api
- https://serpapi.com/google-hotels-properties
- https://serpapi.com/pricing
- https://aistudio.google.com/docs/models/gemini-3.8-flash
- https://aistudio.google.com/docs/pricing
- https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/

## Visual release additions
- `src/visuals.jsx`: accessible lazy-loaded image components, landmark and food carousels, hash-based guide details, approximate route overview with directions links, hotel photo surfaces.
- `src/controls.jsx`: airport suggestion picker, client-side result filters and authentication modal.
- `server/store.js`: account credential hashing, public session user projection, hashed session tokens and TTL, draft edit ownership.
- `server/app.js`: OAuth-free local demo registration/login/logout, account-scoped search/draft ownership. A MongoDB deployment is necessary for persistent hosted accounts. The demo does not implement verification or recovery email.
- Print dialog: `@media print` hides search tools and prints the scheduled itinerary and budget.
