import { useEffect, useState } from "react";
import TMDBReviewCard from "./TMDBReviewCard.jsx";
import { fetchTmdb } from "./tmdb.js";

export default function MovieReviews({ movieId, movieTitle }) {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");

    fetchTmdb(`/movie/${movieId}/reviews`, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;

        const movieReviews = data.results.map((review) => {
          const rating = review.author_details?.rating;

          return {
            id: review.id,
            author: review.author,
            rating: Number.isFinite(rating) ? rating / 2 : null,
            text: review.content,
          };
        });

        setReviews(movieReviews);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });

    return () => controller.abort();
  }, [movieId]);

  return (
    <section className="mv-community" aria-labelledby="tmdb-reviews-title">
      <header className="mv-community-header">
        <div>
          <p className="mv-eyebrow">AROUND THE WORLD</p>
          <h2 id="tmdb-reviews-title">TMDB user reviews</h2>
          <p className="mv-muted">More opinions about {movieTitle}.</p>
        </div>

        {status === "ready" && (
          <span className="mv-count">
            {reviews.length} {reviews.length === 1 ? "review" : "reviews"}
          </span>
        )}
      </header>

      {status === "loading" && <p role="status">Loading TMDB reviews…</p>}

      {status === "error" && <p role="alert">Could not load TMDB reviews.</p>}

      {status === "ready" && reviews.length === 0 && (
        <p className="mv-empty">No TMDB reviews for this movie yet.</p>
      )}

      {status === "ready" && reviews.length > 0 && (
        <div className="mv-review-grid mv-external-grid">
          {reviews.map((review) => (
            <TMDBReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}
    </section>
  );
}
