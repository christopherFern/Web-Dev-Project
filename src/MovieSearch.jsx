import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchTmdb } from "./tmdb.js";

export default function MovieSearch() {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const trimmed = query.trim();

        if (!trimmed) {
            setResults([]);
            setError("");
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        setLoading(true);
        setError("");

        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({
                    query: trimmed,
                    include_adult: "false",
                    language: "en-US",
                    page: "1",
                });

                const data = await fetchTmdb(
                    `/search/movie?${params.toString()}`,
                    controller.signal,
                );

                if (!Array.isArray(data.results)) {
                    throw new Error("TMDB returned an unexpected response.");
                }

                setResults(data.results.slice(0, 6));
            } catch (requestError) {
                if (requestError.name !== "AbortError") {
                    setError(requestError.message);
                    setResults([]);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [query]);

    return (
        <section className="movie-section search-section" aria-labelledby="search-heading">
            <h2 id="search-heading">Search Movies</h2>

            <input
                className="search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a movie title..."
                aria-label="Search for a movie"
            />

            {loading && <p role="status">Searching…</p>}
            {error && <p role="alert">{error}</p>}

            {!loading && !error && query.trim() && results.length === 0 && (
                <p role="status">No movies found for "{query.trim()}".</p>
            )}

            {!loading && !error && results.length > 0 && (
                <ul className="search-results">
                    {results.map((movie) => {
                        const year = movie.release_date?.slice(0, 4) || "N/A";
                        return (
                            <li key={movie.id}>
                                <Link className="search-result-link" to={`/movies/${movie.id}`}>
                                    {movie.poster_path ? (
                                        <img
                                            className="search-result-poster"
                                            src={`https://image.tmdb.org/t/p/w92${movie.poster_path}`}
                                            alt={`Poster for ${movie.title}`}
                                        />
                                    ) : (
                                        <div className="search-result-poster poster-fallback">N/A</div>
                                    )}
                                    <div className="search-result-meta">
                                        <span className="search-result-title">{movie.title}</span>
                                        <span className="search-result-year">{year}</span>
                                    </div>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}