import { Link } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";
// The same category list the Browse filters use, so the home page never drifts from it.
import { CATEGORIES } from "../constants";

// The three steps are written as data and drawn with map() below.
// Adding a step means adding one line here, not copying a block of markup.
const STEPS = [
  { title: "Find a tool", text: "Search by category and county to see what is available near you." },
  { title: "Pay with M-Pesa", text: "Confirm your order and pay straight from your phone." },
  { title: "Use it and return it", text: "Collect the tool, do the job, and return it when your rental ends." },
];

export default function Home() {
  const loggedIn = Boolean(localStorage.getItem("access"));

  return (
    <PublicLayout>
      {/* HERO: the first thing visitors see. It states what the site does and
          gives two clear next steps. */}
      <section className="hero">
        <div className="hero-inner">
          <h1>Need a tool? Rent it from someone nearby.</h1>
          <p>
            ZanaShare connects people who own tools with people who need them.
            Rent by the day or buy outright, and pay with M-Pesa.
          </p>
          <div className="hero-actions">
            {loggedIn ? (
              <Link to="/dashboard" className="btn btn-auto btn-light">Go to your dashboard</Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-auto btn-light">Create a free account</Link>
                <Link to="/login" className="btn btn-auto btn-outline-light">Log in</Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS: the steps really are a sequence, so numbering them is honest */}
      <section className="section">
        <h2>How it works</h2>
        <p className="lead">Three steps from needing a tool to having it in your hands.</p>
        <div className="steps">
          {STEPS.map((s, i) => (
            // key helps React track list items; i + 1 turns index 0, 1, 2 into 1, 2, 3
            <div className="step" key={s.title}>
              <div className="step-n">{i + 1}</div>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CATEGORIES: one tile per category from constants.js.
          [0] takes the first letter of the label for the little leaf mark. */}
      <section className="section" style={{ paddingTop: 0 }}>
        <h2>What you can find</h2>
        <p className="lead">Tools for the trades, listed by owners in your county.</p>
        <div className="cats">
          {CATEGORIES.map((c) => (
            <div className="cat" key={c.value}>
              <span className="cat-mark">{c.label[0]}</span>
              {c.label}
            </div>
          ))}
        </div>
      </section>

      {/* OWNERS BAND: speaks to the other side of the marketplace */}
      <section className="band">
        <div className="band-inner">
          <div>
            <h2>Own tools sitting idle?</h2>
            <p className="lead" style={{ margin: "6px 0 0" }}>
              List them for rent or sale and start earning. Listing runs on a simple subscription.
            </p>
          </div>
          <Link to="/register" className="btn btn-auto">Start listing</Link>
        </div>
      </section>
    </PublicLayout>
  );
}