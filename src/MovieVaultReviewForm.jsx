import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient.js";
import { addMovieVaultReview } from "./reviewDatabase.js";

export default function MovieVaultReviewForm({
  movieId,
  movieTitle,
  onSaved,
  onRequestSignIn,
}) {
  const [user, setUser] = useState(null);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function submitReview(event) {
    event.preventDefault();

    if (busy || !text.trim() || !user?.user_metadata?.username) return;

    setBusy(true);
    setMessage("");

    try {
      await addMovieVaultReview({
        movieId,
        movieTitle,
        rating: Number(rating),
        text,
      });

      setText("");
      setMessage("Review posted.");
      onSaved();
    } catch (error) {
      setMessage(error.message || "Could not post review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mv-card mv-compose">
      <span className="mv-card-icon" aria-hidden="true">
        ★
      </span>

      <h3>Write a review</h3>

      {!user ? (
        <>
          <p className="mv-muted">
            Sign in to rate this movie and share your review.
          </p>
          <button
            className="mv-secondary"
            type="button"
            onClick={onRequestSignIn}
          >
            Sign in to write a review
          </button>
        </>
      ) : !user.user_metadata?.username ? (
        <>
          <p className="mv-muted">Choose a username before posting.</p>
          <button
            className="mv-secondary"
            type="button"
            onClick={onRequestSignIn}
          >
            Set your username
          </button>
        </>
      ) : (
        <form className="mv-form" onSubmit={submitReview}>
          <p className="mv-muted">
            Posting as <strong>{user.user_metadata.username}</strong>
          </p>

          <label htmlFor="mv-rating">Your rating</label>
          <select
            id="mv-rating"
            value={rating}
            onChange={(event) => setRating(event.target.value)}
          >
            {[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((value) => (
              <option key={value} value={value}>
                {value} / 5 stars
              </option>
            ))}
          </select>

          <label htmlFor="mv-review-text">Your review</label>
          <textarea
            id="mv-review-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            rows={4}
            placeholder="What stood out to you?"
            required
          />

          <div className="mv-form-footer">
            <span className="mv-muted">{text.length}/500</span>
            <button type="submit" disabled={busy || !text.trim()}>
              {busy ? "Posting…" : "Post review"}
            </button>
          </div>
        </form>
      )}

      {message && (
        <p className="mv-message" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
