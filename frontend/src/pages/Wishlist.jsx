import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../api/client";
import Navbar from "../components/Navbar";
import ToolCard from "../components/ToolCard";

export default function Wishlist() {
  const navigate = useNavigate();
  const [tools, setTools] = useState(null);   // the saved tools; null until loaded

  useEffect(() => {
    if (!localStorage.getItem("access")) {
      navigate("/login");
      return;
    }
    api.get("/orders/wishlist/")
      .then((res) => setTools(res.data.tools))
      .catch(() => navigate("/login"));
  }, []);

  // Clicking a heart here removes the tool from the page straight away.
  function toggleWish(toolId) {
    api.post("/orders/wishlist/toggle/", { tool_id: toolId })
      .then(() => setTools(tools.filter((t) => t.id !== toolId)));   // filter() keeps everything EXCEPT that tool
  }

  if (tools === null) return <p className="page">Loading...</p>;

  return (
    <>
      <Navbar />
      <main className="page">
        <h1>Your wishlist</h1>
        <p className="sub">Tools you have saved for later.</p>

        {tools.length === 0 && (
          <div className="action">
            <h3>Nothing saved yet</h3>
            <p>Tap the heart on a tool to save it here. <Link to="/browse"><strong>Browse tools</strong></Link></p>
          </div>
        )}

        <div className="tools">
          {/* Every tool on this page is saved, so wished is always true */}
          {tools.map((t) => <ToolCard key={t.id} tool={t} wished={true} onToggleWish={toggleWish} />)}
        </div>
      </main>
    </>
  );
}