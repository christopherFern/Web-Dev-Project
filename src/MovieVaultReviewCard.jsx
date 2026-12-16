import { Link } from "react-router-dom";

export default function MovieVaultReviewCard({
  review,
  showMovieLink = false,
  onDelete,
  deleting = false,
}) {
  const rating = Number(review.rating);
  return (
    <article className="mv-member-review">
      {showMovieLink && (
        <h3>
          <Link to={`/movies/${review.movieId}`}>{review.movieTitle}</Link>
        </h3>
      )}

      <div className="mv-member-review-meta">
        <strong>@{review.author}</strong>
        <span
          className="mv-rating-stars"
          role="img"
          aria-label={`${rating} out of 5 stars`}
        >
          {[1, 2, 3, 4, 5].map((star) => (
            <span
              key={star}
              aria-hidden="true"
              className={
                rating >= star
                  ? "mv-star-full"
                  : rating >= star - 0.5
                    ? "mv-star-half"
                    : "mv-star-empty"
              }
            >
              ★
            </span>
          ))}
        </span>
      </div>

      <p className="mv-member-review-text">{review.text}</p>

      {review.createdAt && (
        <time dateTime={review.createdAt} className="mv-muted">
          {new Intl.DateTimeFormat("en-US", {
            dateStyle: "medium",
          }).format(new Date(review.createdAt))}
        </time>
      )}

      {onDelete && (
        <button
          className="mv-link-button"
          type="button"
          disabled={deleting}
          onClick={onDelete}
        >
          {deleting ? "Deleting…" : "Delete review"}
        </button>
      )}
    </article>
  );
}
