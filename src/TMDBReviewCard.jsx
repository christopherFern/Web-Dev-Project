import { useState } from "react";

const PREVIEW_LENGTH = 420;

export default function TMDBReviewCard({ review }) {
  const [expanded, setExpanded] = useState(false);
  const text = review.text || "";
  const hasMore = text.length > PREVIEW_LENGTH;

  const preview = hasMore
    ? `${text.slice(0, PREVIEW_LENGTH).replace(/\s+\S*$/, "")}…`
    : text;

  return (
    <article className="mv-member-review mv-external-review">
      <div className="mv-member-review-meta">
        <strong>{review.author}</strong>
        <span>
          {review.rating == null ? "Not rated" : `${review.rating}/5`}
        </span>
      </div>

      <p className="mv-member-review-text">{expanded ? text : preview}</p>

      {hasMore && (
        <button
          type="button"
          className="mv-link-button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "Show less" : "Read full review"}
        </button>
      )}
    </article>
  );
}
