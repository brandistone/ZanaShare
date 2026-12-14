import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";

export default function Subscription() {
  const navigate = useNavigate();

  // The page's memory
  const [plans, setPlans] = useState([]);         // packages from Django
  const [status, setStatus] = useState(null);     // this owner's current standing
  const [payingId, setPayingId] = useState(null); // which plan's button is working
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Fetch the plans and this owner's status. Called on load and after paying.
  function load() {
    api.get("/subscriptions/plans/").then((res) => setPlans(res.data));
    api.get("/subscriptions/me/").then((res) => setStatus(res.data));
  }

  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    // Only owners pay platform fees. Customers have nothing to do here.
    if (localStorage.getItem("role") !== "owner") {
      navigate("/dashboard");
      return;
    }
    load();
  }, []);

  async function pay(plan) {
    setPayingId(plan.id);
    setMessage("");
    setError("");
    try {
      // TEST MODE: this grants the plan without taking money.
      // When M-Pesa is connected, this call becomes the STK Push request.
      const res = await api.post("/subscriptions/test-activate/", { plan_id: plan.id });
      setMessage(res.data.detail);
      load();   // refresh the status banner
    } catch (err) {
      setError(
        (err.response && err.response.data && err.response.data.detail) ||
        "Could not complete the payment. Please try again."
      );
    } finally {
      setPayingId(null);
    }
  }

  if (!status) return <p className="page">Loading...</p>;

  // Turns the ISO date from Django into something readable, e.g. 6/1/2027
  const until = status.paid_until ? new Date(status.paid_until).toLocaleDateString() : null;

  return (
    <>
      <Navbar />

      <main className="page">
        <h1>Subscription</h1>
        <p className="sub">Owners pay a platform fee to list tools. Choose the plan that suits you.</p>

        {/* Status banner: green when covered, amber when not */}
        {status.active ? (
          <div className="alert alert-success">
            {status.plan} plan active until {until}. You have listed {status.tools_used}{" "}
            {status.max_tools === null ? "tools (no limit)" : `of ${status.max_tools} tools`}.
          </div>
        ) : (
          <div className="alert alert-warn">
            {until ? `Your subscription ended on ${until}.` : "You have no subscription yet."}{" "}
            Pick a plan below to start listing.
          </div>
        )}

        {message && <div className="alert alert-success">{message}</div>}
        {error && <div className="alert alert-error">{error}</div>}

        {/* One card per plan, built from whatever Django returns */}
        <div className="plans">
          {plans.map((p) => (
            <div className="plan" key={p.id}>
              <h3>{p.name}</h3>
              {/* Number() then toLocaleString() adds commas: 6000 becomes 6,000 */}
              <div className="plan-price">KES {Number(p.price).toLocaleString()}</div>
              <p className="tool-meta">{p.days} days</p>
              <p className="tool-meta">
                {p.max_tools === null ? "Unlimited tools" : `Up to ${p.max_tools} tools`}
              </p>
              <button className="btn" onClick={() => pay(p)} disabled={payingId !== null}>
                {payingId === p.id ? "Processing..." : `Pay KES ${Number(p.price).toLocaleString()}`}
              </button>
            </div>
          ))}
        </div>

        <p className="note" style={{ marginTop: 20 }}>
          Test mode: payment is simulated until M-Pesa is connected.
        </p>
        <p className="switch" style={{ textAlign: "left" }}>
          <Link to="/dashboard">Skip for now</Link>
        </p>
      </main>
    </>
  );
}