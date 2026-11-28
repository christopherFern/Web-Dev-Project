import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTmdb } from "./tmdb.js";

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

        const result = await fetchTmdb(
          `/movie/${movieId}`,
          controller.signal,
        );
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

    return (
    <>
        <Link className="back-link" to="/">
            &larr; Back to movies
        </Link>

        <article className="movie-detail">
        {movie.poster_path && (
            <img
            src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
            alt={`Poster for ${movie.title}`}
            />
        )}

        <div className="movie-detail-info">
            <h1>{movie.title}</h1>
            <p>{movie.release_date}</p>
            <p>TMDB rating: {movie.vote_average} / 10</p>
            <p>{movie.overview || "No overview is available."}</p>
        </div>
        </article>
    </>
    );
}