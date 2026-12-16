import { useCallback, useEffect, useState } from "react";
import MovieVaultReviewCard from "./MovieVaultReviewCard.jsx";
import MovieVaultReviewForm from "./MovieVaultReviewForm.jsx";
import { loadMovieVaultReviews } from "./reviewDatabase.js";

export default function MovieVaultReviews({
  movieId,
  movieTitle,
  onRequestSignIn,
}) {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("loading");
  const [refresh, setRefresh] = useState(0);

  const reload = useCallback(() => {
    setRefresh((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setStatus("loading");

    loadMovieVaultReviews(movieId)
      .then((results) => {
        if (!active) return;
        setReviews(results);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [movieId, refresh]);

  return (
    <section className="mv-community" aria-labelledby="mv-community-title">
      <header className="mv-community-header">
        <div>
          <p className="mv-eyebrow">THE COMMUNITY VAULT</p>
          <h2 id="mv-community-title">MovieVault reviews</h2>
          <p className="mv-muted">Share your take on {movieTitle}.</p>
        </div>

        {status === "ready" && (
          <span className="mv-count">
            {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
          </span>
        )}
      </header>

      <div className="mv-community-actions">
        <MovieVaultReviewForm
          movieId={movieId}
          movieTitle={movieTitle}
          onSaved={reload}
          onRequestSignIn={onRequestSignIn}
        />
      </div>

      <div className="mv-community-list">
        <h3>From our members</h3>

        {status === "loading" && (
          <p role="status">Loading MovieVault reviews…</p>
        )}

        {status === "error" && (
          <div role="alert">
            <p>Could not load MovieVault reviews.</p>
            <button className="mv-secondary" type="button" onClick={reload}>
              Try again
            </button>
          </div>
        )}

        {status === "ready" && reviews.length === 0 && (
          <p className="mv-empty">
            No member reviews yet. Be the first to leave one.
          </p>
        )}

        {status === "ready" && reviews.length > 0 && (
          <div className="mv-review-grid">
            {reviews.map((review) => (
              <MovieVaultReviewCard key={review.id} review={review} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
