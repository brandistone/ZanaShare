// One import line per package: useEffect and useState together, Link and useNavigate together.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import Field from "../components/Field";
// The same lists the Browse filters use, so the values always match Django's choices.
import { CATEGORIES, LISTING_TYPES } from "../constants";

// The empty form, defined once outside the component.
// Starting values are rent and the first category, so the dropdowns are never blank.
const emptyForm = {
  name: "", category: CATEGORIES[0].value, listing_type: "rent",
  description: "", price: "", county: "",
};

const MAX_PHOTO_MB = 5;

export default function ListTool() {
  const navigate = useNavigate();

  // The page's memory
  const [form, setForm] = useState(emptyForm);   // the text fields
  const [photo, setPhoto] = useState(null);      // the chosen image file (or null)
  const [errors, setErrors] = useState({});      // Django's messages, e.g. {price: ["..."]}
  const [loading, setLoading] = useState(false);
  // This owner's subscription standing. null until Django answers.
  const [sub, setSub] = useState(null);

  // Runs once when the page opens.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    // Only owners list tools. A customer who typed this address is sent away.
    // (The server refuses them too; this just saves them a dead-end page.)
    if (localStorage.getItem("role") !== "owner") {
      navigate("/dashboard");
      return;
    }
    api.get("/subscriptions/me/").then((res) => setSub(res.data));
  }, []);

  // Blocked if there is no running subscription, or the plan's tool limit is reached.
  // The server enforces this too; this just saves the person filling in a form
  // that would be refused. max_tools of null means unlimited.
  const blocked =
    sub && (!sub.active || (sub.max_tools !== null && sub.tools_used >= sub.max_tools));

  // Is this a rental? It decides which label the price field shows.
  const isRent = form.listing_type === "rent";

  // Runs on every keystroke or dropdown change. e.target.name says which field changed.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Runs when the user picks a photo.
  function handlePhoto(e) {
    const file = e.target.files[0];   // files is a list; we only allow one
    if (!file) return;

    // Check the size in the browser first, so we don't upload something huge
    // just to be told no. (Django should still check too; never trust the browser alone.)
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setErrors({ photo: [`Photo must be smaller than ${MAX_PHOTO_MB} MB.`] });
      e.target.value = "";   // clear the file picker
      return;
    }
    setErrors({});
    setPhoto(file);
  }

  async function handleSubmit(e) {
    e.preventDefault();    // don't reload the page
    setLoading(true);
    setErrors({});

    // A photo is a file, and files can't be sent as JSON.
    // FormData is the browser's built-in way to send text fields and files together.
    const data = new FormData();
    data.append("name", form.name);
    data.append("category", form.category);
    data.append("listing_type", form.listing_type);
    data.append("description", form.description);
    data.append("price", form.price);
    data.append("county", form.county);

    // Only attach the photo if one was chosen.
    if (photo) data.append("photo", photo);

    try {
      // axios sees FormData and sets the correct content type by itself.
      // Our interceptor in client.js still adds the login token.
      await api.post("/tools/", data);
      navigate("/browse");   // done: show the browse page, where the tool now appears
    } catch (err) {
      if (err.response && err.response.status === 400) {
        setErrors(err.response.data);   // Django's field messages
      } else if (err.response && err.response.status === 403) {
        // The server refused: not an owner, no subscription, or plan limit reached.
        // detail holds the exact reason, written in tools/views.py.
        setErrors({ general: [err.response.data.detail || "You are not allowed to do that."] });
      } else if (err.response && err.response.status === 401) {
        navigate("/login");             // token expired
      } else {
        setErrors({ general: ["Could not reach the server. Please try again."] });
      }
    } finally {
      setLoading(false);
    }
  }

  // The same three props every Field needs, bundled once.
  const shared = { form, errors, onChange: handleChange };

  // Until the subscription check arrives, show nothing, so the form doesn't flash
  // for a moment and then get replaced by the notice.
  if (!sub) return <p className="page">Loading...</p>;

  // Show a notice instead of the form when listing isn't allowed.
  // This sits AFTER all the hooks above, which React requires.
  if (blocked) {
    return (
      <>
        <Navbar />
        <main className="page" style={{ maxWidth: 680 }}>
          <h1>List a tool</h1>
          <div className="action" style={{ marginTop: 20 }}>
            <h3>{sub.active ? "You have reached your plan's limit" : "Subscribe to start listing"}</h3>
            <p>
              {sub.active
                ? `Your ${sub.plan} plan allows ${sub.max_tools} tools. Upgrade to list more.`
                : "Owners pay a small platform fee to list tools."}
            </p>
            <p style={{ marginTop: 12 }}>
              <Link to="/subscription"><strong>View plans</strong></Link>
            </p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="page" style={{ maxWidth: 680 }}>
        <h1>List a tool</h1>
        <p className="sub">Add a tool for others to rent or buy.</p>

        {errors.general && <div className="alert alert-error">{errors.general[0]}</div>}

        <form onSubmit={handleSubmit}>
          <Field label="Tool name" name="name" placeholder="e.g. Cordless drill" {...shared} />

          <div className="row">
            {/* Selects aren't handled by Field, so they're written out here.
                map() builds one <option> per item in our shared lists. */}
            <div className="field">
              <label>Category</label>
              <select name="category" value={form.category} onChange={handleChange}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              {errors.category && <p className="error">{errors.category[0]}</p>}
            </div>

            <div className="field">
              <label>I want to</label>
              <select name="listing_type" value={form.listing_type} onChange={handleChange}>
                {LISTING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              {errors.listing_type && <p className="error">{errors.listing_type[0]}</p>}
            </div>
          </div>

          {/* The label changes with the choice: per day for rent, total for sale */}
          <Field
            label={isRent ? "Price per day (KES)" : "Price (KES)"}
            name="price" type="number" placeholder="e.g. 300" {...shared}
          />

          <Field label="County" name="county" placeholder="e.g. Nakuru" {...shared} />

          <div className="field">
            <label>Description (optional)</label>
            <textarea
              name="description" rows={4} value={form.description} onChange={handleChange}
              placeholder="Condition, age, what's included..."
            />
            {errors.description && <p className="error">{errors.description[0]}</p>}
          </div>

          <div className="field">
            <label>Photo (optional)</label>
            {/* accept limits the file picker to images */}
            <input type="file" accept="image/*" onChange={handlePhoto} />
            {errors.photo && <p className="error">{errors.photo[0]}</p>}

            {/* Preview: URL.createObjectURL makes a temporary address for the chosen
                file, so we can show it before it's uploaded. */}
            {photo && (
              <img className="preview" src={URL.createObjectURL(photo)} alt="Preview of your tool" />
            )}
          </div>

          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Saving..." : "List this tool"}
          </button>
        </form>
      </main>
    </>
  );
}