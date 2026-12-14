import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import { money } from "../constants";

export default function Cart() {
  const navigate = useNavigate();

  // ----- The page's memory -----
  const [cart, setCart] = useState(null);         // { items, total }; null until loaded
  const [startDate, setStartDate] = useState("");  // the date the rented tools are needed
  const [busyId, setBusyId] = useState(null);      // the line being changed right now
  const [placing, setPlacing] = useState(false);   // true while checkout is running
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");

  // Tells the navbar to refresh the little number next to "Cart".
  const announce = () => window.dispatchEvent(new Event("cart-changed"));

  // Runs once when the page opens.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    api.get("/orders/cart/")
      .then((res) => setCart(res.data))
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");
        else setError("Could not load your cart.");
      });
  }, []);

  // The + and - buttons: change a rental's number of days.
  async function changeDays(line, days) {
    setBusyId(line.id);
    setError("");
    try {
      const res = await api.patch(`/orders/cart/${line.id}/`, { days });   // the server replies with the updated cart
      setCart(res.data);
    } catch (err) {
      setError((err.response && err.response.data && err.response.data.detail) || "Could not change the days.");
    } finally {
      setBusyId(null);
    }
  }

  // The Remove button.
  async function removeLine(line) {
    setBusyId(line.id);
    try {
      const res = await api.delete(`/orders/cart/${line.id}/`);
      setCart(res.data);
      announce();
    } catch {
      setError("Could not remove that item.");
    } finally {
      setBusyId(null);
    }
  }

  // The "Place order" button.
  async function checkout() {
    setPlacing(true);
    setError("");
    setDateError("");
    try {
      await api.post("/orders/checkout/", { start_date: startDate });
      announce();                                                  // the cart is empty now
      navigate("/orders", { state: { placed: true } });            // go to My orders, and tell it to show the success banner
    } catch (err) {
      const data = (err.response && err.response.data) || {};
      if (data.start_date) setDateError(data.start_date[0]);       // a message that belongs under the date box
      else setError(data.detail || "Could not place your order. Please try again.");
    } finally {
      setPlacing(false);
    }
  }

  if (!cart) return <><Navbar /><main className="page">{error ? <div className="alert alert-error">{error}</div> : <p>Loading...</p>}</main></>;

  // Worked out once from the cart, used below.
  const hasRent = cart.items.some((l) => l.tool.listing_type === "rent");   // do we need a start date?
  const anyGone = cart.items.some((l) => !l.tool.is_available);             // is any tool no longer available?
  const today = new Date().toISOString().slice(0, 10);                      // "2026-12-13": the earliest date we allow

  return (
    <>
      <Navbar />

      <main className="page">
        <h1>Your cart</h1>
        <p className="sub">Check your items, then place your order.</p>

        {error && <div className="alert alert-error">{error}</div>}

        {/* Empty cart */}
        {cart.items.length === 0 ? (
          <div className="action">
            <h3>Your cart is empty</h3>
            <p><Link to="/browse"><strong>Browse tools</strong></Link> to find something to rent or buy.</p>
          </div>
        ) : (
          // Two columns: the lines on the left, the summary on the right
          <div className="cart-layout">
            <div className="rows">
              {cart.items.map((line) => {
                const t = line.tool;
                const isRent = t.listing_type === "rent";
                const busy = busyId === line.id;
                return (
                  <article className="listing cart-line" key={line.id}>
                    {t.photo ? <img className="thumb" src={t.photo} alt={t.name} /> : <div className="thumb tool-photo-empty">{t.name[0]}</div>}

                    <div className="info">
                      <h3><Link to={`/tools/${t.id}`}>{t.name}</Link></h3>
                      <p className="tool-meta">{t.county} · {t.owner_name}</p>
                      <p className="tool-meta">{money(t.price)}{isRent && " / day"}</p>
                      {!t.is_available && <span className="badge badge-off">No longer available. Remove it to continue.</span>}

                      {/* Rentals get a days stepper: - 3 + */}
                      {isRent && (
                        <div className="stepper">
                          <button onClick={() => changeDays(line, line.days - 1)} disabled={busy || line.days <= 1}>−</button>
                          <span>{line.days} day{line.days > 1 && "s"}</span>
                          <button onClick={() => changeDays(line, line.days + 1)} disabled={busy || line.days >= 90}>+</button>
                        </div>
                      )}
                    </div>

                    <div className="actions-col">
                      <strong>{money(line.line_total)}</strong>
                      <button className="btn btn-sm btn-ghost btn-danger-text" onClick={() => removeLine(line)} disabled={busy}>Remove</button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* The order summary, like a shop's checkout box */}
            <aside className="summary">
              <h2>Order summary</h2>
              <div className="kv"><span>Items</span><span>{cart.items.length}</span></div>
              <div className="kv"><span>Total</span><strong>{money(cart.total)}</strong></div>

              {/* The start date only appears when the cart holds a rental */}
              {hasRent && (
                <div className="field" style={{ marginTop: 14 }}>
                  <label>Date you need the rented tools</label>
                  <input type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                  {dateError && <p className="error">{dateError}</p>}
                </div>
              )}

              <button className="btn" onClick={checkout} disabled={placing || anyGone || (hasRent && !startDate)}>
                {placing ? "Placing order..." : "Place order"}
              </button>
              <p className="note" style={{ marginTop: 10 }}>
                The seller is emailed your details and will confirm your order. Payment is arranged with the seller.
              </p>
            </aside>
          </div>
        )}
      </main>
    </>
  );
}