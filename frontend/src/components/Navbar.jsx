import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import api from "../api/client";

export default function Navbar() {
  const navigate = useNavigate();

  // The account type saved at login. This only decides which links to SHOW;
  // the server decides what is ALLOWED.
  const role = localStorage.getItem("role");

  const [count, setCount] = useState(0);   // how many tools are in the cart (the little yellow number)

  useEffect(() => {
    // Asks the server how many lines the cart has.
    function loadCount() {
      if (!localStorage.getItem("access")) return;   // not logged in: nothing to ask
      api.get("/orders/cart/")
        .then((res) => setCount(res.data.items.length))
        .catch(() => {});   // a failure here must never break the navbar
    }
    loadCount();   // once when the navbar appears
    // Other pages announce "cart-changed" after adding or removing something, so the
    // number updates immediately without reloading the page.
    window.addEventListener("cart-changed", loadCount);
    return () => window.removeEventListener("cart-changed", loadCount);   // clean up when the navbar goes away
  }, []);

  // Logging out deletes the tokens and the saved role.
  function logout() {
    localStorage.removeItem("access");
    localStorage.removeItem("refresh");
    localStorage.removeItem("role");
    navigate("/login");
  }

  return (
    <header className="topbar">
      {/* The logo now leads to the dashboard */}
      <Link to="/dashboard" className="brand" style={{ color: "#fff", textDecoration: "none" }}>
        <span className="brand-mark">Z</span> ZanaShare
      </Link>

      <nav className="nav">
        <NavLink to="/browse">Browse</NavLink>
        <NavLink to="/wishlist">Wishlist</NavLink>
        <NavLink to="/cart">
          Cart{count > 0 && <span className="count">{count}</span>}
        </NavLink>
        <NavLink to="/orders" end>My orders</NavLink>

        {/* Owner-only links. role === "owner" && (...) shows each one only for owners. */}
        {role === "owner" && <NavLink to="/orders/incoming">Incoming</NavLink>}
        {role === "owner" && <NavLink to="/my-listings">My listings</NavLink>}
        {role === "owner" && <NavLink to="/subscription">Subscription</NavLink>}

        <NavLink to="/profile">Profile</NavLink>

        <button
          className="btn btn-ghost"
          style={{ color: "#fff", borderColor: "rgba(255,255,255,.3)" }}
          onClick={logout}
        >
          Log out
        </button>
      </nav>
    </header>
  );
}