import { Link } from "react-router-dom";

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Link to="/" className="brand" style={{ color: "#fff", textDecoration: "none" }}>
          <span className="brand-mark">Z</span> ZanaShare
        </Link>

        <div className="auth-pitch">
          <h2>Tools your neighbours already own.</h2>
          <ul>
            <li>Rent a plough, sprayer or pump by the day</li>
            <li>Pay safely with M-Pesa</li>
            <li>Get your deposit back when the tool returns</li>
          </ul>
        </div>

        <div className="auth-foot">Farmers helping farmers across Kenya</div>
      </aside>

      <main className="auth-main">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="sub">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}