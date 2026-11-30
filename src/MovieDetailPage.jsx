import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTmdb } from "./tmdb.js";
import MovieReviews from "./movieReviews.jsx";
import CriticReviews from "./criticReviews.jsx";
import { criticReviews } from "./reviews.js";

export default function MovieDetailPage() {
  const { movieId } = useParams();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function loadMovie() {
      try {
        setLoading(true);
        setError("");
        setMovie(null);

        const result = await fetchTmdb(`/movie/${movieId}`, controller.signal);
        setMovie(result);
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadMovie();
    return () => controller.abort();
  }, [movieId]);

  if (loading) return <p role="status">Loading movie details…</p>;
  if (error) return <p role="alert">{error}</p>;
  if (!movie) return null;
  const releaseDate = movie.release_date
    ? new Intl.DateTimeFormat("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      }).format(new Date(`${movie.release_date}T00:00:00`))
    : "Release date unavailable";

  const runtime = movie.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : null;

  return (
    <>
      <Link className="back-link" to="/">
        &larr; Back to movies
      </Link>
      <div
        className="movie-backdrop"
        aria-hidden="true"
        style={
          movie.backdrop_path
            ? {
                backgroundImage: `linear-gradient(to bottom, transparent, var(--bg-main)), url(https://image.tmdb.org/t/p/w1280${movie.backdrop_path})`,
              }
            : undefined
        }
      />
      <article className="movie-detail">
        {movie.poster_path && (
          <img
            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
            alt={`Poster for ${movie.title}`}
          />
        )}

        <div className="movie-detail-info">
          <h1>{movie.title}</h1>
          <p>{releaseDate}</p>

          {movie.genres?.length > 0 && (
            <p>{movie.genres.map((genre) => genre.name).join(" · ")}</p>
          )}
          {runtime && <p>{runtime}</p>}
          {movie.tagline && <p>{movie.tagline}</p>}

          <p>
            TMDB rating: {movie.vote_average} / 10 ({movie.vote_count} votes)
          </p>
          <p>{movie.overview || "No overview is available."}</p>
        </div>
      </article>
      <MovieReviews key={movieId} movieId={movie.id} movieTitle={movie.title} />
      <CriticReviews
        reviews={criticReviews.filter((review) => review.movieId === movie.id)}
      />
    </>
  );
}
