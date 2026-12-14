import { useEffect, useState } from "react";
import ReviewSection from "./ReviewSection.jsx";
import { loadMovieVaultReviews } from "./reviewDatabase.js";

export default function MovieVaultReviews({ movieId, movieTitle }) {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    let active = true;
    setStatus("loading");
    setReviews([]);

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
  }, [movieId]);

  if (status === "loading") {
    return <p role="status">Loading MovieVault reviews…</p>;
  }

  if (status === "error") {
    return <p role="alert">Could not load MovieVault reviews.</p>;
  }

  if (reviews.length === 0) {
    return <p>No MovieVault reviews for {movieTitle} yet.</p>;
  }

  return <ReviewSection title="MovieVault user reviews" reviews={reviews} />;
}