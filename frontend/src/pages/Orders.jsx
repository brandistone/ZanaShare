import { useEffect, useState } from "react";
// useLocation gives us the "state" that the cart page passed along when it redirected here.
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import { money } from "../constants";

// How each status is shown: the words, and the badge colour class.
const STATUS = {
  pending: { label: "Pending", cls: "badge badge-wait" },
  confirmed: { label: "Confirmed", cls: "badge badge-ok" },
  completed: { label: "Completed", cls: "badge badge-done" },
  cancelled: { label: "Cancelled", cls: "badge badge-off" },
};

// One component serves two pages. "as" is "buyer" (My orders) or "seller" (Incoming orders).
export default function Orders({ as }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isSeller = as === "seller";

  const [orders, setOrders] = useState(null);   // null until loaded
  const [busyId, setBusyId] = useState(null);   // the order being changed right now
  const [error, setError] = useState("");

  // Runs when the page opens, and again if we switch between the two order pages.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    if (isSeller && localStorage.getItem("role") !== "owner") {
      navigate("/dashboard");   // only owners receive orders
      return;
    }
    setOrders(null);   // show "Loading" again while the other list loads
    api.get("/orders/", { params: { as } })
      .then((res) => setOrders(res.data))
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");
        else setError("Could not load your orders.");
      });
  }, [as]);

  // The action buttons (Confirm, Decline, Cancel, Mark completed).
  async function act(order, status) {
    setBusyId(order.id);
    setError("");
    try {
      const res = await api.post(`/orders/${order.id}/status/`, { status });
      // The server returns the updated order. Swap it into the list.
      setOrders(orders.map((o) => (o.id === order.id ? res.data : o)));
    } catch (err) {
      setError((err.response && err.response.data && err.response.data.detail) || "Could not update that order.");
    } finally {
      setBusyId(null);
    }
  }

  if (orders === null && !error) return <><Navbar /><main className="page"><p>Loading...</p></main></>;

  return (
    <>
      <Navbar />

      <main className="page">
        <h1>{isSeller ? "Incoming orders" : "My orders"}</h1>
        <p className="sub">
          {isSeller ? "Orders other members have placed on your tools." : "Orders you have placed."}
        </p>

        {/* The cart page sends us here with state { placed: true } after a successful checkout */}
        {!isSeller && location.state && location.state.placed && (
          <div className="alert alert-success">
            Order placed! The seller has been emailed and will confirm it shortly. You will see their contact details once they do.
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        {orders && orders.length === 0 && (
          <div className="action">
            <h3>{isSeller ? "No orders yet" : "You haven't ordered anything yet"}</h3>
            <p>{isSeller ? "Orders appear here when someone buys or rents your tools." : <><Link to="/browse"><strong>Browse tools</strong></Link> to get started.</>}</p>
          </div>
        )}

        <div className="rows">
          {orders && orders.map((o) => {
            const busy = busyId === o.id;
            const s = STATUS[o.status];
            return (
              <article className="order" key={o.id}>
                {/* Header: order number and date on the left, status on the right */}
                <div className="order-head">
                  <div>
                    <strong>Order #{o.id}</strong>
                    <span className="tool-meta"> · {new Date(o.created_at).toLocaleDateString()}</span>
                  </div>
                  <span className={s.cls}>{s.label}</span>
                </div>

                {/* The items in this order */}
                {o.items.map((i) => (
                  <div className="kv" key={i.id}>
                    <span>
                      {i.tool_id ? <Link to={`/tools/${i.tool_id}`}>{i.name}</Link> : i.name}
                      {i.listing_type === "rent" && <span className="tool-meta"> · {i.days} day{i.days > 1 && "s"} at {money(i.unit_price)}</span>}
                    </span>
                    <span>{money(i.line_total)}</span>
                  </div>
                ))}

                <div className="kv"><strong>Total</strong><strong>{money(o.total)}</strong></div>
                {o.start_date && <p className="tool-meta">Needed from {o.start_date}</p>}
                <p className="tool-meta">Payment: {o.paid ? "Paid" : "To be arranged with the " + (isSeller ? "buyer" : "seller")}</p>

                {/* The other person */}
                <div className="other">
                  <strong>{isSeller ? "Buyer" : "Seller"}: {o.other.name}</strong>
                  {o.other.email ? (
                    <>
                      <p><a href={`mailto:${o.other.email}`}>{o.other.email}</a> · <a href={`tel:+${o.other.phone}`}>+{o.other.phone}</a></p>
                      <p className="tool-meta">{o.other.county}</p>
                    </>
                  ) : (
                    <p className="tool-meta">Contact details appear once the seller confirms.</p>
                  )}
                </div>

                {/* Buttons. Which ones show depends on who is looking and the order's status.
                    The server enforces the same rules, so these only save needless clicks. */}
                <div className="order-actions">
                  {isSeller && o.status === "pending" && (
                    <>
                      <button className="btn btn-sm" onClick={() => act(o, "confirmed")} disabled={busy}>Confirm</button>
                      <button className="btn btn-sm btn-ghost btn-danger-text" onClick={() => act(o, "cancelled")} disabled={busy}>Decline</button>
                    </>
                  )}
                  {isSeller && o.status === "confirmed" && (
                    <>
                      <button className="btn btn-sm" onClick={() => act(o, "completed")} disabled={busy}>Mark completed</button>
                      <button className="btn btn-sm btn-ghost btn-danger-text" onClick={() => act(o, "cancelled")} disabled={busy}>Cancel</button>
                    </>
                  )}
                  {!isSeller && o.status === "pending" && (
                    <button className="btn btn-sm btn-ghost btn-danger-text" onClick={() => act(o, "cancelled")} disabled={busy}>Cancel order</button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </>
  );
}