import HomeSection from "./HomeSection.jsx";
import ReviewSection from "./ReviewSection.jsx";
import { userReviews, criticReviews } from "./reviews.js";
import { movies } from "./movies.js";
import ReviewForm from "./ReviewForm.jsx";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import CriticReviews from "./criticReviews.jsx";
import MovieNews from "./MovieNews.jsx";
import MovieVaultReviewCard from "./MovieVaultReviewCard.jsx";
import { loadRecentMovieVaultReviews } from "./reviewDatabase.js";

import {
  fetchMovieMetadata,
  fetchTmdb,
  getCachedMovieMetadata,
  getGoldGlowStyle,
  getMovieCertification,
} from "./tmdb.js";
import {
  getMatchingUserPlatforms,
  isCertificationAllowed,
} from "./useUserPreferences.js";

const lists = [
  { id: 1, title: "List One" },
  { id: 2, title: "List Two" },
  { id: 3, title: "List Three" },
];

const updates = [
  { id: 1, title: "Update One" },
  { id: 2, title: "Update Two" },
  { id: 3, title: "Update Three" },
];

const AUTO_SCROLL_MS = 4000;

function formatReleaseDate(dateString) {
  if (!dateString) return "TBA";
  return dateString.slice(0, 4);
}

export default function HomePage({
                                   reviews,
                                   addReview,
                                   saveFailed,
                                   preferences,
                                 }) {
  const [apiMovies, setApiMovies] = useState([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [movieError, setMovieError] = useState("");
  const movieCarouselRef = useRef(null);
  const recentCarouselRef = useRef(null);
  const pausedRef = useRef({ recent: false, trending: false });
  const [recentMovies, setRecentMovies] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [communityReviews, setCommunityReviews] = useState([]);
  const [communityStatus, setCommunityStatus] = useState("loading");
  const [metadataMap, setMetadataMap] = useState({});

  const needsMetadata =
      Boolean(preferences?.streamingPlatforms?.length) ||
      (preferences?.maxAgeRating && preferences.maxAgeRating !== "all");

  useEffect(() => {
    let active = true;

    loadRecentMovieVaultReviews()
        .then((results) => {
          if (!active) return;
          setCommunityReviews(results);
          setCommunityStatus("ready");
        })
        .catch(() => {
          if (active) setCommunityStatus("error");
        });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadMovies() {
      try {
        setLoadingMovies(true);
        setMovieError("");

        const data = await fetchTmdb("/trending/movie/week", controller.signal);

        if (!Array.isArray(data.results)) {
          throw new Error("TMDB returned an unexpected response.");
        }

        setApiMovies(data.results);
      } catch (error) {
        if (error.name !== "AbortError") {
          setMovieError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingMovies(false);
        }
      }
    }

    loadMovies();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadRecentMovies() {
      try {
        setLoadingRecent(true);
        setRecentError("");

        const data = await fetchTmdb("/movie/now_playing", controller.signal);

        if (!Array.isArray(data.results)) {
          throw new Error("TMDB returned an unexpected response.");
        }

        setRecentMovies(data.results);
      } catch (error) {
        if (error.name !== "AbortError") {
          setRecentError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingRecent(false);
        }
      }
    }

    loadRecentMovies();
    return () => controller.abort();
  }, []);

  function scrollMovies(step, carouselRef) {
    const carousel = carouselRef.current;
    if (!carousel) return;

    const firstCard = carousel.querySelector(".gallery-card");
    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    const cardStep = firstCard
        ? firstCard.getBoundingClientRect().width + gap
        : carousel.clientWidth;

    const maxScroll = carousel.scrollWidth - carousel.clientWidth;

    if (step > 0 && carousel.scrollLeft >= maxScroll - 8) {
      carousel.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }

    if (step < 0 && carousel.scrollLeft <= 8) {
      carousel.scrollTo({ left: maxScroll, behavior: "smooth" });
      return;
    }

    carousel.scrollBy({
      left: step * cardStep,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    if (!needsMetadata) return;

    let cancelled = false;
    const ids = Array.from(
        new Set([...recentMovies, ...apiMovies].map((m) => m.id)),
    );

    const immediate = {};
    const missing = [];

    for (const id of ids) {
      const cached = getCachedMovieMetadata(id);
      if (cached) {
        immediate[id] = cached;
      } else {
        missing.push(id);
      }
    }

    if (Object.keys(immediate).length > 0) {
      setMetadataMap((prev) => ({ ...prev, ...immediate }));
    }

    async function loadMissingBatches() {
      const BATCH_SIZE = 6;
      for (let i = 0; i < missing.length; i += BATCH_SIZE) {
        if (cancelled) return;
        const batch = missing.slice(i, i + BATCH_SIZE);
        const settled = await Promise.allSettled(
            batch.map((id) => fetchMovieMetadata(id)),
        );
        if (cancelled) return;

        const updates = {};
        settled.forEach((result, idx) => {
          if (result.status === "fulfilled" && result.value) {
            updates[batch[idx]] = result.value;
          }
        });

        if (Object.keys(updates).length > 0) {
          setMetadataMap((prev) => ({ ...prev, ...updates }));
        }
      }
    }

    if (missing.length > 0) {
      loadMissingBatches();
    }

    return () => {
      cancelled = true;
    };
  }, [needsMetadata, recentMovies, apiMovies]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const timer = setInterval(() => {
      if (!pausedRef.current.recent) {
        scrollMovies(1, recentCarouselRef);
      }
      if (!pausedRef.current.trending) {
        scrollMovies(1, movieCarouselRef);
      }
    }, AUTO_SCROLL_MS);

    return () => clearInterval(timer);
  }, []);

  function setPaused(key, isPaused) {
    pausedRef.current[key] = isPaused;
  }

  function renderGallerySection({
                                  keyName,
                                  id,
                                  headingId,
                                  title,
                                  items,
                                  loading,
                                  error,
                                  carouselRef,
                                }) {
    const visibleItems = items.filter((movie) => {
      if (!preferences?.maxAgeRating || preferences.maxAgeRating === "all") {
        return true;
      }
      const detail = metadataMap[movie.id];
      if (!detail) return true;
      const cert = getMovieCertification(detail);
      return isCertificationAllowed(
          cert,
          preferences.maxAgeRating,
          preferences.hideUnrated,
      );
    });

    return (
        <section className="gallery-section" aria-labelledby={headingId}>
          <div className="gallery-plaque-header">
            <h2 id={headingId}>{title}</h2>
          </div>

          <div className="gallery-inner">
            {loading && (
                <p className="gallery-status" role="status">
                  Loading exhibition…
                </p>
            )}
            {error && (
                <p className="gallery-status" role="alert">
                  {error}
                </p>
            )}

            {!loading && !error && visibleItems.length === 0 && items.length > 0 && (
                <p className="gallery-status" role="status">
                  No movies in this exhibition match your current age rating filter.
                </p>
            )}

            {!loading && !error && visibleItems.length > 0 && (
                <div
                    className="gallery-carousel"
                    onMouseEnter={() => setPaused(keyName, true)}
                    onMouseLeave={() => setPaused(keyName, false)}
                    onFocus={() => setPaused(keyName, true)}
                    onBlur={() => setPaused(keyName, false)}
                >
                  <button
                      className="gallery-arrow"
                      type="button"
                      aria-label={`Show previous ${title.toLowerCase()}`}
                      aria-controls={id}
                      onClick={() => scrollMovies(-2, carouselRef)}
                  >
                    &larr;
                  </button>

                  <div
                      className="gallery-grid"
                      id={id}
                      ref={carouselRef}
                      role="region"
                      aria-label={title}
                      tabIndex={0}
                  >
                    {visibleItems.map((movie) => {
                      const glowStyle = getGoldGlowStyle(movie.vote_average);
                      const matchedPlatforms = getMatchingUserPlatforms(
                          metadataMap[movie.id],
                          preferences?.streamingPlatforms,
                      );

                      return (
                          <Link
                              className="gallery-card"
                              key={movie.id}
                              to={`/movies/${movie.id}`}
                          >
                            <div
                                className={`artwork-frame ${glowStyle ? "is-acclaimed" : ""}`}
                                style={glowStyle}
                            >
                              {movie.poster_path ? (
                                  <img
                                      src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                                      alt={`Poster for ${movie.title}`}
                                  />
                              ) : (
                                  <div className="poster-fallback">
                                    Poster unavailable
                                  </div>
                              )}

                              {matchedPlatforms.length > 0 && (
                                  <div
                                      className="streaming-match-badge"
                                      title={`Included with your ${matchedPlatforms
                                          .map((p) => p.label)
                                          .join(", ")}`}
                                  >
                                    {matchedPlatforms.slice(0, 3).map((platform) =>
                                            platform.logoPath ? (
                                                <img
                                                    key={platform.id}
                                                    src={`https://image.tmdb.org/t/p/w45${platform.logoPath}`}
                                                    alt={platform.label}
                                                />
                                            ) : (
                                                <span
                                                    key={platform.id}
                                                    className="streaming-match-fallback"
                                                >
                                  {platform.label.slice(0, 2)}
                                </span>
                                            ),
                                    )}
                                  </div>
                              )}
                            </div>

                            <div className="artwork-placard">
                        <span className="artwork-title" title={movie.title}>
                          {movie.title}
                        </span>
                              <span className="artwork-date">
                          {formatReleaseDate(movie.release_date)}
                        </span>
                            </div>
                          </Link>
                      );
                    })}
                  </div>

                  <button
                      className="gallery-arrow"
                      type="button"
                      aria-label={`Show next ${title.toLowerCase()}`}
                      aria-controls={id}
                      onClick={() => scrollMovies(2, carouselRef)}
                  >
                    &rarr;
                  </button>
                </div>
            )}
          </div>
        </section>
    );
  }

  return (
      <>
        {renderGallerySection({
          keyName: "recent",
          id: "recent-movies",
          headingId: "recent-heading",
          title: "RECENT RELEASES",
          items: recentMovies,
          loading: loadingRecent,
          error: recentError,
          carouselRef: recentCarouselRef,
        })}

        {renderGallerySection({
          keyName: "trending",
          id: "trending-movies",
          headingId: "trending-heading",
          title: "TRENDING THIS WEEK",
          items: apiMovies,
          loading: loadingMovies,
          error: movieError,
          carouselRef: movieCarouselRef,
        })}

        <MovieNews />

        <div className="container home-extras">
          <ReviewForm movies={movies} onAddReview={addReview} />
          {saveFailed && (
              <p role="status">
                Your review is visible, but this browser could not save it for
                later.
              </p>
          )}

          <ReviewSection
              title="Popular User Reviews This Week"
              reviews={[...reviews, ...userReviews]}
          />

          <section
              className="mv-community"
              aria-labelledby="home-community-title"
          >
            <header className="mv-community-header">
              <div>
                <p className="mv-eyebrow">THE COMMUNITY VAULT</p>
                <h2 id="home-community-title">Recent member reviews</h2>
                <p className="mv-muted">
                  Find a movie above to share your own review.
                </p>
              </div>
            </header>

            {communityStatus === "loading" && (
                <p role="status">Loading member reviews…</p>
            )}
            {communityStatus === "error" && (
                <p role="alert">Member reviews are unavailable right now.</p>
            )}
            {communityStatus === "ready" && communityReviews.length === 0 && (
                <p className="mv-empty">
                  No member reviews yet. Choose a movie above and be the first.
                </p>
            )}
            {communityStatus === "ready" && communityReviews.length > 0 && (
                <div className="mv-review-grid mv-home-review-grid">
                  {communityReviews.map((review) => (
                      <MovieVaultReviewCard
                          key={review.id}
                          review={review}
                          showMovieLink
                      />
                  ))}
                </div>
            )}
          </section>

          <CriticReviews reviews={criticReviews} />
          {/*<HomeSection title="Popular Lists" items={lists} />*/}
          {/*<HomeSection title="Upcoming Removals & Additions" items={updates} />*/}
        </div>
      </>
  );
}