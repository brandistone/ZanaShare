import { Link } from "react-router-dom";
import { CATEGORIES, LISTING_TYPES, labelFor, money } from "../constants";

// Draws ONE tool. The whole card is a Link to its page.
// "wished" says whether it is saved; "onToggleWish" is the function that saves or
// un-saves it. If the page doesn't pass onToggleWish, no heart is drawn.
export default function ToolCard({ tool, wished = false, onToggleWish }) {
  const isRent = tool.listing_type === "rent";

  return (
    <Link to={`/tools/${tool.id}`} className="tool-link">
      <article className="tool">
        {/* tool-media is a positioned box, so the heart can sit on top of the photo's corner */}
        <div className="tool-media">
          {tool.photo ? (
            <img className="tool-photo" src={tool.photo} alt={tool.name} />
          ) : (
            <div className="tool-photo tool-photo-empty">{labelFor(CATEGORIES, tool.category)[0]}</div>
          )}

          {onToggleWish && (
            <button
              type="button"   // stops it acting as a form-submit button
              className={wished ? "heart on" : "heart"}
              aria-label={wished ? "Remove from wishlist" : "Save to wishlist"}
              onClick={(e) => {
                e.preventDefault();    // the heart is INSIDE a link; this stops the link opening the tool page
                e.stopPropagation();   // and stops the click bubbling up to the card
                onToggleWish(tool.id);
              }}
            >
              {wished ? "♥" : "♡"}
            </button>
          )}
        </div>

        <div className="tool-body">
          <span className={isRent ? "badge badge-ok" : "badge badge-sale"}>
            {labelFor(LISTING_TYPES, tool.listing_type)}
          </span>
          <h3>{tool.name}</h3>
          <p className="tool-meta">{labelFor(CATEGORIES, tool.category)} · {tool.county}</p>
          <p className="tool-price">
            {money(tool.price)}
            {isRent && <span> / day</span>}
          </p>
          <p className="tool-owner">
            Owner: {tool.owner_name}
            {tool.owner_verified && <span className="verified"> ✓ Verified</span>}
          </p>
        </div>
      </article>
    </Link>
  );
}