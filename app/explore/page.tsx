"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { styles } from "../ui/theme";

const CATEGORIES = ["Nightlife", "Luxury", "Family", "Relaxation", "Practical Help", "Food"] as const;

//demo
const FLIGHT_TO_DEST: Record<string, { city: string; country: string; gate: string }> = {
  GG101: { city: "Tokyo", country: "Japan", gate: "A12" },
  GG202: { city: "Dubai", country: "UAE", gate: "B07" },
  GG303: { city: "Paris", country: "France", gate: "C19" },
};

export default function ExplorePage() {
  const router = useRouter();
  const sp = useSearchParams();

  const [flight, setFlight] = useState(sp.get("flight") ?? "");
  const [city, setCity] = useState(sp.get("city") ?? "");
  const [country, setCountry] = useState(sp.get("country") ?? "");
  const [gate, setGate] = useState(sp.get("gate") ?? "");
  const [category, setCategory] = useState<string>(sp.get("category") ?? "Food");
  const [returning, setReturning] = useState(sp.get("returning") === "1");

  // Auto-fill from flight number (mock)
  useEffect(() => {
    const key = flight.trim().toUpperCase();
    const hit = FLIGHT_TO_DEST[key];
    if (hit) {
      setCity(hit.city);
      setCountry(hit.country);
      setGate(hit.gate);
    }
  }, [flight]);

  const destinationOk = useMemo(() => (city.trim() && country.trim()), [city, country]);

  function goResults() {
    const q = new URLSearchParams({
      flight: flight.trim().toUpperCase(),
      gate: gate || "Gate",
      city: city.trim(),
      country: country.trim(),
      category,
      returning: returning ? "1" : "0",
    });
    router.push(`/results?${q.toString()}`);
  }

  const detected = FLIGHT_TO_DEST[flight.trim().toUpperCase()];

  return (
    <main style={styles.page}>
      <div style={styles.shell}>
        <div style={styles.topbar}>
          <div style={styles.brand}>
            <div style={styles.logo}>✈</div>
            <div>
              <h1 style={styles.h1}>GateGenie</h1>
              <p style={styles.sub}>Personalized gate experience + pre-order revenue</p>
            </div>
          </div>

          <Link href="/demo" style={{ textDecoration: "none" }}>
            <button style={styles.btnGhost}>Demo QR links</button>
          </Link>
        </div>

        <div style={styles.panel}>
          <h2 style={{ marginTop: 0, marginBottom: 10 }}>Where are you headed?</h2>

          <div style={styles.grid2}>
            <div>
              <label style={styles.label}>Flight number</label>
              <input
                value={flight}
                onChange={(e) => setFlight(e.target.value)}
                placeholder="e.g. GG101"
                style={styles.input}
              />
              {detected && (
                <div style={{ marginTop: 10 }}>
                  <span style={styles.badgeOk}>✅ Detected: {detected.city}, {detected.country} • Gate {detected.gate}</span>
                </div>
              )}
            </div>

            <div>
              <label style={styles.label}>Gate (optional)</label>
              <input value={gate} onChange={(e) => setGate(e.target.value)} placeholder="e.g. A12" style={styles.input} />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div style={styles.grid2}>
              <div>
                <label style={styles.label}>Destination city</label>
                <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Tokyo" style={styles.input} />
              </div>
              <div>
                <label style={styles.label}>Country</label>
                <input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. Japan" style={styles.input} />
              </div>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <p style={{ margin: 0, fontSize: 13, color: "rgba(234,240,255,0.75)", marginBottom: 8 }}>
              What are you into?
            </p>

            <div style={styles.pillRow}>
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  style={{ ...styles.pill, ...(c === category ? styles.pillActive : {}) }}
                >
                  <b>{c}</b>
                  <div style={{ fontSize: 13, opacity: 0.8, marginTop: 4 }}>
                    {c === "Practical Help" ? "Transport, safety, essentials" : "Personalized picks for your vibe"}
                  </div>
                </button>
              ))}
            </div>

            <label style={styles.toggle}>
              <input type="checkbox" checked={returning} onChange={() => setReturning(!returning)} />
              Returning passenger (show return-trip deals)
            </label>

            <button onClick={goResults} disabled={!destinationOk} style={{ ...styles.btn, opacity: destinationOk ? 1 : 0.55 }}>
              Explore →
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}