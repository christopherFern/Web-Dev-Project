import { Link } from "react-router-dom";

export default function MovieVaultReviewCard({
  review,
  showMovieLink = false,
}) {
  return (
    <article className="mv-member-review">
      {showMovieLink && (
        <h3>
          <Link to={`/movies/${review.movieId}`}>{review.movieTitle}</Link>
        </h3>
      )}

      <div className="mv-member-review-meta">
        <strong>@{review.author}</strong>
        <span role="img" aria-label={`${review.rating} out of 5 stars`}>
          {"★".repeat(review.rating)}
          {"☆".repeat(5 - review.rating)}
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
    </article>
  );
}
