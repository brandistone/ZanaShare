import { useState } from "react";
// useNavigate lets code change the page; we use it to move to login after success.
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";
// ROLES is the list of account types: owner, renter, buyer (see constants.js).
import { ROLES } from "../constants";

// The empty form, defined ONCE outside the component.
// role starts as "" so the person has to choose; nothing is picked for them.
const emptyForm = {
  username: "", full_name: "", national_id: "",
  email: "", phone: "", county: "", role: "", password: "",
};

export default function Register() {
  const navigate = useNavigate();

  // The page's memory
  const [form, setForm] = useState(emptyForm);    // everything typed or chosen
  const [errors, setErrors] = useState({});       // Django's messages, e.g. {phone: ["..."]}
  const [success, setSuccess] = useState(false);  // show "Account created"?
  const [loading, setLoading] = useState(false);  // waiting for Django?

  // Runs on every keystroke or choice. It also works for the role cards,
  // because each radio button has name="role" and its own value.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Runs when the form is submitted.
  async function handleSubmit(e) {
    e.preventDefault();     // don't reload the page
    setLoading(true);
    setErrors({});          // clear old messages
    setSuccess(false);

    try {
      await api.post("/auth/register/", form);  // send everything to Django, role included
      setSuccess(true);                         // show the green banner
      setForm(emptyForm);                       // empty the form

      // Give the person two seconds to read the message, then go to login.
      // setTimeout runs a function once after a delay, in milliseconds.
      setTimeout(() => navigate("/login"), 2000);
    } catch (err) {
      // 400 means Django found something invalid (duplicate email, bad phone...).
      // err.response.data holds the messages from our serializer.
      if (err.response && err.response.status === 400) {
        setErrors(err.response.data);
      } else {
        setErrors({ general: ["Could not reach the server. Please try again."] });
      }
    } finally {
      setLoading(false);
    }
  }

  // Every Field needs these same three props, so bundle them once.
  const shared = { form, errors, onChange: handleChange };

  return (
    <AuthLayout title="Create your account" subtitle="Tell us how you will use ZanaShare.">
      {success && (
        <div className="alert alert-success">
          Account created successfully. Taking you to the login page...
        </div>
      )}
      {errors.general && <div className="alert alert-error">{errors.general[0]}</div>}

      <form onSubmit={handleSubmit}>
        {/* ACCOUNT TYPE: three radio buttons styled as cards. A radio group lets
            only one be chosen. They share name="role", and "required" makes the
            browser refuse to submit until one is picked. */}
        <div className="field">
          <label>I am joining as</label>
          <div className="roles">
            {ROLES.map((r) => (
              // The chosen card gets the extra class "selected" (see the CSS).
              <label key={r.value} className={form.role === r.value ? "role selected" : "role"}>
                {/* checked makes React control which one is chosen.
                    The real radio dot is hidden by the CSS; the whole card is the button. */}
                <input
                  type="radio" name="role" value={r.value}
                  checked={form.role === r.value} onChange={handleChange} required
                />
                <strong>{r.label}</strong>
                <span>{r.desc}</span>
              </label>
            ))}
          </div>
          {/* This is the message the old form had nowhere to show */}
          {errors.role && <p className="error">{errors.role[0]}</p>}
        </div>

        {/* {...shared} spreads the bundle into separate props.
            A "row" puts two fields side by side. */}
        <div className="row">
          <Field label="Username" name="username" {...shared} />
          <Field label="Full name (as on your ID)" name="full_name" {...shared} />
        </div>
        <div className="row">
          <Field label="National ID number" name="national_id" {...shared} />
          {/* County is optional, so required={false} */}
          <Field label="County" name="county" required={false} {...shared} />
        </div>
        {/* type="email" makes the browser check the format before sending */}
        <Field label="Email" name="email" type="email" {...shared} />
        <Field label="Phone (M-Pesa number)" name="phone" placeholder="0712345678" {...shared} />
        <Field label="Password" name="password" type="password" {...shared} />

        {/* Consent line: tells users why we collect their ID */}
        <p className="note">We collect your ID and contact details to verify members and protect tool owners.</p>

        <button className="btn" type="submit" disabled={loading || success}>
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="switch">Already have an account? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}