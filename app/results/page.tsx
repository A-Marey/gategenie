"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { styles, theme } from "../ui/theme";

type Result = {
  destination: string;
  category: string;
  topPicks: { title: string; reason: string }[];
  safetyTips: string[];
  foodPicks: string[];
  sponsor: { label: string; title: string; detail: string };
  preOrder: { item: string; note: string; price?: number }[];
  returnDeals: string[];
};

type CartItem = { id: string; item: string; price: number; qty: number };

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={styles.card}>
      <h3 style={{ marginTop: 0, marginBottom: 10, fontWeight: 900 }}>{title}</h3>
      {children}
    </div>
  );
}

export default function ResultsPage() {
  const router = useRouter();
  const sp = useSearchParams();

  const flight = sp.get("flight") ?? "";
  const gate = sp.get("gate") ?? "";
  const city = sp.get("city") ?? "";
  const country = sp.get("country") ?? "";
  const category = sp.get("category") ?? "Food";
  const returning = sp.get("returning") === "1";

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<Result | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [showAds, setShowAds] = useState(false);

  const cartTotal = useMemo(
    () => cart.reduce((sum, x) => sum + x.price * x.qty, 0),
    [cart]
  );

  const catalog = useMemo(
    () => [
      {
        id: "snack",
        name: "Snack bundle",
        brand: "JetSnack",
        desc: "Protein bar + chips + nuts",
        variants: ["Classic", "Spicy", "Vegan"],
        price: 7.5,
      },
      {
        id: "soft",
        name: "Soft drink",
        brand: "CloudFizz",
        desc: "Choose your drink type",
        variants: ["Cola", "Lemon", "Water", "Energy"],
        price: 3.0,
      },
      {
        id: "perfume",
        name: "Perfume (duty-free)",
        brand: "AeroLux",
        desc: "Travel size gift set",
        variants: ["Fresh", "Woody", "Sweet"],
        price: 49.0,
      },
      {
        id: "tobacco",
        name: "Tobacco",
        brand: "SkyLeaf",
        desc: "Duty-free pack (18+)",
        variants: ["Gold", "Silver"],
        price: 32.0,
      },
      {
        id: "alcohol",
        name: "Alcohol",
        brand: "Runway Spirits",
        desc: "Mini bottle bundle (18+)",
        variants: ["Whisky", "Vodka", "Gin"],
        price: 26.0,
      },
    ],
    []
  );

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        setLoading(true);

        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ city, country, category, returning }),
        });

        const json = await res.json();

        if (!cancelled) {
          const safe: Result = {
            destination: json.destination ?? `${city}, ${country}`,
            category: json.category ?? category,
            topPicks: Array.isArray(json.topPicks) ? json.topPicks : [],
            safetyTips: Array.isArray(json.safetyTips) ? json.safetyTips : [],
            foodPicks: Array.isArray(json.foodPicks) ? json.foodPicks : [],
            sponsor: json.sponsor ?? {
              label: "Sponsored",
              title: "Partner pick",
              detail: "Featured offer aligned with your destination and preferences.",
            },
            preOrder: Array.isArray(json.preOrder) ? json.preOrder : [],
            returnDeals: Array.isArray(json.returnDeals) ? json.returnDeals : [],
          };

          setResult(safe);
        }
      } catch (e) {
        if (!cancelled) {
          setResult(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [city, country, category, returning]);

  function qtyOf(id: string) {
    return cart.find((x) => x.id === id)?.qty ?? 0;
  }

  function setQty(id: string, item: string, price: number, delta: number) {
    setCart((prev) => {
      const copy = [...prev];
      const idx = copy.findIndex((x) => x.id === id);

      if (idx === -1) {
        if (delta <= 0) return copy;
        copy.push({ id, item, price, qty: 1 });
        return copy;
      }

      const nextQty = copy[idx].qty + delta;
      if (nextQty <= 0) return copy.filter((x) => x.id !== id);

      copy[idx] = { ...copy[idx], qty: nextQty };
      return copy;
    });
  }

  function goCheckout() {
    localStorage.setItem("gg_cart", JSON.stringify(cart));
    localStorage.setItem(
      "gg_context",
      JSON.stringify({ flight, gate, city, country })
    );
    router.push("/checkout");
  }

  return (
    <main style={styles.page}>
      <div style={styles.shell}>
        <div style={styles.topbar}>
          <button
            style={styles.btnGhost}
            onClick={() => router.push("/explore")}
          >
            ← Edit
          </button>

          <div style={{ textAlign: "center" }}>
            <div style={{ fontWeight: 900, letterSpacing: 0.2 }}>
              {city}, {country}
            </div>
            <div style={{ fontSize: 13, color: theme.muted }}>
              {flight ? `Flight ${flight}` : "Flight"} •{" "}
              {gate ? `Gate ${gate}` : "Gate"} • {category}
            </div>
          </div>

          <button
            style={styles.btnGhost}
            onClick={() => router.push("/demo")}
          >
            Demo
          </button>
        </div>

        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
          {loading && <div style={styles.card}>Generating gate recommendations…</div>}

          {!loading && !result && (
            <div style={styles.card}>
              Couldn’t load results. Try again.
            </div>
          )}

          {!loading && result && (
            <>
              <Card title="Top picks">
                <div style={{ display: "grid", gap: 10 }}>
                  {(result.topPicks?.length ? result.topPicks : [
                    { title: "No picks returned", reason: "Your API didn’t return topPicks yet." },
                  ]).map((p, i) => (
                    <div
                      key={i}
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        background: "rgba(0,0,0,0.16)",
                        border: "1px solid rgba(255,255,255,0.12)",
                      }}
                    >
                      <div style={{ fontWeight: 900 }}>{p.title}</div>
                      <div
                        style={{
                          fontSize: 13,
                          color: theme.muted,
                          marginTop: 4,
                          lineHeight: 1.4,
                        }}
                      >
                        {p.reason}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Safety tips">
                <div style={{ display: "grid", gap: 10 }}>
                  {(result.safetyTips?.length ? result.safetyTips : ["No safety tips returned yet."]).map((t, i) => (
                    <div
                      key={i}
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        background: "rgba(0,0,0,0.16)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "rgba(234,240,255,0.95)",
                        lineHeight: 1.45,
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        <div
                          style={{
                            minWidth: 26,
                            height: 26,
                            borderRadius: 999,
                            display: "grid",
                            placeItems: "center",
                            background: "rgba(255,255,255,0.10)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            fontWeight: 900,
                            fontSize: 12,
                          }}
                        >
                          {i + 1}
                        </div>
                        <div>{t}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Food picks">
                <div style={{ display: "grid", gap: 10 }}>
                  {(result.foodPicks?.length ? result.foodPicks : ["No food picks returned yet."]).map((t, i) => (
                    <div
                      key={i}
                      style={{
                        padding: 12,
                        borderRadius: 16,
                        background: "rgba(0,0,0,0.16)",
                        border: "1px solid rgba(255,255,255,0.12)",
                        color: "rgba(234,240,255,0.95)",
                        lineHeight: 1.45,
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                        <div
                          style={{
                            minWidth: 26,
                            height: 26,
                            borderRadius: 999,
                            display: "grid",
                            placeItems: "center",
                            background: "rgba(255,255,255,0.10)",
                            border: "1px solid rgba(255,255,255,0.12)",
                            fontWeight: 900,
                            fontSize: 12,
                          }}
                        >
                          {i + 1}
                        </div>
                        <div>{t}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Sponsored (Revenue)">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 900 }}>
                      {result.sponsor?.title ?? "Partner pick"}{" "}
                      <span style={{ color: theme.muted, fontWeight: 600 }}>
                        • {result.sponsor?.label ?? "Sponsored"}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: theme.muted, marginTop: 6, lineHeight: 1.4 }}>
                      {result.sponsor?.detail ?? "Featured offer aligned with your destination."}
                    </div>
                  </div>
                  <button style={styles.btnGhost} onClick={() => setShowAds(true)}>
                    View offer
                  </button>
                </div>
              </Card>

              <Card title="Pre-order to your seat (Revenue)">
                <div style={{ display: "grid", gap: 10 }}>
                  {catalog.map((p) => {
                    const qty = qtyOf(p.id);
                    return (
                      <div
                        key={p.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 12,
                          padding: 12,
                          borderRadius: 16,
                          background: "rgba(0,0,0,0.18)",
                          border: "1px solid rgba(255,255,255,0.10)",
                        }}
                      >
                        <div style={{ maxWidth: 520 }}>
                          <div style={{ fontWeight: 900 }}>
                            {p.name}{" "}
                            <span style={{ color: theme.muted, fontWeight: 700 }}>
                              • {p.brand}
                            </span>
                          </div>
                          <div style={{ fontSize: 13, color: theme.muted, marginTop: 4, lineHeight: 1.35 }}>
                            {p.desc} • {p.variants.join(" / ")}
                          </div>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{ fontWeight: 900 }}>£{p.price.toFixed(2)}</div>

                          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <button style={styles.btnGhost} onClick={() => setQty(p.id, p.name, p.price, -1)}>
                              −
                            </button>
                            <div style={{ minWidth: 24, textAlign: "center", fontWeight: 900 }}>
                              {qty}
                            </div>
                            <button style={styles.btnGhost} onClick={() => setQty(p.id, p.name, p.price, +1)}>
                              +
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div style={{ color: theme.muted }}>
                    Cart total: <b style={{ color: theme.text }}>£{cartTotal.toFixed(2)}</b>
                  </div>
                  <button
                    style={{ ...styles.btnGhost, borderColor: "rgba(96,165,250,0.55)" }}
                    onClick={goCheckout}
                    disabled={cart.length === 0}
                  >
                    Go to checkout →
                  </button>
                </div>

                <div style={{ marginTop: 10, fontSize: 12, color: theme.muted, lineHeight: 1.4 }}>
                  For more stuff you want to buy, check the booklet behind the seat in front of you to see more offers.
                </div>
              </Card>

              {!!result.returnDeals?.length && (
                <Card title="Return-trip deals (Revenue)">
                  <ul style={{ margin: 0, paddingLeft: 18, color: "rgba(234,240,255,0.95)" }}>
                    {result.returnDeals.map((d, i) => (
                      <li key={i} style={{ marginBottom: 10, lineHeight: 1.5 }}>
                        {d}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </>
          )}
        </div>
      </div>

      {showAds && (
        <div
          onClick={() => setShowAds(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            display: "grid",
            placeItems: "center",
            padding: 16,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 720,
              borderRadius: 20,
              background: "rgba(20,35,70,0.95)",
              border: "1px solid rgba(255,255,255,0.14)",
              padding: 16,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
              <div>
                <div style={{ fontWeight: 900, fontSize: 16 }}>GateGenie Partner Offers</div>
                <div style={{ fontSize: 13, color: theme.muted }}>Mock ads for judging</div>
              </div>
              <button style={styles.btnGhost} onClick={() => setShowAds(false)}>
                Close
              </button>
            </div>

            <div style={{ marginTop: 14, display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
              {[
                { title: "SkyDrive Rentals", desc: "Premium car hire • 15% off with code GATE15", tag: "Cars" },
                { title: "AeroLux Duty-Free", desc: "Designer fragrance bundles from £39", tag: "Perfume" },
                { title: "Cloud9 Lounge", desc: "Last-minute lounge access • from £25", tag: "Lounge" },
                { title: "JetSnack Express", desc: "Seat delivery snacks • ready in 8 mins", tag: "Food" },
              ].map((a, idx) => (
                <div
                  key={idx}
                  style={{
                    padding: 12,
                    borderRadius: 16,
                    background: "rgba(0,0,0,0.18)",
                    border: "1px solid rgba(255,255,255,0.10)",
                  }}
                >
                  <div style={{ fontSize: 12, color: theme.muted, marginBottom: 6 }}>{a.tag}</div>
                  <div style={{ fontWeight: 900 }}>{a.title}</div>
                  <div style={{ fontSize: 13, color: theme.muted, marginTop: 6, lineHeight: 1.4 }}>{a.desc}</div>
                  <button style={{ ...styles.btnGhost, marginTop: 10 }} onClick={() => alert("Mock offer opened ✅")}>
                    Open
                  </button>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 12, fontSize: 12, color: theme.muted }}>
              Tip: This is a demo modal to show monetization opportunities.
            </div>
          </div>
        </div>
      )}
    </main>
  );
}