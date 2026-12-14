import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTmdb } from "./tmdb.js";
import MovieReviews from "./movieReviews.jsx";
import MovieVaultReviews from "./MovieVaultReviews.jsx";
import CriticReviews from "./criticReviews.jsx";
import { criticReviews } from "./reviews.js";

const REGION = "CA";

export default function MovieDetailPage({
                                            lists = [],
                                            createList,
                                            toggleMovieInList,
                                        }) {
    const { movieId } = useParams();
    const [movie, setMovie] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [newListName, setNewListName] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadMovie() {
            try {
                setLoading(true);
                setError("");
                setMovie(null);

                const result = await fetchTmdb(
                    `/movie/${movieId}?append_to_response=watch/providers,release_dates`,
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

    // Streaming / Rent / Buy providers
    const providerResults = movie["watch/providers"]?.results || {};
    const watchData = providerResults[REGION] || providerResults.US || null;

    const freeProviders = [
        ...(watchData?.free || []),
        ...(watchData?.ads || []),
    ].filter(
        (provider, index, arr) =>
            arr.findIndex((p) => p.provider_id === provider.provider_id) === index,
    );

    const providerGroups = watchData
        ? [
            { label: "Stream", items: watchData.flatrate || [] },
            { label: "Free", items: freeProviders },
            { label: "Rent", items: watchData.rent || [] },
            { label: "Buy", items: watchData.buy || [] },
        ].filter((group) => group.items.length > 0)
        : [];

    // Release formats (Theatrical, Digital, Physical / Blu-ray)
    const releaseResults = movie.release_dates?.results || [];
    const regionalReleases =
        releaseResults.find((r) => r.iso_3166_1 === REGION)?.release_dates ||
        releaseResults.find((r) => r.iso_3166_1 === "US")?.release_dates ||
        [];

    const now = Date.now();
    const hasRelease = (types) =>
        regionalReleases.some(
            (r) => types.includes(r.type) && new Date(r.release_date).getTime() <= now,
        );

    const theatricalRelease = regionalReleases.find(
        (r) => r.type === 3 || r.type === 2,
    );
    const daysSinceTheatrical = theatricalRelease
        ? (now - new Date(theatricalRelease.release_date).getTime()) /
        (1000 * 60 * 60 * 24)
        : null;

    const inTheatres =
        daysSinceTheatrical !== null &&
        daysSinceTheatrical >= 0 &&
        daysSinceTheatrical <= 90;
    const onDigital = hasRelease([4]);
    const onPhysical = hasRelease([5]);

    function handleCreateAndAdd(e) {
        e.preventDefault();
        if (!newListName.trim() || !createList) return;
        createList(newListName, movie);
        setNewListName("");
    }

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

                    <div className="watch-section">
                        <h2>Availability &amp; Where to Watch</h2>

                        <div className="availability-badges">
                            {inTheatres && (
                                <span className="badge badge-theatre">In Theatres</span>
                            )}
                            {onDigital && <span className="badge">Digital</span>}
                            {onPhysical && <span className="badge">Blu-ray / DVD</span>}
                            {!inTheatres && !onDigital && !onPhysical && movie.status && (
                                <span className="badge">{movie.status}</span>
                            )}
                        </div>

                        {providerGroups.length > 0 || watchData?.link ? (
                            <div className="provider-groups">
                                {providerGroups.map((group) => (
                                    <div key={group.label} className="provider-group">
                                        <h3>{group.label}</h3>
                                        <ul className="provider-list">
                                            {group.items.map((provider) => (
                                                <li
                                                    key={provider.provider_id}
                                                    className="provider-chip"
                                                >
                                                    {provider.logo_path && (
                                                        <img
                                                            src={`https://image.tmdb.org/t/p/w45${provider.logo_path}`}
                                                            alt=""
                                                        />
                                                    )}
                                                    <span>{provider.provider_name}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}

                                {watchData?.link && (
                                    <a
                                        className="justwatch-link"
                                        href={watchData.link}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View all options on TMDB (via JustWatch) &rarr;
                                    </a>
                                )}
                            </div>
                        ) : (
                            <p className="muted-text">
                                No streaming or rental providers listed right now.
                            </p>
                        )}
                    </div>

                    <div className="add-to-list-box">
                        <h2>Save to a List</h2>

                        {lists.length > 0 && (
                            <div className="list-checkboxes">
                                {lists.map((list) => {
                                    const isSaved = list.movies.some((m) => m.id === movie.id);
                                    return (
                                        <label key={list.id} className="list-toggle">
                                            <input
                                                type="checkbox"
                                                checked={isSaved}
                                                onChange={() => toggleMovieInList(list.id, movie)}
                                            />
                                            <span>{list.name}</span>
                                        </label>
                                    );
                                })}
                            </div>
                        )}

                        <form className="quick-create-list" onSubmit={handleCreateAndAdd}>
                            <input
                                type="text"
                                className="search-input"
                                value={newListName}
                                onChange={(e) => setNewListName(e.target.value)}
                                placeholder="Or create a new list..."
                                aria-label="Create a new list and add this movie"
                            />
                            <button type="submit" className="btn-primary">
                                Create &amp; Add
                            </button>
                        </form>
                    </div>
                </div>
            </article>

            <MovieReviews key={movieId} movieId={movie.id} movieTitle={movie.title} />
            <MovieVaultReviews key={movieId} movieId={movie.id} movieTitle={movie.title} />
            <CriticReviews
                reviews={criticReviews.filter((review) => review.movieId === movie.id)}
            />
        </>
    );
}