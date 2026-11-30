import { useEffect, useState } from "react";
import ReviewSection from "./ReviewSection.jsx";
import { fetchTmdb } from "./tmdb.js";

export default function MovieReviews({ movieId, movieTitle }) {
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const controller = new AbortController(); // used in case the component does not need data
    setStatus("loading");

    fetchTmdb(`/movie/${movieId}/reviews`, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;

        // match the fields our review cards use
        const movieReviews = data.results.map((review) => {
          const rating = review.author_details?.rating;

          return {
            id: review.id,
            movieId,
            movieTitle,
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
  }, [movieId, movieTitle]);

  if (status === "loading") return <p role="status">Loading reviews…</p>;
  if (status === "error")
    return <p role="alert">Could not load TMDB reviews.</p>;
  if (reviews.length === 0) return <p>No TMDB reviews for {movieTitle} yet.</p>;

  return <ReviewSection title="TMDB user reviews" reviews={reviews} />;
}
