import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchTmdb, getGoldGlowStyle } from "./tmdb.js";
import MovieReviews from "./movieReviews.jsx";
import MovieVaultReviews from "./MovieVaultReviews.jsx";
import CriticReviews from "./criticReviews.jsx";
import { criticReviews } from "./reviews.js";

const REGION = "CA";
function getProviderUrl(providerName, movieTitle, fallbackUrl) {
    const name = (providerName || "").toLowerCase();
    const q = encodeURIComponent(movieTitle);

    if (name.includes("netflix")) return `https://www.netflix.com/search?q=${q}`;
    if (name.includes("amazon") || name.includes("prime video"))
        return `https://www.primevideo.com/search?phrase=${q}`;
    if (name.includes("apple tv") || name.includes("itunes"))
        return `https://tv.apple.com/ca/search?term=${q}`;
    if (name.includes("disney")) return "https://www.disneyplus.com/search";
    if (name.includes("crave")) return `https://www.crave.ca/en/search?q=${q}`;
    if (name.includes("google play"))
        return `https://play.google.com/store/search?q=${q}&c=movies`;
    if (name.includes("youtube"))
        return `https://www.youtube.com/results?search_query=${q}+movie`;
    if (name.includes("cineplex"))
        return `https://store.cineplex.com/store/search?q=${q}`;
    if (name.includes("paramount"))
        return "https://www.paramountplus.com/ca/search/";
    if (name.includes("tubi")) return `https://tubitv.com/search/${q}`;
    if (name.includes("mubi")) return `https://mubi.com/en/search/films?query=${q}`;
    if (name.includes("plex")) return `https://watch.plex.tv/search?q=${q}`;
    if (name.includes("cbc gem")) return `https://gem.cbc.ca/search?q=${q}`;

    return (
        fallbackUrl ||
        `https://www.google.com/search?q=${encodeURIComponent(`${movieTitle} ${providerName}`)}`
    );
}

export default function MovieDetailPage({
                                            lists = [],
                                            createList,
                                            toggleMovieInList,
                                            reviews = [],
                                            onRequestSignIn,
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

    if (loading) {
        return (
            <div className="detail-gallery-page">
                <div className="detail-return-header">
                    <Link className="return-plaque" to="/">
                        RETURN
                    </Link>
                </div>
                <p className="gallery-status" role="status">
                    Loading exhibition dossier…
                </p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="detail-gallery-page">
                <div className="detail-return-header">
                    <Link className="return-plaque" to="/">
                        RETURN
                    </Link>
                </div>
                <p className="gallery-status" role="alert">
                    {error}
                </p>
            </div>
        );
    }

    if (!movie) return null;

    const releaseDate = movie.release_date
        ? new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        }).format(new Date(`${movie.release_date}T00:00:00`))
        : "TBA";

    const runtime = movie.runtime
        ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
        : "N/A";

    const genresText =
        movie.genres?.length > 0
            ? movie.genres.map((genre) => genre.name).join(" · ")
            : "Genre TBA";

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

    const movieCriticReviews = criticReviews.filter(
        (review) => review.movieId === movie.id,
    );
    const criticRated = movieCriticReviews.filter((r) =>
        Number.isFinite(Number(r.rating)),
    );
    const criticScoreText =
        criticRated.length > 0
            ? `${(
                criticRated.reduce((sum, r) => sum + Number(r.rating), 0) /
                criticRated.length
            ).toFixed(1)} / 5 (${criticRated.length})`
            : movieCriticReviews.length > 0
                ? `${movieCriticReviews.length} review${movieCriticReviews.length === 1 ? "" : "s"}`
                : "No critic score";

    const localUserReviews = reviews.filter(
        (r) =>
            Number(r.movieId) === movie.id ||
            r.movieTitle?.toLowerCase() === movie.title.toLowerCase(),
    );
    const userRated = localUserReviews.filter((r) =>
        Number.isFinite(Number(r.rating)),
    );
    const userScoreText =
        userRated.length > 0
            ? `${(
                userRated.reduce((sum, r) => sum + Number(r.rating), 0) /
                userRated.length
            ).toFixed(1)} / 5 (${userRated.length})`
            : "Unrated";

    const tmdbScore =
        typeof movie.vote_average === "number" && movie.vote_count > 0
            ? `${movie.vote_average.toFixed(1)} / 10`
            : "Unrated";

    const glowStyle = getGoldGlowStyle(movie.vote_average);

    function handleCreateAndAdd(e) {
        e.preventDefault();
        if (!newListName.trim() || !createList) return;
        createList(newListName, movie);
        setNewListName("");
    }

    return (
        <div className="detail-gallery-page">
            <div className="detail-return-header">
                <Link className="return-plaque" to="/">
                    RETURN
                </Link>
            </div>

            <article className="exhibition-dossier">
                <div
                    className="dossier-banner"
                    aria-hidden="true"
                    style={
                        movie.backdrop_path
                            ? {
                                backgroundImage: `linear-gradient(to bottom, rgba(10,10,10,0.15), rgba(10,10,10,0.65)), url(https://image.tmdb.org/t/p/w1280${movie.backdrop_path})`,
                            }
                            : undefined
                    }
                />

                <div className="dossier-grid">
                    <div
                        className={`dossier-poster-frame ${glowStyle ? "is-acclaimed" : ""}`}
                        style={glowStyle}
                    >
                        {movie.poster_path ? (
                            <img
                                src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                                alt={`Poster for ${movie.title}`}
                            />
                        ) : (
                            <div className="poster-fallback">Poster unavailable</div>
                        )}
                    </div>

                    <div className="dossier-info-column">
                        <div className="dossier-title-bar">
                            <h1>{movie.title}</h1>
                            {movie.tagline && (
                                <p className="dossier-tagline">{movie.tagline}</p>
                            )}
                        </div>

                        <div className="dossier-meta-row">
                            <div className="meta-plaque">
                                <span className="plaque-label">RELEASE DATE</span>
                                <span className="plaque-value">{releaseDate}</span>
                            </div>
                            <div className="meta-plaque">
                                <span className="plaque-label">GENRE(S)</span>
                                <span className="plaque-value">{genresText}</span>
                            </div>
                            <div className="meta-plaque">
                                <span className="plaque-label">RUNTIME</span>
                                <span className="plaque-value">{runtime}</span>
                            </div>
                        </div>

                        <div className="dossier-split-row">
                            <div className="dossier-panel">
                                <h2 className="panel-heading">DESCRIPTION</h2>
                                <p className="dossier-overview">
                                    {movie.overview || "No description is available."}
                                </p>
                            </div>

                            <div className="dossier-panel">
                                <h2 className="panel-heading">WHERE TO WATCH</h2>

                                <div className="availability-badges">
                                    {inTheatres && (
                                        <span className="vault-badge vault-badge-gold">
                      In Theatres
                    </span>
                                    )}
                                    {onDigital && <span className="vault-badge">Digital</span>}
                                    {onPhysical && (
                                        <span className="vault-badge">Blu-ray / DVD</span>
                                    )}
                                    {!inTheatres && !onDigital && !onPhysical && movie.status && (
                                        <span className="vault-badge">{movie.status}</span>
                                    )}
                                </div>

                                {providerGroups.length > 0 || watchData?.link ? (
                                    <div className="provider-groups">
                                        {providerGroups.map((group) => (
                                            <div key={group.label} className="provider-group">
                                                <h3>{group.label}</h3>
                                                <ul className="provider-list">
                                                    {group.items.map((provider) => {
                                                        const providerUrl = getProviderUrl(
                                                            provider.provider_name,
                                                            movie.title,
                                                            watchData?.link,
                                                        );

                                                        return (
                                                            <li key={provider.provider_id}>
                                                                <a
                                                                    className="vault-provider-chip"
                                                                    href={providerUrl}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    aria-label={`Watch ${movie.title} on ${provider.provider_name} (opens in a new tab)`}
                                                                >
                                                                    {provider.logo_path && (
                                                                        <img
                                                                            src={`https://image.tmdb.org/t/p/w45${provider.logo_path}`}
                                                                            alt=""
                                                                        />
                                                                    )}
                                                                    <span>{provider.provider_name}</span>
                                                                    <span className="provider-arrow" aria-hidden="true">
            &#8599;
          </span>
                                                                </a>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>
                                            </div>
                                        ))}

                                        {watchData?.link && (
                                            <a
                                                className="vault-external-link"
                                                href={watchData.link}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                View all options on TMDB (JustWatch) &rarr;
                                            </a>
                                        )}
                                    </div>
                                ) : (
                                    <p className="vault-muted">
                                        No streaming or rental providers listed right now.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="dossier-scores">
                    <div className="score-plaque">
                        <span className="plaque-label">TMDB REVIEW SCORE</span>
                        <span
                            className={`score-value ${movie.vote_average >= 7.5 ? "is-gold" : ""}`}
                        >
              {tmdbScore}
                            {movie.vote_count > 0 && (
                                <small> ({movie.vote_count.toLocaleString()} votes)</small>
                            )}
            </span>
                    </div>

                    <div className="score-plaque">
                        <span className="plaque-label">CRITIC REVIEW SCORE</span>
                        <span className="score-value">{criticScoreText}</span>
                    </div>

                    <div className="score-plaque">
                        <span className="plaque-label">USER REVIEW SCORE</span>
                        <span className="score-value">{userScoreText}</span>
                    </div>
                </div>
            </article>

            <section
                className="vault-catalogue-bar"
                aria-labelledby="archive-list-heading"
            >
                <div className="catalogue-bar-left">
                    <h2 id="archive-list-heading" className="panel-heading">
                        ARCHIVE TO COLLECTION
                    </h2>
                    {lists.length > 0 && (
                        <div className="list-checkboxes">
                            {lists.map((list) => {
                                const isSaved = list.movies.some((m) => m.id === movie.id);
                                return (
                                    <label
                                        key={list.id}
                                        className={`vault-list-toggle ${isSaved ? "is-saved" : ""}`}
                                    >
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
                </div>

                <form className="vault-quick-create" onSubmit={handleCreateAndAdd}>
                    <input
                        type="text"
                        className="vault-inline-input"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        placeholder="NEW COLLECTION NAME..."
                        aria-label="Create a new list and add this movie"
                    />
                    <button type="submit" className="vault-btn">
                        CREATE &amp; ADD
                    </button>
                </form>
            </section>

            <div className="vault-reviews-stack">
                <div className="vault-review-frame">
                    <MovieReviews
                        key={movieId}
                        movieId={movie.id}
                        movieTitle={movie.title}
                    />
                </div>

                <div className="vault-review-frame">
                    <MovieVaultReviews
                        movieId={movie.id}
                        movieTitle={movie.title}
                        onRequestSignIn={onRequestSignIn}
                    />
                </div>

                {movieCriticReviews.length > 0 && (
                    <div className="vault-review-frame">
                        <CriticReviews reviews={movieCriticReviews} />
                    </div>
                )}
            </div>
        </div>
    );
}