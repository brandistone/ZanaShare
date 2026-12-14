import { Link, NavLink } from "react-router-dom";

// The header and footer shared by Home, About and Contact.
// "children" is whatever we place between <PublicLayout> and </PublicLayout>:
// each page supplies only its own content.
export default function PublicLayout({ children }) {
  // Boolean(...) turns the saved token into true or false.
  // Someone who is already logged in sees "Dashboard" instead of Log in / Register.
  const loggedIn = Boolean(localStorage.getItem("access"));

  return (
    <>
      <header className="pub-head">
        {/* The logo links back to the home page */}
        <Link to="/" className="brand">
          <span className="brand-mark">Z</span> ZanaShare
        </Link>

        <nav className="pub-nav">
          {/* NavLink adds the class "active" on the page you are on.
              "end" on the Home link stops it counting as active on every page,
              because "/" is the start of every address. */}
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/contact">Contact</NavLink>
        </nav>

        <div className="pub-actions">
          {loggedIn ? (
            <Link to="/dashboard" className="btn btn-auto btn-light">Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn btn-auto btn-outline-light">Log in</Link>
              <Link to="/register" className="btn btn-auto btn-light">Register</Link>
            </>
          )}
        </div>
      </header>

      {/* The page's own content goes here */}
      <main>{children}</main>

      <footer className="pub-foot">
        <div className="pub-foot-inner">
          <div>
            <div className="brand" style={{ color: "#fff" }}>
              <span className="brand-mark">Z</span> ZanaShare
            </div>
            <p>Rent or buy the tools you need, close to home.</p>
          </div>
          <div>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/login">Log in</Link>
            <Link to="/register">Register</Link>
          </div>
        </div>
      </footer>
    </>
  );
}