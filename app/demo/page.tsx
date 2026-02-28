"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { styles, theme } from "../ui/theme";

const demos = [
  { flight: "GG101", gate: "A12", city: "Tokyo", country: "Japan", category: "Food" },
  { flight: "GG202", gate: "B07", city: "Dubai", country: "UAE", category: "Luxury" },
  { flight: "GG303", gate: "C19", city: "Paris", country: "France", category: "Family" },
];

function buildQuery(d: (typeof demos)[number]) {
  return new URLSearchParams({
    flight: d.flight,
    gate: d.gate,
    city: d.city,
    country: d.country,
    category: d.category,
    returning: "0",
  }).toString();
}

export default function DemoPage() {
  const [origin, setOrigin] = useState<string>("");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const rows = useMemo(() => {
    return demos.map((d) => {
      const q = buildQuery(d);
      const explorePath = `/explore?${q}`;
      const resultsPath = `/results?${q}`;
      const fullExplore = origin ? `${origin}${explorePath}` : explorePath;
      const fullResults = origin ? `${origin}${resultsPath}` : resultsPath;

      return { d, q, explorePath, resultsPath, fullExplore, fullResults };
    });
  }, [origin]);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      alert("Copied ✅");
    } catch {
      // fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      alert("Copied ✅");
    }
  }

  return (
    <main style={styles.page}>
      <div style={styles.shell}>
        <div style={styles.topbar}>
          <Link href="/explore" style={{ textDecoration: "none" }}>
            <button style={styles.btnGhost}>← Back</button>
          </Link>

          <div style={{ textAlign: "center" }}>
            <div style={{ fontWeight: 900 }}>Demo links</div>
            <div style={{ fontSize: 13, color: theme.muted }}>
              3 mock QR routes + flight numbers for judging
            </div>
          </div>

          <div style={{ width: 80 }} />
        </div>

        <div style={styles.panel}>
          <h2 style={{ marginTop: 0 }}>3 mock QR routes</h2>
          <p style={{ marginTop: 0, color: theme.muted }}>
            Use <b>Explore</b> to show the form pre-filled, or <b>Results</b> to jump straight to recommendations.
          </p>

          <div style={{ display: "grid", gap: 12 }}>
            {rows.map(({ d, explorePath, resultsPath, fullExplore, fullResults }) => (
              <div key={d.flight} style={styles.card}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 900 }}>
                      {d.flight} • Gate {d.gate}
                    </div>
                    <div style={{ fontSize: 13, color: theme.muted, marginTop: 4 }}>
                      {d.city}, {d.country} • Category: {d.category}
                    </div>

                    <div style={{ marginTop: 10, fontSize: 13, color: "rgba(234,240,255,0.92)", lineHeight: 1.5 }}>
                      <div>
                        <b>Explore URL:</b>{" "}
                        <span style={{ color: theme.muted }}>{origin ? fullExplore : explorePath}</span>
                      </div>
                      <div style={{ marginTop: 6 }}>
                        <b>Results URL:</b>{" "}
                        <span style={{ color: theme.muted }}>{origin ? fullResults : resultsPath}</span>
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                      <button style={styles.btnGhost} onClick={() => copy(origin ? fullExplore : explorePath)}>
                        Copy Explore
                      </button>
                      <button style={styles.btnGhost} onClick={() => copy(origin ? fullResults : resultsPath)}>
                        Copy Results
                      </button>
                    </div>
                  </div>

                  <div style={{ display: "grid", gap: 10, minWidth: 140 }}>
                    <Link href={explorePath} style={{ textDecoration: "none" }}>
                      <button style={styles.btnGhost} title="Open Explore">
                        Open Explore
                      </button>
                    </Link>
                    <Link href={resultsPath} style={{ textDecoration: "none" }}>
                      <button style={{ ...styles.btnGhost, borderColor: "rgba(96,165,250,0.55)" }} title="Open Results">
                        Open Results
                      </button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 14, fontSize: 12, color: theme.muted, lineHeight: 1.5 }}>
            Tip: open this page using your laptop’s network IP (the one shown by <b>npm run dev</b>).<br />
            Example: <b>http://192.168.X.X:3000/demo</b> — then the copied links will also use that IP for QR codes.
          </div>
        </div>
      </div>
    </main>
  );
}