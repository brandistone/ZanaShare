import { useState } from "react";
// useParams reads the two pieces out of the link: /reset-password/<uid>/<token>
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import AuthLayout from "../components/AuthLayout";
import Field from "../components/Field";

export default function ResetPassword() {
  const { uid, token } = useParams();   // both come from the link in the email
  const navigate = useNavigate();

  const [form, setForm] = useState({ new_password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});

    // Check the two boxes match in the browser first; no need to ask the server.
    if (form.new_password !== form.confirm) {
      setErrors({ confirm: ["The two passwords do not match."] });
      return;
    }

    setLoading(true);
    try {
      // The confirm box stays in the browser; only what the server needs is sent.
      await api.post("/auth/reset-password/", { uid, token, new_password: form.new_password });
      setDone(true);
      setTimeout(() => navigate("/login"), 2500);   // show the message for 2.5 seconds, then go to login
    } catch (err) {
      const data = (err.response && err.response.data) || {};
      // "detail" = a link problem (invalid or expired); other keys belong under a field.
      if (data.detail) setErrors({ general: [data.detail] });
      else if (err.response && err.response.status === 400) setErrors(data);
      else setErrors({ general: ["Could not reach the server. Please try again."] });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Choose a new password" subtitle="Pick something you have not used before.">
      {done && <div className="alert alert-success">Password reset. Taking you to the login page...</div>}
      {errors.general && (
        <div className="alert alert-error">
          {errors.general[0]} <Link to="/forgot-password">Ask for a new link</Link>
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <Field label="New password" name="new_password" type="password" form={form} errors={errors} onChange={handleChange} />
        <Field label="Confirm new password" name="confirm" type="password" form={form} errors={errors} onChange={handleChange} />
        <button className="btn" type="submit" disabled={loading || done}>
          {loading ? "Saving..." : "Reset password"}
        </button>
      </form>
    </AuthLayout>
  );
}