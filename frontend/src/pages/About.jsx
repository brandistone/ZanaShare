import { Link } from "react-router-dom";
import PublicLayout from "../components/PublicLayout";

export default function About() {
  return (
    <PublicLayout>
      {/* "prose" limits line length so paragraphs stay easy to read */}
      <section className="section prose">
        <h1 style={{ color: "var(--forest)", fontSize: "2.4rem" }}>About ZanaShare</h1>

        <p className="lead">
          Good tools are expensive, and most of them spend most of their time unused.
          ZanaShare puts them to work.
        </p>

        <h2>What we do</h2>
        <p>
          ZanaShare is a marketplace where owners list tools for rent or sale, and
          people who need a tool find one close to home. Rent for the days you need
          it, or buy it outright, and pay with M-Pesa.
        </p>

        <h2>Why you can trust it</h2>
        <p>
          Every member signs up with their full name, national ID, phone number and
          email. Members are verified before they can rent, and owners can see who
          they are lending to. We collect only what we need to protect owners and
          renters, and we never show your ID number to other members.
        </p>

        <h2>How we sustain it</h2>
        <p>
          Renting and buying are free to browse. Owners pay a small subscription to
          list their tools, which keeps the platform running.
        </p>

        <div style={{ marginTop: 32 }}>
          <Link to="/register" className="btn btn-auto">Join ZanaShare</Link>
        </div>
      </section>
    </PublicLayout>
  );
}