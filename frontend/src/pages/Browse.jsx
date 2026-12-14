import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import ToolCard from "../components/ToolCard";
import { CATEGORIES, LISTING_TYPES } from "../constants";

export default function Browse() {
  const navigate = useNavigate();

  // ----- The page's memory -----
  const [tools, setTools] = useState([]);       // the tools Django returned
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [wished, setWished] = useState([]);     // ids of the tools this member has saved
  // Every filter in one object. "" means "no filter".
  const [filters, setFilters] = useState({
    q: "", category: "", listing_type: "", county: "",
    sort: "", min_price: "", max_price: "",
  });

  // Runs on every change in any filter. e.target.name says which one.
  function handleChange(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  }

  // Saves or un-saves a tool when its heart is clicked.
  function toggleWish(toolId) {
    api.post("/orders/wishlist/toggle/", { tool_id: toolId })
      .then((res) => {
        // res.data.wished is true if it was just saved, false if just removed.
        // We update our list of saved ids so the heart changes colour at once.
        setWished((prev) => (res.data.wished ? [...prev, toolId] : prev.filter((x) => x !== toolId)));
      })
      .catch(() => setError("Could not update your wishlist."));
  }

  // Runs once when the page opens: check login, then load the saved ids.
  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    api.get("/orders/wishlist/").then((res) => setWished(res.data.ids)).catch(() => {});
  }, []);

  // Runs when the page opens AND every time "filters" changes (the [filters] at the end).
  useEffect(() => {
    if (!localStorage.getItem("access")) return;
    setLoading(true);
    setError("");

    // Send only the filters that have a value, so we don't send ?county=&category=
    const params = {};
    Object.keys(filters).forEach((key) => {
      if (filters[key]) params[key] = filters[key];
    });

    // axios turns params into ?category=carpentry&sort=price_asc ... for us.
    api.get("/tools/", { params })
      .then((res) => setTools(res.data))
      .catch((err) => {
        if (err.response && err.response.status === 401) navigate("/login");
        else setError("Could not load tools. Please try again.");
      })
      .finally(() => setLoading(false));
  }, [filters]);

  return (
    <>
      <Navbar />

      <main className="page">
        <h1>Browse tools</h1>
        <p className="sub">Find a tool to rent or buy from owners near you.</p>

        {/* First row: search and the three dropdowns/boxes */}
        <div className="filters">
          <input name="q" value={filters.q} onChange={handleChange} placeholder="Search by name, e.g. drill" />
          <select name="category" value={filters.category} onChange={handleChange}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <select name="listing_type" value={filters.listing_type} onChange={handleChange}>
            <option value="">Rent or buy</option>
            {LISTING_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <input name="county" value={filters.county} onChange={handleChange} placeholder="County, e.g. Nakuru" />
        </div>

        {/* Second row: sorting and the price range */}
        <div className="filters-row">
          <select name="sort" value={filters.sort} onChange={handleChange}>
            <option value="">Newest first</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
          <input name="min_price" type="number" min="0" value={filters.min_price} onChange={handleChange} placeholder="Min price (KES)" />
          <input name="max_price" type="number" min="0" value={filters.max_price} onChange={handleChange} placeholder="Max price (KES)" />
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {loading && <p className="sub">Loading tools...</p>}

        {!loading && !error && tools.length === 0 && (
          <div className="action">
            <h3>No tools found</h3>
            <p>Try removing a filter, or check back soon.</p>
          </div>
        )}

        <div className="tools">
          {tools.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              wished={wished.includes(tool.id)}   // true if this tool's id is in the saved list
              onToggleWish={toggleWish}
            />
          ))}
        </div>
      </main>
    </>
  );
}