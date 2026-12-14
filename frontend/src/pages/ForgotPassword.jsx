import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/client";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";

export default function ForgotPassword() {
  const [form, setForm] = useState({ email: "" });   // Field expects an object, even for one box
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);           // true once the request went through
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setErrors({});
    try {
      await api.post("/auth/forgot-password/", form);
      setSent(true);   // we show the same message whether or not the email exists
    } catch {
      setErrors({ general: ["Could not reach the server. Please try again."] });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Forgot your password?" subtitle="Enter your email and we will send you a link to choose a new one.">
      {sent && (
        <div className="alert alert-success">
          If that email is registered, a reset link is on its way. Check your inbox (and spam folder).
        </div>
      )}
      {errors.general && <div className="alert alert-error">{errors.general[0]}</div>}

      <form onSubmit={handleSubmit}>
        <Field label="Email" name="email" type="email" form={form} errors={errors} onChange={handleChange} />
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </button>
      </form>

      <p className="switch"><Link to="/login">Back to login</Link></p>
    </AuthLayout>
  );
}