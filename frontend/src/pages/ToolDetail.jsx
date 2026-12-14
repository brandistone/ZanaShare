import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import { CATEGORIES, LISTING_TYPES, labelFor, money } from "../constants";

export default function ToolDetail() {
  const { id } = useParams();      // the tool's id from the address
  const navigate = useNavigate();

  // ----- The page's memory -----
  const [tool, setTool] = useState(null);       // the tool being viewed
  const [me, setMe] = useState(null);           // the logged-in person
  const [status, setStatus] = useState(null);   // { verified, interested, contact }
  const [inCart, setInCart] = useState(false);  // is this tool already in my cart?
  const [wished, setWished] = useState(false);  // have I saved it?
  const [message, setMessage] = useState("");   // the note to the seller
  const [sending, setSending] = useState(false);
  const [adding, setAdding] = useState(false);  // true while "Add to cart" is working
  const [error, setError] = useState("");

  // Runs when the page opens, and again if the id changes.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    // Five requests at once; the page waits for all of them.
    Promise.all([
      api.get(`/tools/${id}/`),
      api.get("/auth/me/"),
      api.get(`/tools/${id}/interest/`),
      api.get("/orders/cart/"),
      api.get("/orders/wishlist/"),
    ])
      .then(([t, m, s, c, w]) => {
        setTool(t.data);
        setMe(m.data);
        setStatus(s.data);
        // some() asks: is there ANY line in the cart for this tool?
        setInCart(c.data.items.some((line) => line.tool.id === t.data.id));
        setWished(w.data.ids.includes(t.data.id));
      })
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");
        else setError("Could not load this tool.");
      });
  }, [id]);

  // "Add to cart" clicked.
  async function addToCart() {
    setAdding(true);
    setError("");
    try {
      await api.post("/orders/cart/", { tool_id: tool.id });
      setInCart(true);
      window.dispatchEvent(new Event("cart-changed"));   // tells the navbar to refresh its number
    } catch (err) {
      setError((err.response && err.response.data && err.response.data.detail) || "Could not add it to your cart.");
    } finally {
      setAdding(false);
    }
  }

  // The heart clicked.
  async function toggleWish() {
    try {
      const res = await api.post("/orders/wishlist/toggle/", { tool_id: tool.id });
      setWished(res.data.wished);
    } catch {
      setError("Could not update your wishlist.");
    }
  }

  // "I'm interested" clicked: asks the seller a question and reveals their details.
  async function sendInterest() {
    setSending(true);
    setError("");
    try {
      const res = await api.post(`/tools/${id}/interest/`, { message });
      setStatus({ ...status, interested: true, contact: res.data.contact });
    } catch (err) {
      setError((err.response && err.response.data && err.response.data.detail) || "Could not send your interest. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (error && !tool) {
    return <><Navbar /><main className="page"><div className="alert alert-error">{error}</div></main></>;
  }
  if (!tool || !me || !status) return <p className="page">Loading...</p>;   // stops the code below crashing

  const isRent = tool.listing_type === "rent";
  const isMine = tool.owner === me.id;   // is the viewer the owner?

  return (
    <>
      <Navbar />

      <main className="page">
        <p className="switch" style={{ textAlign: "left", marginTop: 0 }}>
          <Link to="/browse">← Back to browse</Link>
        </p>

        <div className="detail">
          {/* LEFT: the photo */}
          <div>
            {tool.photo ? (
              <img className="detail-photo" src={tool.photo} alt={tool.name} />
            ) : (
              <div className="detail-photo tool-photo-empty">{labelFor(CATEGORIES, tool.category)[0]}</div>
            )}
          </div>

          {/* RIGHT: details, buy buttons, contact panel */}
          <div>
            <span className={isRent ? "badge badge-ok" : "badge badge-sale"}>
              {labelFor(LISTING_TYPES, tool.listing_type)}
            </span>
            <h1 style={{ marginTop: 10 }}>{tool.name}</h1>
            <p className="tool-meta">{labelFor(CATEGORIES, tool.category)} · {tool.county}</p>
            <p className="tool-price" style={{ fontSize: "1.6rem" }}>
              {money(tool.price)}{isRent && <span> / day</span>}
            </p>
            {tool.description && <p>{tool.description}</p>}
            <p className="tool-owner">
              Listed by {tool.owner_name}
              {tool.owner_verified && <span className="verified"> ✓ Verified</span>}
            </p>

            {/* BUY BUTTONS: not for the owner, and not for a tool that is gone */}
            {!isMine && (
              <div className="buy-row">
                {!tool.is_available ? (
                  <span className="badge badge-off">Currently unavailable</span>
                ) : inCart ? (
                  // Already in the cart: the button becomes a link to it
                  <Link to="/cart" className="btn btn-auto">View cart</Link>
                ) : (
                  <button className="btn btn-auto" onClick={addToCart} disabled={adding}>
                    {adding ? "Adding..." : isRent ? "Add to cart (rent)" : "Add to cart (buy)"}
                  </button>
                )}
                <button
                  className={wished ? "btn btn-auto btn-ghost saved" : "btn btn-auto btn-ghost"}
                  onClick={toggleWish}
                >
                  {wished ? "♥ Saved" : "♡ Save"}
                </button>
              </div>
            )}
            {error && <p className="error">{error}</p>}

            {/* CONTACT PANEL: shows one of four things */}
            <div className="contact-box">
              {isMine ? (
                <>
                  <p>This is your listing.</p>
                  <Link to={`/tools/${tool.id}/edit`}><strong>Edit this listing</strong></Link>
                </>
              ) : !status.verified ? (
                <>
                  <h3>Contact the seller</h3>
                  <p className="tool-meta">
                    Your ID has not been verified yet. Once an admin verifies it, you can contact
                    sellers, see their details and place orders.
                  </p>
                </>
              ) : status.interested ? (
                <>
                  <h3>Seller details</h3>
                  <div className="alert alert-success" style={{ marginTop: 10 }}>The seller has been emailed your details.</div>
                  <p><strong>{status.contact.name}</strong></p>
                  <p>Email: <a href={`mailto:${status.contact.email}`}>{status.contact.email}</a></p>
                  <p>Phone: <a href={`tel:+${status.contact.phone}`}>+{status.contact.phone}</a></p>
                  <p>County: {status.contact.county || "Not given"}</p>
                </>
              ) : (
                <>
                  <h3>Have a question first?</h3>
                  <div className="field" style={{ marginTop: 10 }}>
                    <label>Message to the seller (optional)</label>
                    <textarea
                      rows={3} value={message} maxLength={500}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="e.g. Is it still available this weekend?"
                    />
                  </div>
                  <button className="btn" onClick={sendInterest} disabled={sending || !tool.is_available}>
                    {sending ? "Sending..." : "I'm interested"}
                  </button>
                  <p className="note" style={{ marginTop: 10 }}>
                    Your name, email, phone number and county will be emailed to the seller.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}