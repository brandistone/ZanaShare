import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";                   // axios helper that adds the login token
import Navbar from "../components/Navbar";         // the green top bar
import Field from "../components/Field";           // label + input + error message
import { ROLES, labelFor } from "../constants";    // labelFor("customer") gives "Renter / Buyer"

// Picks out only the fields the member may edit from the server's profile object.
// Defined outside the component because it doesn't use any of the component's state.
function editable(u) {
  return {
    full_name: u.full_name,
    email: u.email,
    phone: u.phone,
    county: u.county || "",   // "||" means "or": an empty county becomes "" so the input never receives null
  };
}

export default function Profile() {
  const navigate = useNavigate();

  // ----- The page's memory -----
  const [tab, setTab] = useState("details");   // which tab is open: "details" or "password"
  const [user, setUser] = useState(null);      // the server's copy of the profile (shown as read-only facts)
  const [form, setForm] = useState(null);      // the editable fields; null until the profile loads
  const [errors, setErrors] = useState({});    // Django's messages for the details form
  const [saved, setSaved] = useState("");      // green message after saving details
  const [saving, setSaving] = useState(false); // true while the save request runs

  const [pw, setPw] = useState({ current_password: "", new_password: "", confirm: "" });   // password form
  const [pwErrors, setPwErrors] = useState({});
  const [pwSaved, setPwSaved] = useState("");
  const [pwSaving, setPwSaving] = useState(false);

  // Runs once when the page opens: load the profile.
  useEffect(() => {
    if (!localStorage.getItem("access")) {   // no login token saved
      navigate("/login");
      return;
    }
    api
      .get("/auth/me/")
      .then((res) => {
        setUser(res.data);            // keep the full profile
        setForm(editable(res.data));  // and copy the editable part into the form
      })
      .catch(() => navigate("/login"));   // refused (e.g. expired token): back to login
  }, []);

  // Runs on every keystroke in the details form. e.target.name says which field changed.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Same idea for the password form.
  function handlePwChange(e) {
    setPw({ ...pw, [e.target.name]: e.target.value });
  }

  // Runs when "Save changes" is clicked.
  async function saveDetails(e) {
    e.preventDefault();   // stop the browser reloading the page
    setSaving(true);
    setErrors({});        // clear old errors
    setSaved("");         // clear the old success message

    try {
      // PATCH means "change only these fields". Django replies with the updated profile.
      const res = await api.patch("/auth/me/", form);

      // Did this save take away the verified badge? (Only happens when the name changed.)
      const lostVerification = user.id_verified && !res.data.id_verified;

      setUser(res.data);              // refresh what the page shows
      setForm(editable(res.data));    // refresh the form (the phone is shown in its cleaned form)
      setSaved(
        lostVerification
          ? "Details saved. Because your name changed, your ID needs to be verified again."
          : "Details saved."
      );
    } catch (err) {
      if (err.response && err.response.status === 400) {
        setErrors(err.response.data);   // Django's field messages, e.g. {phone: ["..."]}
      } else if (err.response && err.response.status === 401) {
        navigate("/login");             // token expired
      } else {
        setErrors({ general: ["Could not reach the server. Please try again."] });
      }
    } finally {
      setSaving(false);   // runs whether it worked or failed
    }
  }

  // Runs when "Change password" is clicked.
  async function savePassword(e) {
    e.preventDefault();
    setPwErrors({});
    setPwSaved("");

    // Check the two new passwords match in the browser first; no need to ask Django.
    if (pw.new_password !== pw.confirm) {
      setPwErrors({ confirm: ["The two new passwords do not match."] });
      return;   // stop here
    }

    setPwSaving(true);
    try {
      // Send only the two fields Django needs (the "confirm" box stays in the browser).
      await api.post("/auth/password/", {
        current_password: pw.current_password,
        new_password: pw.new_password,
      });
      setPwSaved("Password changed.");
      setPw({ current_password: "", new_password: "", confirm: "" });   // empty the boxes
    } catch (err) {
      if (err.response && err.response.status === 400) {
        setPwErrors(err.response.data);
      } else {
        setPwErrors({ general: ["Could not reach the server. Please try again."] });
      }
    } finally {
      setPwSaving(false);
    }
  }

  // Until the profile arrives, user and form are null. Without this line the code below
  // would read user.full_name of nothing and crash.
  if (!user || !form) return <p className="page">Loading...</p>;

  // The three props every Field needs, bundled once for each form.
  const shared = { form, errors, onChange: handleChange };
  const pwShared = { form: pw, errors: pwErrors, onChange: handlePwChange };

  return (
    <>
      <Navbar />

      <main className="page" style={{ maxWidth: 720 }}>
        <h1>Your profile</h1>
        <p className="sub">Manage your details and password.</p>

        {/* The two tabs. The open one gets the extra class "active" (see the CSS).
            condition ? A : B means "if true use A, otherwise B". */}
        <div className="tabs">
          <button className={tab === "details" ? "tab active" : "tab"} onClick={() => setTab("details")}>
            My details
          </button>
          <button className={tab === "password" ? "tab active" : "tab"} onClick={() => setTab("password")}>
            Password
          </button>
        </div>

        {/* "tab === 'details' && (...)" shows this block only while that tab is open */}
        {tab === "details" && (
          <div className="settings">
            {/* Facts the member can see but not change */}
            <div className="panel">
              <h2>Account</h2>
              <div className="kv"><span>Username</span><span>{user.username}</span></div>
              <div className="kv"><span>Account type</span><span>{labelFor(ROLES, user.role)}</span></div>
              <div className="kv"><span>National ID</span><span>{user.national_id_masked}</span></div>
              <div className="kv">
                <span>Identity</span>
                <span className={user.id_verified ? "badge badge-ok" : "badge badge-wait"}>
                  {user.id_verified ? "Verified" : "Pending verification"}
                </span>
              </div>
            </div>

            {/* The editable form */}
            <div className="panel">
              <h2>Contact details</h2>

              {saved && <div className="alert alert-success">{saved}</div>}
              {errors.general && <div className="alert alert-error">{errors.general[0]}</div>}

              <form onSubmit={saveDetails}>
                <Field label="Full name (as on your ID)" name="full_name" {...shared} />
                <Field label="Email" name="email" type="email" {...shared} />
                <Field label="Phone (M-Pesa number)" name="phone" {...shared} />
                <Field label="County" name="county" required={false} {...shared} />

                {/* Warn BEFORE the change, so the member isn't surprised afterwards */}
                {user.id_verified && (
                  <p className="note">Changing your name will require your ID to be verified again.</p>
                )}

                <button className="btn" type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save changes"}
                </button>
              </form>
            </div>
          </div>
        )}

        {tab === "password" && (
          <div className="settings">
            <div className="panel">
              <h2>Change password</h2>

              {pwSaved && <div className="alert alert-success">{pwSaved}</div>}
              {pwErrors.general && <div className="alert alert-error">{pwErrors.general[0]}</div>}

              <form onSubmit={savePassword}>
                <Field label="Current password" name="current_password" type="password" {...pwShared} />
                <Field label="New password" name="new_password" type="password" {...pwShared} />
                <Field label="Confirm new password" name="confirm" type="password" {...pwShared} />
                <button className="btn" type="submit" disabled={pwSaving}>
                  {pwSaving ? "Changing..." : "Change password"}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </>
  );
}