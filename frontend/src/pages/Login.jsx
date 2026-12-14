import { useState } from "react";
// Link = a clickable link that changes page without reloading the site.
// useNavigate = a function that changes page from code, after something finishes.
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";                     // our axios helper (adds the login token to requests)
import AuthLayout from "../components/AuthLayout";   // the green side panel shared with Register

export default function Login() {
  const navigate = useNavigate();   // call navigate("/dashboard") to switch pages

  // ----- The page's memory. Each line is [value, function to change it] = useState(startValue) -----
  const [form, setForm] = useState({ username: "", password: "" });   // what the person has typed
  const [error, setError] = useState("");          // red message to show ("" means none)
  const [loading, setLoading] = useState(false);   // true while we wait for Django

  // Runs on every keystroke in either box.
  function handleChange(e) {
    // Copy the current form, then replace only the box being typed in.
    // e.target.name is the input's name attribute ("username" or "password").
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Runs when the form is submitted. async means it can wait for the server.
  async function handleSubmit(e) {
    e.preventDefault();   // stop the browser reloading the page, which would wipe the form
    setLoading(true);     // disables the button and changes its text
    setError("");         // clear any old message

    try {
      // Send the username and password to Django. If correct, it replies with two tokens.
      const res = await api.post("/auth/login/", form);

      // Save both tokens in the browser so they survive a page reload.
      // client.js reads "access" from here and attaches it to every later request.
      localStorage.setItem("access", res.data.access);
      localStorage.setItem("refresh", res.data.refresh);

      // Ask Django who we are, to learn the account type chosen at registration.
      // This call works because the token above is now saved.
      const me = await api.get("/auth/me/");
      localStorage.setItem("role", me.data.role);   // the Navbar reads this to decide which links to show

      if (me.data.role === "owner") {
        // Owners need an active subscription to list tools, so check it.
        // A separate try/catch means a failure here can't make a successful login look failed.
        let hasPlan = true;   // if the check fails, send them to the dashboard anyway
        try {
          const sub = await api.get("/subscriptions/me/");
          hasPlan = sub.data.active;   // true or false
        } catch {
          hasPlan = true;
        }
        // condition ? A : B means "if true go to A, otherwise B".
        navigate(hasPlan ? "/dashboard" : "/subscription");
      } else {
        // Customers (renters and buyers) have nothing to pay: straight in.
        navigate("/dashboard");
      }
    } catch (err) {
      // 401 means Django rejected the username or password.
      if (err.response && err.response.status === 401) {
        setError("Invalid username or password");
      } else {
        // Anything else, such as the Django server being switched off.
        setError("An error occurred. Please try again later.");
      }
    } finally {
      setLoading(false);   // runs whether it worked or failed: re-enable the button
    }
  }

  return (
    // The whole page is wrapped in the layout; the form becomes its "children".
    <AuthLayout title="Welcome back" subtitle="Log in to find tools or list your own.">
      {/* "error && ..." shows the red banner only when error isn't empty */}
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="field">
          <label>Username</label>
          {/* name tells handleChange which box changed.
              value keeps the box in sync with our state.
              required makes the browser refuse an empty submit. */}
          <input name="username" value={form.username} onChange={handleChange} required />
        </div>

        <div className="field">
          <label>Password</label>
          {/* type="password" shows dots instead of letters */}
          <input type="password" name="password" value={form.password} onChange={handleChange} required />
        </div>

        {/* Takes people who forgot their password to the reset-request page.
            textAlign right puts it under the password box's right edge;
            the negative top margin (-6px) pulls it up closer to that box. */}
        <p className="switch" style={{ textAlign: "right", margin: "-6px 0 16px" }}>
          <Link to="/forgot-password">Forgot password?</Link>
        </p>

        {/* Disabled while loading so nobody double-clicks. */}
        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Logging in..." : "Login"}
        </button>
      </form>

      <p className="switch">Don't have an account? <Link to="/register">Create one</Link></p>
    </AuthLayout>
  );
}