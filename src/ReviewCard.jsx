import { useState } from "react";
import { Link } from "react-router-dom";

export default function ReviewCard({ review }) {
  const [showReview, setShowReview] = useState(false);

    const cardStyle = review.posterPath
        ? {
            backgroundImage: `linear-gradient(to bottom, rgba(11, 17, 33, 0.72), rgba(11, 17, 33, 0.94)), url(https://image.tmdb.org/t/p/w500${review.posterPath})`,
        }
        : undefined;

  return (
      <article className="item-card review-card" style={cardStyle}>
          <h3>
              {review.tmdbId ? (
                  <Link className="review-movie-link" to={`/movies/${review.tmdbId}`}>
                      {review.movieTitle}
                  </Link>
              ) : (
                  review.movieTitle
              )}
          </h3>

          <p>{review.author}</p>
          <p>{review.rating == null ? "No rating" : `Rating: ${review.rating}/5`}</p>

          <button
              type="button"
              onClick={() => setShowReview((previous) => !previous)} // toggle
          >
              {showReview ? "Hide Review" : "Show Review"}
          </button>

          {showReview && <p className="review-text">{review.text}</p>}
      </article>
  );

}
