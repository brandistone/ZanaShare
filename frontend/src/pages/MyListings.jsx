import { useEffect, useState } from "react";
// Link = a clickable link. useNavigate = change page from code.
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";                                      // axios helper that adds the login token
import Navbar from "../components/Navbar";                            // the green top bar
import { CATEGORIES, LISTING_TYPES, labelFor } from "../constants";   // shared lists, and the helper that turns "carpentry" into "Carpentry"

export default function MyListings() {
  const navigate = useNavigate();

  // ----- The page's memory. Each line is [value, function to change it] = useState(startValue) -----
  const [tools, setTools] = useState(null);          // the owner's tools; null means "still loading"
  const [error, setError] = useState("");            // a red message to show ("" = none)
  const [busyId, setBusyId] = useState(null);        // id of the tool being changed right now, so only ITS buttons are disabled
  const [confirmId, setConfirmId] = useState(null);  // id of the tool whose "Delete?" question is open

  // Runs once when the page opens (the [] at the end means "only once").
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");        // no login token saved: go to login and stop
      return;
    }
    if (localStorage.getItem("role") !== "owner") {
      navigate("/dashboard");    // customers have no listings, so send them away
      return;
    }

    // "mine: true" becomes ?mine=true in the address. get_queryset in tools/views.py
    // turns that into "only MY tools", INCLUDING hidden ones (browse hides those).
    api
      .get("/tools/", { params: { mine: "true" } })
      .then((res) => setTools(res.data))
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");   // token expired
        else setError("Could not load your listings. Please try again.");
      });
  }, []);

  // Runs when "Hide" or "Show again" is clicked.
  async function toggleAvailable(tool) {
    setBusyId(tool.id);    // disable this tool's buttons while the request runs
    setError("");
    try {
      // PATCH means "change only these fields". We send the OPPOSITE of the current value.
      const res = await api.patch(`/tools/${tool.id}/`, { is_available: !tool.is_available });
      // Django replies with the updated tool. Replace the old copy in our list with it.
      // map() builds a new list: for each t, use the new tool if the ids match, else keep t.
      setTools(tools.map((t) => (t.id === tool.id ? res.data : t)));
    } catch {
      setError("Could not update that listing. Please try again.");
    } finally {
      setBusyId(null);     // runs whether it worked or failed: re-enable the buttons
    }
  }

  // Runs when "Yes, delete" is clicked (after the question).
  async function deleteTool(tool) {
    setBusyId(tool.id);
    setError("");
    try {
      await api.delete(`/tools/${tool.id}/`);                  // remove it from the database
      setTools(tools.filter((t) => t.id !== tool.id));         // filter() keeps every tool EXCEPT this one
      setConfirmId(null);                                      // close the question
    } catch {
      setError("Could not delete that listing. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  // Until the list arrives, tools is null. Without this line the code below would crash.
  if (tools === null && !error) return <p className="page">Loading...</p>;

  return (
    <>
      <Navbar />

      <main className="page">
        {/* Heading on the left, "List a new tool" button on the right (see .page-head in the CSS) */}
        <div className="page-head">
          <div>
            <h1>My listings</h1>
            <p className="sub" style={{ margin: "6px 0 0" }}>Edit, hide or remove the tools you have listed.</p>
          </div>
          <Link to="/tools/new" className="btn btn-auto">List a new tool</Link>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {/* Empty state: tell the owner what to do next instead of showing nothing.
            "tools &&" matters: if loading failed, tools is still null and we skip this. */}
        {tools && tools.length === 0 && (
          <div className="action">
            <h3>You have not listed anything yet</h3>
            <p>List your first tool to start getting enquiries.</p>
          </div>
        )}

        {/* One row per tool. "tools && tools.map" skips the list when tools is null. */}
        <div className="rows">
          {tools && tools.map((tool) => {
            const isRent = tool.listing_type === "rent";
            const busy = busyId === tool.id;                 // is THIS tool being changed?
            const confirming = confirmId === tool.id;        // is THIS tool's delete question open?

            return (
              // key helps React keep track of each row in the list
              <article className="listing" key={tool.id}>

                {/* Small photo, or a green block with the category's first letter */}
                {tool.photo ? (
                  <img className="thumb" src={tool.photo} alt={tool.name} />
                ) : (
                  <div className="thumb tool-photo-empty">{labelFor(CATEGORIES, tool.category)[0]}</div>
                )}

                {/* Name, details and badges. The name links to the public page for this tool. */}
                <div className="info">
                  <h3><Link to={`/tools/${tool.id}`}>{tool.name}</Link></h3>
                  <p className="tool-meta">
                    {labelFor(CATEGORIES, tool.category)} · {tool.county} ·{" "}
                    {/* toLocaleString() adds commas: 8500 becomes 8,500 */}
                    KES {Number(tool.price).toLocaleString()}{isRent && " / day"}
                  </p>
                  <div className="badges">
                    <span className={isRent ? "badge badge-ok" : "badge badge-sale"}>
                      {labelFor(LISTING_TYPES, tool.listing_type)}
                    </span>
                    {/* A second badge says whether buyers can currently see it in Browse */}
                    <span className={tool.is_available ? "badge badge-ok" : "badge badge-off"}>
                      {tool.is_available ? "Visible" : "Hidden"}
                    </span>
                  </div>
                </div>

                {/* The buttons. The last two change depending on whether delete is being confirmed. */}
                <div className="actions-col">
                  <Link to={`/tools/${tool.id}/edit`} className="btn btn-sm btn-ghost">Edit</Link>

                  {confirming ? (
                    // The "are you sure?" question, shown in place of the normal buttons
                    <>
                      <button className="btn btn-sm btn-danger" onClick={() => deleteTool(tool)} disabled={busy}>
                        {busy ? "Deleting..." : "Yes, delete"}
                      </button>
                      <button className="btn btn-sm btn-ghost" onClick={() => setConfirmId(null)} disabled={busy}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button className="btn btn-sm btn-ghost" onClick={() => toggleAvailable(tool)} disabled={busy}>
                        {tool.is_available ? "Hide" : "Show again"}
                      </button>
                      {/* Clicking only opens the question; nothing is deleted yet */}
                      <button className="btn btn-sm btn-ghost btn-danger-text" onClick={() => setConfirmId(tool.id)} disabled={busy}>
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </>
  );
}