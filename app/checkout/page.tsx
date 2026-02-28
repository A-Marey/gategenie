"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { styles, theme } from "../ui/theme";

type CartItem = { item: string; price: number; qty: number };

function normalizeSeat(input: string) {
  return input.toUpperCase().replace(/\s+/g, "");
}


function isValidSeat(seat: string) {
  const s = normalizeSeat(seat);
  if (s.length !== 3) return false;
  const letters = (s.match(/[A-Z]/g) || []).length;
  const digits = (s.match(/[0-9]/g) || []).length;
  return letters === 1 && digits === 2;
}

export default function CheckoutPage() {
  const router = useRouter();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [ctx, setCtx] = useState<any>(null);
  const [paid, setPaid] = useState(false);

  const [seat, setSeat] = useState("");
  const seatNorm = useMemo(() => normalizeSeat(seat), [seat]);
  const seatOk = useMemo(() => isValidSeat(seatNorm), [seatNorm]);
  const [seatTouched, setSeatTouched] = useState(false);

  useEffect(() => {
    const c = JSON.parse(localStorage.getItem("gg_cart") || "[]");
    const context = JSON.parse(localStorage.getItem("gg_context") || "null");
    setCart(c);
    setCtx(context);
  }, []);

  const total = useMemo(() => cart.reduce((s, x) => s + x.price * x.qty, 0), [cart]);
  const canPay = cart.length > 0 && total > 0 && seatOk;

  function confirm() {
    if (!canPay) {
      setSeatTouched(true);
      return;
    }
    setPaid(true);
    localStorage.removeItem("gg_cart");
  }

  return (
    <main style={styles.page}>
      <div style={styles.shell}>
        <div style={styles.topbar}>
          <button style={styles.btnGhost} onClick={() => router.back()}>
            ← Back
          </button>

          <div style={{ textAlign: "center" }}>
            <div style={{ fontWeight: 900 }}>Checkout</div>
            <div style={{ fontSize: 13, color: theme.muted }}>
              {ctx?.flight ? `Flight ${ctx.flight}` : "Flight"} • {ctx?.gate ? `Gate ${ctx.gate}` : "Gate"}
            </div>
          </div>

          <button style={styles.btnGhost} onClick={() => router.push("/explore")}>
            New
          </button>
        </div>

        <div style={styles.panel}>
          {paid ? (
            <>
              <div style={styles.badgeOk}>✅ Mock payment confirmed • Delivery to your seat</div>

              <h2 style={{ marginTop: 14, marginBottom: 8 }}>You’re all set.</h2>
              <p style={{ marginTop: 0, color: theme.muted, lineHeight: 1.5 }}>
                Seat <b style={{ color: theme.text }}>{seatNorm}</b> • Order will be delivered before boarding.
              </p>

              <button style={styles.btn} onClick={() => router.push("/explore")}>
                Start another demo →
              </button>
            </>
          ) : (
            <>
              <h2 style={{ marginTop: 0, marginBottom: 10 }}>Your order</h2>

              {cart.length === 0 ? (
                <div style={styles.card}>Cart is empty. Go back and add items.</div>
              ) : (
                <div style={{ display: "grid", gap: 12 }}>
                  {/* Seat input */}
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 16,
                      background: "rgba(0,0,0,0.18)",
                      border: "1px solid rgba(255,255,255,0.10)",
                    }}
                  >
                    <div style={{ fontWeight: 900, marginBottom: 6 }}>Seat number</div>
                    <div style={{ fontSize: 13, color: theme.muted, marginBottom: 10, lineHeight: 1.4 }}>
                      Enter a 3-character seat like <b style={{ color: theme.text }}>12A</b>. (2 numbers + 1 letter)
                    </div>

                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                      <input
                        value={seat}
                        onChange={(e) => {
                        
                          const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
                          setSeat(raw.slice(0, 3));
                        }}
                        onBlur={() => setSeatTouched(true)}
                        placeholder="e.g. 12A"
                        inputMode="text"
                        style={{
                          width: 180,
                          padding: 12,
                          borderRadius: 12,
                          border: seatTouched && !seatOk ? "1px solid rgba(239,68,68,0.65)" : "1px solid rgba(255,255,255,0.16)",
                          background: "rgba(0,0,0,0.12)",
                          color: "rgba(234,240,255,0.95)",
                          outline: "none",
                          fontSize: 16,
                          fontWeight: 800,
                          letterSpacing: 1,
                        }}
                      />

                      <div
                        style={{
                          fontSize: 12,
                          color: seatTouched ? (seatOk ? "rgba(34,197,94,0.95)" : "rgba(239,68,68,0.95)") : theme.muted,
                        }}
                      >
                        {seatTouched ? (seatOk ? "✓ Valid seat" : "Seat must be 3 chars: 2 numbers + 1 letter") : " "}
                      </div>
                    </div>
                  </div>

                  {/* Items */}
                  {cart.map((x, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: 12,
                        borderRadius: 16,
                        background: "rgba(0,0,0,0.18)",
                        border: "1px solid rgba(255,255,255,0.10)",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 900 }}>{x.item}</div>
                        <div style={{ fontSize: 13, color: theme.muted }}>
                          Qty <b style={{ color: theme.text }}>{x.qty}</b> • £{x.price.toFixed(2)} each
                        </div>
                      </div>
                      <div style={{ fontWeight: 900 }}>£{(x.price * x.qty).toFixed(2)}</div>
                    </div>
                  ))}

                  {/* Totals */}
                  <div style={{ display: "grid", gap: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", color: theme.muted }}>
                      <span>Subtotal</span>
                      <b style={{ color: theme.text }}>£{total.toFixed(2)}</b>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", color: theme.muted }}>
                      <span>Delivery</span>
                      <b style={{ color: theme.text }}>£0.00</b>
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18 }}>
                      <span>Total</span>
                      <b>£{total.toFixed(2)}</b>
                    </div>
                  </div>

                  {/* Pay */}
                  <button
                    style={{
                      ...styles.btn,
                      opacity: canPay ? 1 : 0.55,
                      cursor: canPay ? "pointer" : "not-allowed",
                    }}
                    onClick={confirm}
                    disabled={!canPay}
                    title={!seatOk ? "Enter a valid seat number to continue" : undefined}
                  >
                    Pay now (mock) →
                  </button>

                  <div style={{ fontSize: 12, color: theme.muted, lineHeight: 1.45 }}>
                    This is a hackathon demo checkout — no real payment is processed.
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}