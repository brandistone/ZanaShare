import { useEffect, useState } from "react";
// useParams reads values out of the address: /tools/5/edit gives { id: "5" }
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import Field from "../components/Field";                           // label + input + error message
import { CATEGORIES, LISTING_TYPES } from "../constants";          // the same lists Django's choices match

const MAX_PHOTO_MB = 5;

export default function EditTool() {
  const { id } = useParams();         // the tool's id from the address
  const navigate = useNavigate();

  // ----- The page's memory -----
  const [form, setForm] = useState(null);        // the text fields; null until the tool loads
  const [currentPhoto, setCurrentPhoto] = useState(null);   // the photo already saved on the server (a web address, or null)
  const [photo, setPhoto] = useState(null);      // a NEW photo the owner picked (a file), or null
  const [errors, setErrors] = useState({});      // Django's messages, e.g. {price: ["..."]}
  const [loading, setLoading] = useState(false); // true while saving

  // Runs when the page opens (and again if the id in the address changes).
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }

    // Two requests at the same time: the tool, and who is asking.
    Promise.all([api.get(`/tools/${id}/`), api.get("/auth/me/")])
      .then(([t, m]) => {
        // Only the owner may edit. (The server refuses anyone else too; this
        // just saves a stranger from seeing a form that can't work.)
        if (t.data.owner !== m.data.id) {
          navigate(`/tools/${id}`);
          return;
        }
        // Copy the saved values into the form so it opens pre-filled.
        setForm({
          name: t.data.name,
          category: t.data.category,
          listing_type: t.data.listing_type,
          description: t.data.description || "",   // "||" = "or": never let an input receive null
          price: String(Number(t.data.price)),     // "300.00" from Django becomes "300"
          county: t.data.county,
        });
        setCurrentPhoto(t.data.photo);
      })
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");
        else navigate("/my-listings");              // tool missing or something broke
      });
  }, [id]);

  // Runs on every keystroke or dropdown change. e.target.name says which field changed.
  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  // Runs when the owner picks a replacement photo.
  function handlePhoto(e) {
    const file = e.target.files[0];   // files is a list; we only allow one
    if (!file) return;
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      setErrors({ photo: [`Photo must be smaller than ${MAX_PHOTO_MB} MB.`] });
      e.target.value = "";            // clear the file picker
      return;
    }
    setErrors({});
    setPhoto(file);
  }

  // Runs when "Save changes" is clicked.
  async function handleSubmit(e) {
    e.preventDefault();   // stop the browser reloading the page
    setLoading(true);
    setErrors({});

    // FormData is how a browser sends text fields and a file together.
    const data = new FormData();
    data.append("name", form.name);
    data.append("category", form.category);
    data.append("listing_type", form.listing_type);
    data.append("description", form.description);
    data.append("price", form.price);
    data.append("county", form.county);
    // Only send a photo if a NEW one was chosen. Leaving it out keeps the old photo.
    if (photo) data.append("photo", photo);

    try {
      await api.patch(`/tools/${id}/`, data);   // PATCH = change only what we send
      navigate("/my-listings");                  // done: back to the list
    } catch (err) {
      if (err.response && err.response.status === 400) {
        setErrors(err.response.data);            // Django's field messages
      } else if (err.response && err.response.status === 401) {
        navigate("/login");
      } else if (err.response && err.response.status === 403) {
        setErrors({ general: ["You can only edit your own listings."] });
      } else {
        setErrors({ general: ["Could not reach the server. Please try again."] });
      }
    } finally {
      setLoading(false);
    }
  }

  // Until the tool loads, form is null; this stops the code below from crashing.
  if (!form) return <p className="page">Loading...</p>;

  const isRent = form.listing_type === "rent";          // decides the price label
  const shared = { form, errors, onChange: handleChange };   // the three props every Field needs

  return (
    <>
      <Navbar />

      <main className="page" style={{ maxWidth: 680 }}>
        <p className="switch" style={{ textAlign: "left", marginTop: 0 }}>
          <Link to="/my-listings">← Back to my listings</Link>
        </p>

        <h1>Edit listing</h1>
        <p className="sub">Changes show on the tool's page straight away.</p>

        {errors.general && <div className="alert alert-error">{errors.general[0]}</div>}

        <form onSubmit={handleSubmit}>
          <Field label="Tool name" name="name" {...shared} />

          <div className="row">
            <div className="field">
              <label>Category</label>
              <select name="category" value={form.category} onChange={handleChange}>
                {/* map() builds one <option> per item in our shared list */}
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
              {errors.category && <p className="error">{errors.category[0]}</p>}
            </div>

            <div className="field">
              <label>Listed for</label>
              <select name="listing_type" value={form.listing_type} onChange={handleChange}>
                {LISTING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
              {errors.listing_type && <p className="error">{errors.listing_type[0]}</p>}
            </div>
          </div>

          {/* The label changes with the choice: per day for rent, total for sale */}
          <Field label={isRent ? "Price per day (KES)" : "Price (KES)"} name="price" type="number" {...shared} />

          <Field label="County" name="county" {...shared} />

          <div className="field">
            <label>Description (optional)</label>
            <textarea name="description" rows={4} value={form.description} onChange={handleChange} />
            {errors.description && <p className="error">{errors.description[0]}</p>}
          </div>

          <div className="field">
            <label>Photo</label>

            {/* Show the new photo if one was chosen, otherwise the saved one.
                URL.createObjectURL makes a temporary address for a file picked in the browser. */}
            {(photo || currentPhoto) && (
              <img
                className="preview" style={{ marginTop: 0, marginBottom: 10 }}
                src={photo ? URL.createObjectURL(photo) : currentPhoto}
                alt="Tool"
              />
            )}

            {/* accept limits the file picker to images */}
            <input type="file" accept="image/*" onChange={handlePhoto} />
            <p className="note" style={{ marginBottom: 0 }}>Leave this empty to keep the current photo.</p>
            {errors.photo && <p className="error">{errors.photo[0]}</p>}
          </div>

          <button className="btn" type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save changes"}
          </button>
        </form>
      </main>
    </>
  );
}