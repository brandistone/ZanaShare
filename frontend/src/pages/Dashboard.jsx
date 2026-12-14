import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import { ROLES, labelFor } from "../constants";

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);   // null until Django sends our details
  const [sub, setSub] = useState(null);     // owners only: subscription and listing count

  function logout() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    localStorage.removeItem("role");
    navigate("/login");
  }

  // Runs once when the page opens. This is what PROTECTS the page.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }

    api
      .get("/auth/me/")
      .then((res) => {
        setUser(res.data);
        localStorage.setItem("role", res.data.role);   // keep the Navbar's copy fresh

        // Only owners have a subscription and listings.
        // /subscriptions/me/ returns both the status and the tool count.
        if (res.data.role === "owner") {
          api
            .get("/subscriptions/me/")
            .then((r) => setSub(r.data))
            .catch(() => setSub({ active: false, tools_used: 0, max_tools: null, paid_until: null }));
        }
      })
      .catch(() => logout());   // refused (e.g. token expired): clear and go to login
  }, []);

  // Until the details arrive, user is null; this stops the code below crashing.
  if (!user) return <p className="page">Loading...</p>;

  const isOwner = user.role === "owner";

  return (
    <>
      <Navbar />

      <main className="page">
        <h1>Karibu, {user.full_name}</h1>
        <p className="sub">Here is your account at a glance.</p>

        {/* A nudge for owners who can't list yet */}
        {isOwner && sub && !sub.active && (
          <div className="alert alert-warn">
            You need an active subscription to list tools.{" "}
            <Link to="/subscription"><strong>Choose a plan</strong></Link>
          </div>
        )}

        <div className="cards">
          <div className="card">
            <div className="label">Account type</div>
            <div className="value">{labelFor(ROLES, user.role)}</div>
          </div>
          <div className="card">
            <div className="label">M-Pesa number</div>
            <div className="value">{user.phone}</div>
          </div>
          <div className="card">
            <div className="label">County</div>
            <div className="value">{user.county || "Not set"}</div>
          </div>

          {/* Owner-only cards. "isOwner && sub && (...)" shows them only when all are true. */}
          {isOwner && sub && (
            <>
              <div className="card">
                <div className="label">Your listings</div>
                <div className="value">
                  {sub.tools_used}
                  {sub.max_tools !== null && <span className="of"> / {sub.max_tools}</span>}
                </div>
              </div>
              <div className="card">
                <div className="label">Subscription</div>
                <div style={{ marginTop: 8 }}>
                  <span className={sub.active ? "badge badge-ok" : "badge badge-wait"}>
                    {sub.active ? "Active" : "Not active"}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="card">
            <div className="label">Identity</div>
            <div style={{ marginTop: 8 }}>
              <span className={user.id_verified ? "badge badge-ok" : "badge badge-wait"}>
                {user.id_verified ? "Verified" : "Pending verification"}
              </span>
            </div>
          </div>
        </div>

        <section className="actions">
          <h2>What would you like to do?</h2>
          <div className="action-grid">
                        {isOwner ? (
              <>
                <Link to="/tools/new" className="action action-link">
                  <h3>List a tool</h3>
                  <p>Put your tool up for rent or sale and start earning.</p>
                </Link>
                <Link to="/my-listings" className="action action-link">
                  <h3>My listings</h3>
                  <p>Edit, hide or remove the tools you have listed.</p>
                </Link>
              </>
            ) : (
              <Link to="/browse" className="action action-link">
                <h3>Browse tools</h3>
                <p>Find a tool to rent or buy from owners near you.</p>
              </Link>
            )}
          </div>
        </section>
      </main>
    </>
  );
}