import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
import {
  Photo,
  Guide,
  GuideDetail,
  RouteMap,
  HotelPhoto,
  guideItems,
} from "./visuals.jsx";
import { guides } from "../server/catalog.js";
import { AirportField, Filters, AuthDialog, AccountMenu } from "./controls.jsx";
const date = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const initial = () => ({
  from: "",
  to: "",
  city: "",
  start: "",
  end: "",
  guests: 2,
  budget: 55000,
  currency: "INR",
  includeHotel: true,
  location: "",
  checkIn: "",
  checkOut: "",
  mode: "sample",
});
const api = async (path, method = "GET", body) => {
  let res;
  try {
    res = await fetch("/api/" + path, {
      method,
      credentials: "same-origin",
      ...(method !== "GET"
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body || {}),
          }
        : {}),
    });
  } catch {
    throw Error(
      "Unable to reach the server. Check that TrailQuest is running.",
    );
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw Error("Unexpected server response. Please retry.");
  }
  if (!res.ok) throw Error(data.error || "Request failed.");
  return data;
};
const money = (n, c) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: c,
    maximumFractionDigits: 0,
  }).format(n);
const pretty = (d) =>
  new Date(d + "T12:00:00Z").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const duration = (n) => Math.floor(n / 60) + "h " + (n % 60) + "m";
const rnd = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
const goto = (id) =>
  requestAnimationFrame(() =>
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" }),
  );
function Icon({ name, size = 22 }) {
  const icons = {
    plane: (
      <>
        <path d="m22 2-7 20-4-9L2 9 22 2Z" />
        <path d="m22 2-11 11" />
      </>
    ),
    bed: (
      <>
        <path d="M3 18v-9m18 9V9M3 15h18M3 10h6a3 3 0 0 1 3 3h9" />
      </>
    ),
    spark: (
      <>
        <path d="M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z" />
      </>
    ),
    map: (
      <>
        <path d="m3 5 6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17M15 5v17" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 0 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    meal: (
      <>
        <path d="M5 3v7m4-7v7M3 10h8M7 10v11m12-18c-3 4-3 8 0 9v9" />
      </>
    ),
    wallet: (
      <>
        <rect x="3" y="5" width="18" height="15" rx="3" />
        <path d="M21 10h-6a2 2 0 1 0 0 4h6" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    bookmark: <path d="M6 4h12v17l-6-4-6 4z" />,
    transfer: (
      <>
        <path d="M3 8h18m-5-4 5 4-5 4M21 16H3m5-4-5 4 5 4" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {icons[name] || icons.pin}
    </svg>
  );
}
function Brand() {
  return (
    <span className="brand">
      <svg
        width="31"
        height="31"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      >
        <path d="M16 3 29 28H3Z" />
        <path d="m9 22 7-13 7 13-4-4-3 4-3-4z" />
      </svg>
      TrailQuest
    </span>
  );
}
function Leg({ leg, title }) {
  return (
    <div className="leg">
      <div className="leg-top">
        <small>{title}</small>
        <strong>{leg.carrier}</strong>
      </div>
      <div className="route">
        <div>
          <b>{leg.departure.slice(11)}</b>
          <strong>{leg.from}</strong>
          <small>{leg.departure.slice(0, 10)}</small>
        </div>
        <div className="route-line">
          <small>{duration(leg.duration)}</small>
          <span>
            ····· <Icon name="plane" size={15} /> ·····
          </span>
          <small>
            {leg.stops
              ? leg.stops + " stop" + (leg.stops === 1 ? "" : "s")
              : "Nonstop"}
          </small>
        </div>
        <div>
          <b>{leg.arrival.slice(11)}</b>
          <strong>{leg.to}</strong>
          <small>{leg.arrival.slice(0, 10)}</small>
        </div>
      </div>
      <small className="leg-meta">
        {leg.flightNumber || "Flight number unavailable"} · {leg.travelClass} ·
        local times
      </small>
    </div>
  );
}
function Recommendation({ title, name, reasons, source }) {
  return (
    <aside className="recommendation">
      <div className="rec-top">
        <div className="rec-icon">
          <Icon name="spark" />
        </div>
        <div>
          <small>
            {source === "gemini"
              ? "GEMINI RECOMMENDATION"
              : source === "customized"
                ? "YOUR CURRENT SELECTION"
                : "RULES-BASED RECOMMENDATION"}
          </small>
          <h3>
            {title}: {name}
          </h3>
          <p>
            Here is how the selected option compares with the returned results.
          </p>
        </div>
      </div>
      <div className="reason-grid">
        {reasons.map((r) => (
          <div className="reason" key={r.label}>
            <Icon name="check" size={18} />
            <div>
              <strong>{r.label}</strong>
              <p>{r.value}</p>
            </div>
          </div>
        ))}
      </div>
    </aside>
  );
}
function FlightCard({ flight, selected, currency, choose, disabled, badge }) {
  return (
    <article
      className={"flight-card card " + (selected ? "selected" : "")}
      data-option-id={flight.id}
    >
      <div className="card-top">
        <span className="card-icon">
          {flight.outbound.logo ? (
            <Photo
              src={flight.outbound.logo}
              alt={flight.outbound.carrier}
              fallback="Airline"
            />
          ) : (
            <Icon name="plane" />
          )}
        </span>
        <div>
          <span className="label">FLIGHT PAIR</span>
          <h3>{flight.outbound.carrier}</h3>
        </div>
        {selected && <span className="selected-badge">✓ Selected</span>}
        {!selected && badge && <span className="fare-badge">{badge}</span>}
      </div>
      <Leg leg={flight.outbound} title="Outbound" />
      <Leg leg={flight.inbound} title="Return" />
      <div className="card-bottom">
        <div>
          <span className="label">EST. PER TRAVELER</span>
          <strong>{money(flight.price, currency)}</strong>
          <small>Both one-way legs</small>
        </div>
        <button
          className={selected ? "selected-button" : "outline"}
          aria-pressed={selected}
          disabled={disabled || selected}
          onClick={() => choose(flight.id)}
        >
          {selected ? "Selected ✓" : "Select flight"}
        </button>
      </div>
    </article>
  );
}
function HotelCard({ hotel, selected, currency, choose, details, disabled }) {
  return (
    <article
      className={
        "hotel-card card hotel-selectable " + (selected ? "selected" : "")
      }
      data-option-id={hotel.id}
      onClick={(e) => {
        if (
          !selected &&
          !disabled &&
          !e.target.closest("button,a,input,select,textarea")
        )
          choose(hotel.id);
      }}
    >
      <div className="hotel-top photo-button">
        <HotelPhoto hotel={hotel} />
        {selected && <span className="selected-badge">✓ Selected</span>}
      </div>
      <div className="hotel-copy">
        <h3>{hotel.name}</h3>
        <div className="rating">
          {hotel.rating !== null ? (
            <>
              <span>★</span> {hotel.rating.toFixed(1)} / 5
              {hotel.reviews !== null && <> · {hotel.reviews} reviews</>}
              {hotel.source === "sample" && <small>Sample</small>}
            </>
          ) : (
            "Rating unavailable"
          )}
        </div>
        <p>
          <Icon name="pin" size={16} />
          {hotel.area}
        </p>
        <div className="amenities">
          {hotel.amenities.slice(0, 3).map((x) => (
            <span key={x}>{x}</span>
          ))}
        </div>
        <div className="hotel-price">
          <span className="label">PER NIGHT</span>
          <strong>{money(hotel.nightly, currency)}</strong>
          <small>
            Stay total {money(hotel.total, currency)}
            {hotel.rooms ? " · " + hotel.rooms + " room(s)" : ""}
          </small>
        </div>
        <button
          className={selected ? "selected-button wide" : "outline wide"}
          aria-pressed={selected}
          disabled={selected || disabled}
          onClick={() => choose(hotel.id)}
        >
          {selected ? "Selected ✓" : "Select stay"}
        </button>
        <button className="text wide" onClick={() => details(hotel)}>
          View details →
        </button>
      </div>
    </article>
  );
}
function Modal({ hotel, close, currency, openPage }) {
  const ref = useRef(null);
  useEffect(() => {
    const old = document.activeElement;
    ref.current?.focus();
    const key = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") {
        const nodes = [...ref.current.querySelectorAll("button,a[href]")];
        if (e.shiftKey && document.activeElement === nodes[0]) {
          e.preventDefault();
          nodes.at(-1).focus();
        } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
          e.preventDefault();
          nodes[0].focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      old?.focus();
    };
  }, []);
  return (
    <div className="overlay" onClick={close}>
      <section
        tabIndex={-1}
        ref={ref}
        className="dialog card hotel-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={hotel.name}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="row">
          <h2>{hotel.name}</h2>
          <button className="close" onClick={close} aria-label="Close">
            ×
          </button>
        </div>
        <HotelPhoto hotel={hotel} large />
        <p className="muted">
          {hotel.area} ·{" "}
          {hotel.rating !== null ? hotel.rating + " / 5" : "Rating unavailable"}
        </p>
        <p>
          {hotel.description ||
            "No additional property description was supplied."}
        </p>
        <div className="amenities">
          {hotel.amenities.map((a) => (
            <span key={a}>{a}</span>
          ))}
        </div>
        <div className="hotel-price">
          <strong>{money(hotel.nightly, currency)} / night</strong>
          <p>Total estimated {money(hotel.total, currency)}</p>
        </div>
        <p className="muted">
          Verify the property, actual room requirements, taxes and cancellation
          terms before booking. No booking has been made.
        </p>
        <button className="outline full" onClick={openPage}>
          Open full hotel details →
        </button>
        {hotel.link && (
          <a
            className="primary wide"
            href={hotel.link}
            target="_blank"
            rel="noopener noreferrer"
          >
            Visit hotel website ↗
          </a>
        )}
      </section>
    </div>
  );
}
function Itinerary({ trip, plan, guide, save, saving }) {
  const c = trip.currency;
  return (
    <section id="itinerary" className="section">
      <div className="section-title">
        <div>
          <span className="label">03 / YOUR PERSONALIZED ITINERARY</span>
          <h2>
            Your {trip.days}-day {trip.city} adventure
          </h2>
          <p>
            {pretty(trip.start)} – {pretty(trip.end)} · {trip.guests} traveler
            {trip.guests === 1 ? "" : "s"} ·{" "}
            {plan.source === "gemini"
              ? "Gemini-selected, server-scheduled"
              : "Server-scheduled plan"}
          </p>
        </div>
        <div className="row itinerary-actions">
          <button className="outline" onClick={() => window.print()}>
            Print / Save PDF
          </button>
          <button className="primary" disabled={saving} onClick={save}>
            <Icon name="bookmark" size={18} /> Save trip
          </button>
        </div>
      </div>
      <div className="itinerary-grid">
        <div className="itinerary-main">
          <article className="card itinerary-summary">
            <p className="print-data-note">
              {trip.mode === "sample"
                ? "Sample itinerary · carriers, property names and rates are fictional."
                : "Search snapshot · prices and availability can change before purchase."}
            </p>
            <h3>
              <Icon name="plane" /> Selected flight details
            </h3>
            <div className="summary-legs">
              <Leg leg={plan.flight.outbound} title="Outbound travel" />
              <Leg leg={plan.flight.inbound} title="Return travel" />
            </div>
            <p className="muted">
              Total flight estimate for {trip.guests}:{" "}
              <strong>{money(plan.budget.flights, c)}</strong>. Times are local
              to the airports.
            </p>
            {plan.hotel && (
              <>
                <hr />
                <h3>
                  <Icon name="bed" /> Selected hotel details
                </h3>
                <div className="hotel-summary">
                  <div>
                    <strong>{plan.hotel.name}</strong>
                    <small>{plan.hotel.area}</small>
                  </div>
                  <div>
                    <span>Check-in</span>
                    <b>{trip.checkIn}</b>
                  </div>
                  <div>
                    <span>Check-out</span>
                    <b>{trip.checkOut}</b>
                  </div>
                  <div>
                    <span>Stay total</span>
                    <b>{money(plan.hotel.total, c)}</b>
                  </div>
                </div>
              </>
            )}
          </article>
          {plan.days.map((d, i) => (
            <article className="card day-card" key={d.date}>
              <div className="day-heading">
                <span className="day-num">
                  DAY {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3>{pretty(d.date)}</h3>
                  <p>
                    {i === 0
                      ? "Arrival & getting settled"
                      : i === plan.days.length - 1
                        ? "Departure & final moments"
                        : d.rows.find((x) => x.kind === "activity")?.title ||
                          "Explore at your own pace"}
                  </p>
                </div>
                {(() => {
                  const places = guideItems(guide, trip.to, "places");
                  const relevant = d.rows
                    .filter((row) => row.kind === "activity")
                    .map((row) =>
                      places.find((a) => a.name === row.title && a.image),
                    )
                    .find(Boolean);
                  return relevant ? (
                    <Photo
                      src={relevant.image}
                      alt={relevant.name}
                      className="day-photo"
                      fallback="Photo unavailable"
                      width={160}
                      height={110}
                    />
                  ) : null;
                })()}
              </div>
              <div className="day-timeline">
                {d.rows.length ? (
                  d.rows.map((row, j) => (
                    <div className={"event " + row.kind} key={j}>
                      <div className="event-time">
                        {row.time}
                        {row.end && <small>– {row.end}</small>}
                      </div>
                      <span className="event-icon">
                        <Icon
                          name={
                            {
                              flight: "plane",
                              transfer: "transfer",
                              stay: "bed",
                              meal: "meal",
                              activity: "pin",
                              free: "clock",
                            }[row.kind]
                          }
                          size={17}
                        />
                      </span>
                      <div>
                        <h4>{row.title}</h4>
                        <p>{row.detail}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="muted">
                    Travel day; no additional activity scheduled.
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
        <aside className="card budget">
          <span className="label">TRIP BUDGET</span>
          <h3>Estimated total</h3>
          <strong className="grand">{money(plan.budget.total, c)}</strong>
          <small>For {trip.guests} travelers</small>
          <div className="bar">
            <i
              className={plan.budget.remaining < 0 ? "over" : ""}
              style={{
                width:
                  Math.min(100, (plan.budget.total / trip.budget) * 100) + "%",
              }}
            />
          </div>
          {[
            ["Flights", "flights"],
            ["Stays", "hotels"],
            ["Food allowance", "food"],
            ["Local transport allowance", "transport"],
            ["Activity allowance", "activities"],
          ].map(([name, key]) => (
            <div className="budget-row" key={key}>
              <span>{name}</span>
              <strong>{money(plan.budget[key], c)}</strong>
            </div>
          ))}
          <div
            className={
              "budget-rem " + (plan.budget.remaining < 0 ? "over" : "")
            }
          >
            <span>
              {plan.budget.remaining < 0 ? "Over budget" : "Remaining budget"}
            </span>
            <strong>{money(Math.abs(plan.budget.remaining), c)}</strong>
          </div>
          <p className="muted">
            Food, local travel and activities are planning allowances, not
            quotes. No payment or booking.
          </p>
          <div className="warnings">
            {plan.warnings.map((w) => (
              <p key={w}>ⓘ {w}</p>
            ))}
          </div>
        </aside>
      </div>
    </section>
  );
}
function App() {
  const [form, setForm] = useState(initial),
    [config, setConfig] = useState(null),
    [result, setResult] = useState(null),
    [pending, setPending] = useState(false),
    [changing, setChanging] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [ai, setAI] = useState(false),
    [hotelDetail, setHotelDetail] = useState(null),
    [drafts, setDrafts] = useState([]),
    [saving, setSaving] = useState(false),
    [sortFlight, setSortFlight] = useState("recommended"),
    [sortHotel, setSortHotel] = useState("recommended"),
    [showHotels, setShowHotels] = useState(false),
    [showFlights, setShowFlights] = useState(false),
    [flightFiltersOpen, setFlightFiltersOpen] = useState(false),
    [flightFilter, setFlightFilter] = useState({}),
    [hotelFilter, setHotelFilter] = useState({}),
    [guideHash, setGuideHash] = useState(location.hash),
    [account, setAccount] = useState(null),
    [authOpen, setAuthOpen] = useState(false),
    [editing, setEditing] = useState(null);
  const init = async () => {
    setError("");
    try {
      const c = await api("config");
      setConfig(c);
      setAI(c.ai);
      setAccount((await api("auth/me")).user);
      if (c.database === "browser") {
        try {
          setDrafts(JSON.parse(localStorage.getItem("tq2-drafts") || "[]"));
        } catch {}
      } else setDrafts(await api("drafts"));
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    init();
    const listener = () => {
      setGuideHash(location.hash);
      if (
        location.hash.startsWith("#guide/") ||
        location.hash.startsWith("#hotel/")
      )
        window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  const sampleSupported =
    (form.from === "SFO" && form.to === "ORD") ||
    (["DEL", "BOM", "BLR"].includes(form.from) &&
      ["GOI", "JAI", "KUU"].includes(form.to));
  const update = (k, v, airportCity) =>
    setForm((old) => {
      let n = { ...old, [k]: v };
      if (k === "start" && n.end && n.end <= v) n.end = "";
      if (k === "to") {
        n.city = airportCity || config?.airports?.[v] || "";
        n.location = "";
      }
      return n;
    });
  const fillDemo = () => {
    setEditing(null);
    setForm({
      ...initial(),
      from: "SFO",
      to: "ORD",
      city: "Chicago",
      start: date(10),
      end: date(16),
      currency: "USD",
      budget: 3000,
      guests: 2,
      mode: "sample",
    });
    setAI(false);
    setError("");
  };
  const submit = async (e) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError("");
    setNotice("");
    setResult(null);
    setGuideHash("");
    setFlightFilter({});
    setHotelFilter({});
    setShowHotels(false);
    setShowFlights(false);
    setFlightFiltersOpen(false);
    setSortFlight("recommended");
    setSortHotel("recommended");
    try {
      const r = await api("trips/search", "POST", { trip: form, useAI: ai });
      setResult({ ...r, initialPlan: r.plan });
      goto("results");
    } catch (e) {
      setError(e.message);
      goto("feedback");
    } finally {
      setPending(false);
    }
  };
  const customize = async (flightId, hotelId) => {
    if (changing || !result) return;
    setChanging(true);
    setError("");
    try {
      const { plan } = await api("trips/customize", "POST", {
        searchId: result.searchId,
        trip: result.trip,
        flightId,
        hotelId,
      });
      setResult((r) => ({ ...r, plan }));
      setNotice("Itinerary and budget updated to match your selection.");
    } catch (e) {
      setError(e.message);
      goto("feedback");
    } finally {
      setChanging(false);
    }
  };
  const save = async () => {
    if (saving || changing) return;
    setSaving(true);
    try {
      if (config?.database === "browser") {
        const next = [
          {
            id: editing || rnd(),
            trip: result.trip,
            updatedAt: new Date().toISOString(),
          },
          ...drafts.filter((d) => d.id !== editing),
        ].slice(0, 20);
        localStorage.setItem("tq2-drafts", JSON.stringify(next));
        setDrafts(next);
      } else {
        await api(
          editing ? "drafts/" + editing : "drafts",
          editing ? "PUT" : "POST",
          { trip: result.trip },
        );
        setDrafts(await api("drafts"));
      }
      setEditing(null);
      setNotice(
        "Trip preferences saved. Open the trip to search for current options.",
      );
      location.hash = "saved";
      setGuideHash("#saved");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  const deleteDraft = async (id) => {
    try {
      if (config?.database === "browser") {
        const next = drafts.filter((d) => d.id !== id);
        localStorage.setItem("tq2-drafts", JSON.stringify(next));
        setDrafts(next);
      } else {
        await api("drafts/" + id, "DELETE");
        setDrafts(await api("drafts"));
      }
    } catch (e) {
      setError(e.message);
    }
  };
  const restore = (d) => {
    setEditing(d.id);
    setForm({
      ...d.trip,
      mode: d.trip.mode === "live" && config?.live ? "live" : "sample",
    });
    setResult(null);
    setNotice("Trip loaded. Search to refresh the travel options.");
    location.hash = "planner";
    setGuideHash("#planner");
    goto("planner");
  };
  useEffect(() => {
    if (guideHash === "#saved")
      window.scrollTo({ top: 0, behavior: "instant" });
    else if (
      [
        "#planner",
        "#results",
        "#flights",
        "#hotels",
        "#discover",
        "#itinerary",
        "#route-map",
        "#top",
      ].includes(guideHash)
    )
      goto(guideHash.slice(1));
  }, [guideHash]);
  const [detailCode, detailKind, detailId] = guideHash.startsWith("#guide/")
    ? guideHash.slice(7).split("/")
    : [];
  const detailGuide = guides[detailCode],
    detailItem =
      detailGuide && ["places", "food"].includes(detailKind)
        ? guideItems(detailGuide, detailCode, detailKind).find(
            (item) => item.id === detailId,
          )
        : null;
  const hotelPageID = guideHash.startsWith("#hotel/") ? guideHash.slice(7) : "",
    pageHotel = result?.catalog.hotels.find((h) => h.id === hotelPageID);
  const flightSource =
    result?.plan.flight.id === result?.initialPlan.flight.id
      ? result?.initialPlan.source
      : "customized";
  const hotelSource =
    result?.plan.hotel?.id === result?.initialPlan.hotel?.id
      ? result?.initialPlan.source
      : "customized";
  const flights = result
    ? [...result.catalog.flights]
        .filter(
          (f) =>
            (!flightFilter.airline ||
              [f.outbound.carrier, f.inbound.carrier].includes(
                flightFilter.airline,
              )) &&
            (!flightFilter.stops || f.stops === 0) &&
            (!flightFilter.max || f.price <= +flightFilter.max) &&
            (!flightFilter.duration ||
              f.duration <= +flightFilter.duration * 60),
        )
        .sort((a, b) =>
          sortFlight === "price"
            ? a.price - b.price
            : sortFlight === "duration"
              ? a.duration - b.duration
              : Number(b.id === result.initialPlan.flight.id) -
                Number(a.id === result.initialPlan.flight.id),
        )
    : [];
  const hotels = result
    ? [...result.catalog.hotels]
        .filter(
          (h) =>
            (!hotelFilter.max || h.nightly <= +hotelFilter.max) &&
            (!hotelFilter.rating ||
              (h.rating !== null && h.rating >= +hotelFilter.rating)) &&
            (!hotelFilter.amenity || h.amenities.includes(hotelFilter.amenity)),
        )
        .sort((a, b) =>
          sortHotel === "price"
            ? a.nightly - b.nightly
            : sortHotel === "rating"
              ? (b.rating ?? -1) - (a.rating ?? -1)
              : Number(b.id === result.initialPlan.hotel?.id) -
                Number(a.id === result.initialPlan.hotel?.id),
        )
    : [];
  return (
    <>
      <header className="topbar">
        <div className="wrap nav">
          <a href="#top">
            <Brand />
          </a>
          <nav>
            <a href="#planner">Plan a trip</a>
            <a href={result ? "#results" : "#planner"}>Explore</a>
            <a href="#saved">My trips</a>
          </nav>
          {account ? (
            <AccountMenu
              key={account.id}
              account={account}
              disabled={pending || changing || saving}
              onSignOut={async () => {
                try {
                  await api("auth/logout", "POST", {});
                  setDrafts([]);
                  setAccount(null);
                  setResult(null);
                  setEditing(null);
                  setDrafts(await api("drafts"));
                } catch (e) {
                  setError(e.message);
                }
              }}
            />
          ) : (
            <button
              className="pill nav-auth"
              disabled={pending || changing || saving}
              onClick={() => setAuthOpen(true)}
            >
              Sign in
            </button>
          )}
        </div>
      </header>
      {guideHash === "#saved" ? (
        <main id="saved" className="wrap saved-page">
          <div className="section-title">
            <div>
              <span className="label">YOUR TRIPS</span>
              <h2>My trips</h2>
              <p>Keep your travel preferences and revisit them anytime.</p>
            </div>
            <a className="outline" href="#planner">
              Plan a trip →
            </a>
          </div>
          {notice && (
            <div className="alert success" role="status">
              {notice}
              <button onClick={() => setNotice("")}>Dismiss</button>
            </div>
          )}
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}
          <p className="saved-explanation">
            <Icon name="bookmark" size={18} /> Saved trips remember your route,
            dates, travelers and budget. Reopen a trip to refresh flight and
            hotel options. No booking is made.
          </p>
          {drafts.length ? (
            <div className="draft-grid">
              {drafts.map((d) => (
                <article className="card saved-card" key={d.id}>
                  <div className="saved-card-icon">
                    <Icon name="plane" size={24} />
                  </div>
                  <span className="label">SAVED TRIP</span>
                  <h3>
                    {d.trip.from} → {d.trip.to}
                  </h3>
                  <p>
                    {d.trip.city} · {pretty(d.trip.start)} –{" "}
                    {pretty(d.trip.end)}
                  </p>
                  <div className="saved-meta">
                    <span>
                      {d.trip.guests} traveler{d.trip.guests === 1 ? "" : "s"}
                    </span>
                    <strong>
                      {money(d.trip.budget, d.trip.currency)} budget
                    </strong>
                  </div>
                  <div className="row">
                    <button className="primary" onClick={() => restore(d)}>
                      Open trip
                    </button>
                    <button className="text" onClick={() => deleteDraft(d.id)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="saved-empty">
              <div className="saved-card-icon">
                <Icon name="bookmark" size={30} />
              </div>
              <h3>No saved trips yet.</h3>
              <p>
                Plan a trip and choose Save trip when you’re ready to keep it.
              </p>
              <a className="primary" href="#planner">
                Plan your first trip
              </a>
            </div>
          )}
          <small className="saved-storage">
            {config?.database === "mongodb"
              ? account
                ? "Saved to your account"
                : "Private to this browser"
              : config?.database === "browser"
                ? "Stored in this browser"
                : "Local demo storage · resets when the server restarts"}
          </small>
        </main>
      ) : pageHotel ? (
        <main className="wrap detail-page">
          <section className="guide-detail card">
            <button
              className="outline"
              onClick={() => {
                location.hash = "hotels";
              }}
            >
              ← Back to hotel options
            </button>
            <div className="detail-grid">
              <HotelPhoto hotel={pageHotel} large />
              <div>
                <span className="label">YOUR STAY · {result.trip.city}</span>
                <h1>{pageHotel.name}</h1>
                <p>
                  {pageHotel.area} ·{" "}
                  {pageHotel.rating === null
                    ? "Rating unavailable"
                    : pageHotel.rating + " / 5"}
                </p>
                <p>
                  {pageHotel.description || "Property description unavailable."}
                </p>
                <h3>Amenities</h3>
                <div className="amenities">
                  {pageHotel.amenities.length
                    ? pageHotel.amenities.map((a) => <span key={a}>{a}</span>)
                    : "Not provided"}
                </div>
                <h3>Your dates</h3>
                <p>
                  {pretty(result.trip.checkIn)} – {pretty(result.trip.checkOut)}{" "}
                  · {result.trip.nights} nights · {result.trip.guests} travelers
                </p>
                <div className="hotel-price">
                  <span className="label">ESTIMATED STAY TOTAL</span>
                  <strong>
                    {money(pageHotel.total, result.trip.currency)}
                  </strong>
                  <small>
                    {money(pageHotel.nightly, result.trip.currency)} per night
                  </small>
                </div>
                <p>
                  Check real availability, taxes, room conditions and
                  cancellation terms with the hotel.
                </p>
                <div className="row hotel-detail-buttons">
                  <button
                    className="primary"
                    disabled={
                      changing || pageHotel.id === result.plan.hotel?.id
                    }
                    onClick={async () => {
                      await customize(result.plan.flight.id, pageHotel.id);
                      location.hash = "itinerary";
                    }}
                  >
                    {pageHotel.id === result.plan.hotel?.id
                      ? "Selected ✓"
                      : "Select this stay"}
                  </button>
                  {pageHotel.link && (
                    <a
                      className="outline"
                      href={pageHotel.link}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Visit property website ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
          </section>
        </main>
      ) : detailItem ? (
        <main className="wrap detail-page">
          <GuideDetail
            item={detailItem}
            trip={{ city: detailGuide.city, to: detailCode }}
            close={() => {
              location.hash = result ? "discover" : "planner";
            }}
          />
          <Guide
            guide={detailGuide}
            trip={{ city: detailGuide.city, to: detailCode }}
            onOpen={(item) => {
              location.hash =
                "guide/" + detailCode + "/" + item.kind + "/" + item.id;
            }}
          />
        </main>
      ) : (
        <>
          <section id="top" className="hero">
            <div className="wrap hero-inner">
              <div>
                <span className="hero-kicker">YOUR JOURNEY, YOUR WAY</span>
                <h1>
                  Plan less.
                  <br />
                  Explore more.
                </h1>
                <p>
                  Compare flights and hotels, understand the best choices and
                  build your own day-by-day itinerary.
                </p>
                <div className="hero-tags">
                  <span>
                    <Icon name="plane" size={17} /> Compare flights
                  </span>
                  <span>
                    <Icon name="bed" size={17} /> Find stays
                  </span>
                  <span>
                    <Icon name="map" size={17} /> Personalized itinerary
                  </span>
                </div>
              </div>
              <div className="hero-visual">
                <div className="destination-caption">
                  <Icon name="pin" size={20} />
                  <div>
                    <strong>Himalayan escapes</strong>
                    <small>Manali, Himachal Pradesh · India</small>
                  </div>
                </div>
              </div>
            </div>
          </section>
          <main className="wrap content">
            <form id="planner" className="card planner" onSubmit={submit}>
              <div className="form-heading">
                <div>
                  <span className="label">BUILD YOUR JOURNEY</span>
                  <h2>Plan your trip</h2>
                  <p>Enter your route, dates and preferences.</p>
                </div>
                <div className="demo-buttons">
                  <button type="button" className="outline" onClick={fillDemo}>
                    Try Chicago example
                  </button>
                  <button
                    type="button"
                    className="text"
                    onClick={() => {
                      setEditing(null);
                      setForm({
                        ...initial(),
                        from: "DEL",
                        to: "KUU",
                        city: "Manali",
                        start: date(10),
                        end: date(14),
                        budget: 55000,
                      });
                      setAI(false);
                    }}
                  >
                    Try Manali example ↗
                  </button>
                  {editing && (
                    <button
                      type="button"
                      className="text"
                      onClick={() => setEditing(null)}
                    >
                      Save as new trip
                    </button>
                  )}
                </div>
              </div>
              <div className="form-section">
                <h3>
                  <Icon name="plane" /> Flight details
                </h3>
                <div className="form-grid">
                  <AirportField
                    label="From (airport code)"
                    value={form.from}
                    onChange={(v, city) => update("from", v, city)}
                    airports={config?.airports || {}}
                  />
                  <AirportField
                    label="To (airport code)"
                    value={form.to}
                    onChange={(v, city) => update("to", v, city)}
                    airports={config?.airports || {}}
                  />
                  <label>
                    Departure date
                    <input
                      required
                      type="date"
                      min={date(0)}
                      value={form.start}
                      onChange={(e) => update("start", e.target.value)}
                    />
                  </label>
                  <label>
                    Return date
                    <input
                      required
                      type="date"
                      min={form.start || date(0)}
                      value={form.end}
                      onChange={(e) => update("end", e.target.value)}
                    />
                  </label>
                  <label>
                    Destination city
                    <input
                      required
                      value={form.city}
                      maxLength="70"
                      placeholder="e.g. Chicago"
                      onChange={(e) => update("city", e.target.value)}
                    />
                  </label>
                  <label>
                    Travelers
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      pattern="[1-8]"
                      value={form.guests}
                      onChange={(e) =>
                        update(
                          "guests",
                          e.target.value.replace(/\D/g, "").replace(/^0+/, ""),
                        )
                      }
                    />
                  </label>
                </div>
              </div>
              <div className="form-section">
                <div className="row">
                  <h3>
                    <Icon name="bed" /> Hotel details <small>(optional)</small>
                  </h3>
                  <label className="toggle">
                    <input
                      type="checkbox"
                      checked={form.includeHotel}
                      onChange={(e) => update("includeHotel", e.target.checked)}
                    />{" "}
                    Include hotels
                  </label>
                </div>
                {form.includeHotel && (
                  <div className="form-grid">
                    <label className="span2">
                      Hotel location
                      <input
                        value={form.location}
                        placeholder={
                          form.city || "Defaults to destination city"
                        }
                        onChange={(e) => update("location", e.target.value)}
                        maxLength="80"
                      />
                    </label>
                    <label>
                      Check-in date
                      <input
                        type="date"
                        min={form.start || date(0)}
                        max={form.end || undefined}
                        value={form.checkIn}
                        onChange={(e) => update("checkIn", e.target.value)}
                      />
                      <small>Defaults to departure date</small>
                    </label>
                    <label>
                      Check-out date
                      <input
                        type="date"
                        min={form.checkIn || form.start || date(0)}
                        max={form.end || undefined}
                        value={form.checkOut}
                        onChange={(e) => update("checkOut", e.target.value)}
                      />
                      <small>Defaults to return date</small>
                    </label>
                  </div>
                )}
              </div>
              <div className="form-section">
                <h3>
                  <Icon name="wallet" /> Trip preferences
                </h3>
                <div className="form-grid">
                  <label>
                    Currency
                    <select
                      value={form.currency}
                      onChange={(e) => update("currency", e.target.value)}
                    >
                      {["INR", "USD", "EUR", "GBP"].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Total budget
                    <input
                      required
                      type="text"
                      inputMode="numeric"
                      pattern="[1-9][0-9]{0,7}|100000000"
                      value={form.budget}
                      onChange={(e) =>
                        update(
                          "budget",
                          e.target.value.replace(/\D/g, "").replace(/^0+/, ""),
                        )
                      }
                    />
                  </label>
                  <label>
                    Travel data
                    <select
                      value={form.mode}
                      onChange={(e) => update("mode", e.target.value)}
                    >
                      <option value="sample">Sample data — no API key</option>
                      <option disabled={!config?.live} value="live">
                        Live search — SerpApi
                      </option>
                    </select>
                    {form.from &&
                      form.to &&
                      !sampleSupported &&
                      form.mode === "sample" && (
                        <small className="airport-mode-note">
                          {config?.live
                            ? "This route requires Live search — SerpApi."
                            : "This route requires SerpApi; connect your API key to enable live search."}
                        </small>
                      )}
                  </label>
                  <label className="ai-control">
                    <span>Recommendations</span>
                    <span className="toggle">
                      <input
                        type="checkbox"
                        disabled={!config?.ai}
                        checked={ai}
                        onChange={(e) => setAI(e.target.checked)}
                      />{" "}
                      Use Gemini AI
                    </span>
                    <small>
                      {config?.ai
                        ? "AI chooses from returned options."
                        : "Gemini not connected; rules-based mode available."}
                    </small>
                  </label>
                </div>
              </div>
              <button
                className="primary full search-button"
                disabled={pending || !config}
              >
                <Icon name="spark" />{" "}
                {pending
                  ? "Searching & planning…"
                  : "Search trips & generate itinerary"}
              </button>
              <div className="form-note">
                No payment or booking required.{" "}
                {config?.live
                  ? "Live search consumes 2–3 SerpApi searches per trip."
                  : "Sample routes: SFO → ORD, or DEL/BOM/BLR → GOI/JAI/KUU."}
              </div>
            </form>
            <div id="feedback" aria-live="polite">
              {error && (
                <div className="alert error" role="alert">
                  {error}
                  <button onClick={() => setError("")}>Dismiss</button>
                  {!config && <button onClick={init}>Retry</button>}
                </div>
              )}
              {notice && (
                <div className="alert success">
                  {notice}
                  <button onClick={() => setNotice("")}>Dismiss</button>
                </div>
              )}
            </div>
            {pending && (
              <div className="card loading" role="status">
                <span className="spinner" />
                <h3>Finding travel options</h3>
                <p>
                  {form.mode === "live"
                    ? "Fetching outbound flights, return flights and hotels in parallel."
                    : "Loading sample travel options."}{" "}
                  {ai
                    ? "Gemini will then compare the results and plan your itinerary."
                    : "The itinerary is built after the results arrive."}
                </p>
                <div className="skeleton-grid">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
            {!pending && !result && (
              <div className="empty card">
                <Icon name="map" size={30} />
                <h3>Your journey starts here</h3>
                <p>
                  Flight options, hotel comparisons and your full itinerary will
                  appear once you search.
                </p>
              </div>
            )}
            {result && (
              <div id="results">
                <div className="result-overview card">
                  <div>
                    <span className="label">
                      {result.catalog.source === "serpapi"
                        ? "SERPAPI SEARCH SNAPSHOT"
                        : "SAMPLE TRIP · ILLUSTRATIVE OPTIONS"}
                    </span>
                    <h2>
                      {result.trip.from} → {result.trip.to}{" "}
                      <span>· {result.trip.city}</span>
                    </h2>
                    <p>
                      {pretty(result.trip.start)} – {pretty(result.trip.end)} ·{" "}
                      {result.trip.guests} travelers
                    </p>
                  </div>
                  <div>
                    <span className="label">ESTIMATED TOTAL</span>
                    <strong>
                      {money(result.plan.budget.total, result.trip.currency)}
                    </strong>
                    <p>
                      {result.plan.budget.remaining < 0
                        ? "Over budget"
                        : "Within estimated budget"}
                    </p>
                  </div>
                  <nav>
                    <a href="#flights">Flights</a>
                    {result.trip.includeHotel && <a href="#hotels">Hotels</a>}
                    {result.catalog.guide &&
                      !result.catalog.guide.routeOnly && (
                        <a href="#discover">Destination guide</a>
                      )}
                    <a href="#itinerary">Itinerary & budget</a>
                    <a href="#route-map">Route overview</a>
                  </nav>
                </div>
                <p className="data-note">
                  {result.catalog.source === "serpapi"
                    ? "Live travel results powered by SerpApi. Flight pairs are estimated from separate one-way fares. Prices, taxes, fees and availability may vary."
                    : result.catalog.notice}
                </p>
                {result.timing && result.trip.mode === "live" && (
                  <p className="data-note search-timing">
                    Travel search: {(result.timing.travelMs / 1000).toFixed(1)}s
                    {result.timing.aiMs !== null && (
                      <>
                        {" "}
                        · AI planning: {(result.timing.aiMs / 1000).toFixed(1)}s
                      </>
                    )}
                  </p>
                )}
                {result.aiNotice && (
                  <div className="alert">{result.aiNotice}</div>
                )}
                <section id="flights" className="section">
                  <div className="section-title">
                    <div>
                      <span className="label">01 / COMPARE</span>
                      <h2>Flight options</h2>
                      <p>
                        Compare outbound and return legs, fares, duration and
                        stops.
                      </p>
                    </div>
                    <div className="flight-controls">
                      <button
                        className="outline filter-toggle"
                        type="button"
                        aria-expanded={flightFiltersOpen}
                        aria-controls="flight-filter-panel"
                        onClick={() => setFlightFiltersOpen((v) => !v)}
                      >
                        {flightFiltersOpen
                          ? "Hide flight filters"
                          : "Flight filters"}
                        {Object.values(flightFilter).filter(Boolean).length > 0
                          ? " (" +
                            Object.values(flightFilter).filter(Boolean).length +
                            ")"
                          : ""}
                      </button>
                      <label>
                        Sort flights
                        <select
                          value={sortFlight}
                          onChange={(e) => setSortFlight(e.target.value)}
                        >
                          <option value="recommended">Recommended first</option>
                          <option value="price">Lowest price</option>
                          <option value="duration">Shortest duration</option>
                        </select>
                      </label>
                    </div>
                  </div>
                  {flightFiltersOpen && (
                    <div id="flight-filter-panel">
                      <Filters
                        kind="flight"
                        value={flightFilter}
                        setValue={(v) => {
                          setShowFlights(false);
                          setFlightFilter(v);
                        }}
                        catalog={result.catalog}
                        currency={result.trip.currency}
                      />
                    </div>
                  )}
                  <Recommendation
                    title={
                      flightSource === "customized"
                        ? "Selected flight"
                        : "Recommended flight"
                    }
                    name={result.plan.flight.outbound.carrier}
                    reasons={result.plan.reasonsFlight}
                    source={flightSource}
                  />
                  {!flights.length && (
                    <div className="card empty-small">
                      No flights match these filters. Reset to see all options.
                    </div>
                  )}
                  <div className="flight-grid">
                    {flights
                      .slice(0, showFlights ? flights.length : 3)
                      .map((f) => (
                        <FlightCard
                          key={f.id}
                          flight={f}
                          selected={f.id === result.plan.flight.id}
                          currency={result.trip.currency}
                          disabled={changing}
                          choose={(id) =>
                            customize(id, result.plan.hotel?.id || "")
                          }
                        />
                      ))}
                  </div>
                  {flights.length > 3 && (
                    <button
                      className="outline more-flights"
                      type="button"
                      onClick={() => setShowFlights((v) => !v)}
                    >
                      {showFlights
                        ? "Show top 3 flights"
                        : "Show all " + flights.length + " flights"}
                    </button>
                  )}
                </section>
                {result.trip.includeHotel && (
                  <section id="hotels" className="section">
                    <div className="section-title">
                      <div>
                        <span className="label">02 / FIND YOUR STAY</span>
                        <h2>Hotel options</h2>
                        <p>
                          {result.trip.location} · {result.trip.nights} nights ·
                          compare prices and known amenities.
                        </p>
                      </div>
                      <label>
                        Sort hotels
                        <select
                          value={sortHotel}
                          onChange={(e) => setSortHotel(e.target.value)}
                        >
                          <option value="recommended">Recommended first</option>
                          <option value="price">Lowest nightly rate</option>
                          <option value="rating">Highest rating</option>
                        </select>
                      </label>
                    </div>
                    <Recommendation
                      title={
                        hotelSource === "customized"
                          ? "Selected hotel"
                          : "Recommended hotel"
                      }
                      name={result.plan.hotel.name}
                      reasons={result.plan.reasonsHotel}
                      source={hotelSource}
                    />
                    <Filters
                      kind="hotel"
                      value={hotelFilter}
                      setValue={setHotelFilter}
                      catalog={result.catalog}
                      currency={result.trip.currency}
                    />
                    {!hotels.length && (
                      <div className="card empty-small">
                        No hotels match these filters. Reset to see all options.
                      </div>
                    )}
                    <div className="hotel-grid">
                      {hotels
                        .slice(0, showHotels ? hotels.length : 8)
                        .map((h) => (
                          <HotelCard
                            key={h.id}
                            hotel={h}
                            selected={h.id === result.plan.hotel.id}
                            currency={result.trip.currency}
                            disabled={changing}
                            choose={(id) =>
                              customize(result.plan.flight.id, id)
                            }
                            details={setHotelDetail}
                          />
                        ))}
                    </div>
                    {hotels.length > 8 && (
                      <button
                        className="outline"
                        onClick={() => setShowHotels(!showHotels)}
                      >
                        {showHotels
                          ? "Show fewer hotels"
                          : "Show all " + hotels.length + " hotels"}
                      </button>
                    )}
                  </section>
                )}
                <Guide
                  guide={result.catalog.guide}
                  trip={result.trip}
                  onOpen={(item) => {
                    location.hash =
                      "guide/" +
                      result.trip.to +
                      "/" +
                      item.kind +
                      "/" +
                      item.id;
                  }}
                />
                <Itinerary
                  trip={result.trip}
                  plan={result.plan}
                  guide={result.catalog.guide}
                  save={save}
                  saving={saving}
                />
                <RouteMap
                  trip={result.trip}
                  plan={result.plan}
                  guide={result.catalog.guide}
                />
              </div>
            )}
          </main>
        </>
      )}
      <footer>
        <div className="wrap footer-grid">
          <div>
            <Brand />
            <p>
              Thoughtful journeys, smarter planning. Discover places, compare
              options and design the trip that suits you.
            </p>
          </div>
          <div>
            <h3>Explore</h3>
            <a href="#planner">Plan a trip</a>
            <a href={result ? "#results" : "#planner"}>
              Compare travel options
            </a>
            <a href="#saved">My trips</a>
          </div>
          <div>
            <h3>TrailQuest</h3>
            <a href="/photo-credits.html">Photography credits</a>
            <a href="#top">Back to top ↑</a>
            <small>Planning only. No purchases or bookings.</small>
          </div>
        </div>
        <div className="wrap footer-bottom">
          © {new Date().getFullYear()} TrailQuest{" "}
          <span>Travel with curiosity.</span>
        </div>
      </footer>
      {authOpen && (
        <AuthDialog
          close={() => setAuthOpen(false)}
          submit={async (mode, credentials) => {
            const r = await api("auth/" + mode, "POST", credentials);
            setDrafts([]);
            setAccount(r.user);
            setAuthOpen(false);
            setEditing(null);
            setResult(null);
            if (config.database !== "browser") setDrafts(await api("drafts"));
            else setDrafts([]);
            setNotice(
              "Signed in. Your account trips are separate from guest drafts.",
            );
          }}
          available={config?.auth}
        />
      )}
      {hotelDetail && (
        <Modal
          hotel={hotelDetail}
          close={() => setHotelDetail(null)}
          currency={result.trip.currency}
          openPage={() => {
            location.hash = "hotel/" + hotelDetail.id;
            setHotelDetail(null);
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
