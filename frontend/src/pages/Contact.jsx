import { useState } from "react";
import PublicLayout from "../components/PublicLayout";

// PLACEHOLDERS: replace these with your real details.
const CONTACT_EMAIL = "hello@zanashare.example";
const CONTACT_PHONE = "+254 700 000 000";
const CONTACT_PLACE = "Nairobi, Kenya";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", message: "" });

  // Runs on every keystroke: update only the field being typed in.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // For now the form opens the visitor's own email app with the message filled in.
  // That needs no backend and is honest about what it does.
  // encodeURIComponent makes spaces and symbols safe to put in a web address.
  function handleSubmit(e) {
    e.preventDefault();
    const subject = encodeURIComponent(`ZanaShare message from ${form.name}`);
    const body = encodeURIComponent(`${form.message}\n\nFrom: ${form.name} (${form.email})`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  }

  return (
    <PublicLayout>
      <section className="section">
        <h1 style={{ color: "var(--forest)", fontSize: "2.4rem" }}>Contact us</h1>
        <p className="lead">Questions, feedback or problems with an order? We would like to hear from you.</p>

        {/* Two columns: details on the left, form on the right */}
        <div className="contact-grid">
          <div className="info">
            <h3>Get in touch</h3>
            <p>Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
            <p>Phone: {CONTACT_PHONE}</p>
            <p>Based in {CONTACT_PLACE}</p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label>Your name</label>
              <input name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div className="field">
              <label>Your email</label>
              <input name="email" type="email" value={form.email} onChange={handleChange} required />
            </div>
            <div className="field">
              <label>Message</label>
              <textarea name="message" rows={5} value={form.message} onChange={handleChange} required />
            </div>
            <button className="btn btn-auto" type="submit">Send message</button>
          </form>
        </div>
      </section>
    </PublicLayout>
  );
}