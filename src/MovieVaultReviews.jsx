import MovieVaultReviewCard from "./MovieVaultReviewCard.jsx";
import MovieVaultReviewForm from "./MovieVaultReviewForm.jsx";
import { useEffect, useState } from "react";
import { deleteMovieVaultReview } from "./reviewDatabase.js";
import { supabase } from "./supabaseClient.js";

export default function MovieVaultReviews({
  movieId,
  movieTitle,
  onRequestSignIn,
  reviews,
  status,
  onSaved,
  onRetry,
}) {
  const [currentUserId, setCurrentUserId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setCurrentUserId(data.session?.user?.id ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setCurrentUserId(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleDelete(reviewId) {
    if (deletingId || !window.confirm("Delete your review?")) return;

    setDeletingId(reviewId);
    setDeleteError("");

    try {
      await deleteMovieVaultReview(reviewId);
      onSaved();
    } catch (error) {
      setDeleteError(error.message || "Could not delete review.");
    } finally {
      setDeletingId(null);
    }
  }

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
          onSaved={onSaved}
          onRequestSignIn={onRequestSignIn}
        />
      </div>

      <div className="mv-community-list">
        <h3>From our members</h3>
        {deleteError && <p role="alert">{deleteError}</p>}

        {status === "loading" && (
          <p role="status">Loading MovieVault reviews…</p>
        )}

        {status === "error" && (
          <div role="alert">
            <p>Could not load MovieVault reviews.</p>
            <button className="mv-secondary" type="button" onClick={onRetry}>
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
              <MovieVaultReviewCard
                key={review.id}
                review={review}
                onDelete={
                  currentUserId === review.userId
                    ? () => handleDelete(review.id)
                    : undefined
                }
                deleting={deletingId === review.id}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
