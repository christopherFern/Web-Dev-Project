import HomeSection from "./homeSection.jsx";
import { criticReviews } from "./reviews.js";
import { useEffect, useRef, useState } from "react";
import { fetchTmdb } from "./tmdb.js";
import { Link } from "react-router-dom";
import MovieSearch from "./MovieSearch.jsx";
import CriticReviews from "./criticReviews.jsx";
import MovieVaultReviewCard from "./MovieVaultReviewCard.jsx";
import { loadRecentMovieVaultReviews } from "./reviewDatabase.js";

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

export default function HomePage() {
  const [apiMovies, setApiMovies] = useState([]);
  const [loadingMovies, setLoadingMovies] = useState(true);
  const [movieError, setMovieError] = useState("");
  const movieCarouselRef = useRef(null);
  const recentCarouselRef = useRef(null);
  const [recentMovies, setRecentMovies] = useState([]);
  const [loadingRecent, setLoadingRecent] = useState(true);
  const [recentError, setRecentError] = useState("");
  const [communityReviews, setCommunityReviews] = useState([]);
  const [communityStatus, setCommunityStatus] = useState("loading");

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

  function scrollMovies(direction, carouselId) {
    const carousel = carouselId.current;
    if (!carousel) return;

    const firstCard = carousel.querySelector(".movie-card");
    const gap = Number.parseFloat(getComputedStyle(carousel).columnGap) || 0;
    const distance = firstCard
      ? firstCard.getBoundingClientRect().width + gap
      : carousel.clientWidth;

    carousel.scrollBy({
      left: direction * distance,
      behavior: "smooth",
    });
  }

  return (
    <>
      <MovieSearch />

      <section className="movie-section" aria-labelledby="recent-heading">
        <h2 id="recent-heading">Recent Releases</h2>

        {loadingRecent && <p role="status">Loading movies…</p>}
        {recentError && <p role="alert">{recentError}</p>}

        {!loadingRecent && !recentError && (
          <div className="movie-carousel">
            <button
              className="carousel-button"
              type="button"
              aria-label="Show previous recent movies"
              aria-controls="recent-movies"
              onClick={() => scrollMovies(-3, recentCarouselRef)}
            >
              &larr;
            </button>
            <div
              className="movie-grid"
              id="recent-movies"
              ref={recentCarouselRef}
              role="region"
              aria-label="Recent movies"
              tabIndex={0}
            >
              {recentMovies.map((movie) => (
                <Link
                  className="movie-card"
                  key={movie.id}
                  to={`/movies/${movie.id}`}
                >
                  {movie.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                      alt={`Poster for ${movie.title}`}
                    />
                  ) : (
                    <div className="poster-fallback">Poster unavailable</div>
                  )}
                </Link>
              ))}
            </div>
            <button
              className="carousel-button"
              type="button"
              aria-label="Show next recent movies"
              aria-controls="recent-movies"
              onClick={() => scrollMovies(3, recentCarouselRef)}
            >
              &rarr;
            </button>
          </div>
        )}
      </section>

      <section className="movie-section" aria-labelledby="trending-heading">
        <h2 id="trending-heading">Trending this week</h2>

        {loadingMovies && <p role="status">Loading movies…</p>}
        {movieError && <p role="alert">{movieError}</p>}

        {!loadingMovies && !movieError && (
          <div className="movie-carousel">
            <button
              className="carousel-button"
              type="button"
              aria-label="Show previous trending movies"
              aria-controls="trending-movies"
              onClick={() => scrollMovies(-3, movieCarouselRef)}
            >
              &larr;
            </button>
            <div
              className="movie-grid"
              id="trending-movies"
              ref={movieCarouselRef}
              role="region"
              aria-label="Trending movies"
              tabIndex={0}
            >
              {apiMovies.map((movie) => (
                <Link
                  className="movie-card"
                  key={movie.id}
                  to={`/movies/${movie.id}`}
                >
                  {movie.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                      alt={`Poster for ${movie.title}`}
                    />
                  ) : (
                    <div className="poster-fallback">Poster unavailable</div>
                  )}
                </Link>
              ))}
            </div>
            <button
              className="carousel-button"
              type="button"
              aria-label="Show next trending movies"
              aria-controls="trending-movies"
              onClick={() => scrollMovies(3, movieCarouselRef)}
            >
              &rarr;
            </button>
          </div>
        )}
      </section>

      <div className="section-news">LATEST MOVIE NEWS &amp; UPDATES</div>

      <br />
      <br />

      <section className="mv-community" aria-labelledby="home-community-title">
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
            No member reviews yet. Search for a movie above and be the first.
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

      <HomeSection title="Popular Lists" items={lists} />

      <HomeSection title="Upcoming Removals & Additions" items={updates} />
    </>
  );
}
