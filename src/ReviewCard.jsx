import { useState } from "react";
import { Link } from "react-router-dom";

export default function ReviewCard({ review, isExpanded, onToggle }) {
    const [localShowReview, setLocalShowReview] = useState(false);

    const isControlled = typeof onToggle === "function";
    const showReview = isControlled ? Boolean(isExpanded) : localShowReview;

    function handleToggle() {
        if (isControlled) {
            onToggle();
        } else {
            setLocalShowReview((previous) => !previous);
        }
    }

    const cardStyle = review.posterPath
        ? {
            backgroundImage: `linear-gradient(to bottom, rgba(11, 17, 33, 0.72), rgba(11, 17, 33, 0.94)), url(https://image.tmdb.org/t/p/w500${review.posterPath})`,
        }
        : undefined;

    return (
        <article
            className={`item-card review-card ${showReview ? "is-selected" : ""}`}
            style={cardStyle}
        >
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
                onClick={handleToggle}
                aria-expanded={showReview}
            >
                {showReview ? "Hide Review" : "Show Review"}
            </button>

            {!isControlled && showReview && (
                <p className="review-text">{review.text}</p>
            )}
        </article>
    );
}