import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    fetchMovieMetadata,
    getCachedMovieMetadata,
    getGoldGlowStyle,
    getMovieCertification,
} from "./tmdb.js";
import {
    getMatchingUserPlatforms,
    isCertificationAllowed,
} from "./useUserPreferences.js";
import { addMovieVaultReview } from "./reviewDatabase.js";
import { supabase } from "./supabaseClient.js";
import { criticReviews } from "./reviews.js";

const REGION = "CA";
const DVDS_PER_SHELF = 6;

const FALLBACK_PALETTE = [
    "#8b1e24",
    "#1d4e89",
    "#2a6f4e",
    "#9a6b1f",
    "#5a2d6b",
    "#2f3e46",
];

function getContrastTextColor(r, g, b) {
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.58 ? "#141414" : "#f7f7f5";
}

function getFallbackSpineTheme(movieId) {
    const hex =
        FALLBACK_PALETTE[Math.abs(Number(movieId) || 0) % FALLBACK_PALETTE.length];
    return { bg: hex, text: "#f7f7f5" };
}

function extractDominantPosterColor(posterPath, movieId) {
    return new Promise((resolve) => {
        if (!posterPath) {
            resolve(getFallbackSpineTheme(movieId));
            return;
        }

        const img = new Image();
        img.crossOrigin = "anonymous";

        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                const w = 24;
                const h = 36;
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                if (!ctx) {
                    resolve(getFallbackSpineTheme(movieId));
                    return;
                }

                ctx.drawImage(img, 0, 0, w, h);
                const { data } = ctx.getImageData(0, 0, w, h);

                let rSum = 0;
                let gSum = 0;
                let bSum = 0;
                let weightSum = 0;

                let rawR = 0;
                let rawG = 0;
                let rawB = 0;
                let rawCount = 0;

                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    const a = data[i + 3];
                    if (a < 180) continue;

                    rawR += r;
                    rawG += g;
                    rawB += b;
                    rawCount += 1;

                    const max = Math.max(r, g, b);
                    const min = Math.min(r, g, b);
                    const sat = max === 0 ? 0 : (max - min) / max;
                    const brightness = (r + g + b) / 3;

                    if (brightness > 28 && brightness < 235 && sat > 0.18) {
                        const weight = 0.5 + sat * 2.5;
                        rSum += r * weight;
                        gSum += g * weight;
                        bSum += b * weight;
                        weightSum += weight;
                    }
                }

                let r;
                let g;
                let b;

                if (weightSum > 0) {
                    r = Math.round(rSum / weightSum);
                    g = Math.round(gSum / weightSum);
                    b = Math.round(bSum / weightSum);
                } else if (rawCount > 0) {
                    r = Math.round(rawR / rawCount);
                    g = Math.round(rawG / rawCount);
                    b = Math.round(rawB / rawCount);
                } else {
                    resolve(getFallbackSpineTheme(movieId));
                    return;
                }

                resolve({
                    bg: `rgb(${r}, ${g}, ${b})`,
                    text: getContrastTextColor(r, g, b),
                });
            } catch {
                resolve(getFallbackSpineTheme(movieId));
            }
        };

        img.onerror = () => resolve(getFallbackSpineTheme(movieId));
        img.src = `https://image.tmdb.org/t/p/w92${posterPath}`;
    });
}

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

function chunkMovies(movies, size) {
    if (movies.length === 0) return [[]];
    const rows = [];
    for (let i = 0; i < movies.length; i += size) {
        rows.push(movies.slice(i, i + size));
    }
    return rows;
}

export default function ListsPage({
                                      lists,
                                      renameList,
                                      toggleMovieInList,
                                      deleteList,
                                      reorderLists,
                                      moveMovieInLists,
                                      reviews = [],
                                      preferences,
                                      onOpenAccount,
                                  }) {
    const [dragState, setDragState] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);

    const [hoveredSelection, setHoveredSelection] = useState(null);
    const [lockedSelection, setLockedSelection] = useState(null);
    const [spineColors, setSpineColors] = useState({});
    const [detailsCache, setDetailsCache] = useState({});

    const [editingListId, setEditingListId] = useState(null);
    const [editingName, setEditingName] = useState("");
    const [confirmDeleteId, setConfirmDeleteId] = useState(null);

    const [reviewOpen, setReviewOpen] = useState(false);
    const [rating, setRating] = useState("5");
    const [reviewText, setReviewText] = useState("");
    const [reviewBusy, setReviewBusy] = useState(false);
    const [reviewMessage, setReviewMessage] = useState("");
    const [reviewError, setReviewError] = useState("");
    const [currentUser, setCurrentUser] = useState(null);

    const requestedColorsRef = useRef(new Set());
    const requestedDetailsRef = useRef(new Set());
    const unmountedRef = useRef(false);

    const activeSelection = lockedSelection || hoveredSelection;

    useEffect(() => {
        unmountedRef.current = false;
        return () => {
            unmountedRef.current = true;
        };
    }, []);

    useEffect(() => {
        if (!supabase) return;
        let active = true;

        supabase.auth.getSession().then(({ data }) => {
            if (active) setCurrentUser(data.session?.user ?? null);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            if (active) setCurrentUser(session?.user ?? null);
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    useEffect(() => {
        const exists = (sel) =>
            sel &&
            lists.some(
                (list) =>
                    list.id === sel.listId &&
                    list.movies.some((m) => m.id === sel.movie.id),
            );

        if (lockedSelection && !exists(lockedSelection)) {
            setLockedSelection(null);
            setReviewOpen(false);
            setReviewMessage("");
            setReviewError("");
        }

        if (!exists(hoveredSelection)) {
            const firstNonEmpty = lists.find((list) => list.movies.length > 0);
            setHoveredSelection(
                firstNonEmpty
                    ? { listId: firstNonEmpty.id, movie: firstNonEmpty.movies[0] }
                    : null,
            );
        }
    }, [lists, lockedSelection, hoveredSelection]);

    useEffect(() => {
        const allMovies = lists.flatMap((list) => list.movies);

        allMovies.forEach((movie) => {
            if (!requestedColorsRef.current.has(movie.id)) {
                requestedColorsRef.current.add(movie.id);
                extractDominantPosterColor(movie.poster_path, movie.id).then((theme) => {
                    if (!unmountedRef.current) {
                        setSpineColors((prev) => ({ ...prev, [movie.id]: theme }));
                    }
                });
            }

            if (!requestedDetailsRef.current.has(movie.id)) {
                requestedDetailsRef.current.add(movie.id);
                const cached = getCachedMovieMetadata(movie.id);
                if (cached) {
                    setDetailsCache((prev) => ({ ...prev, [movie.id]: cached }));
                } else {
                    fetchMovieMetadata(movie.id)
                        .then((data) => {
                            if (!unmountedRef.current && data) {
                                setDetailsCache((prev) => ({ ...prev, [movie.id]: data }));
                            }
                        })
                        .catch(() => {
                            requestedDetailsRef.current.delete(movie.id);
                        });
                }
            }
        });
    }, [lists]);

    function handleHoverMovie(listId, movie) {
        if (lockedSelection || dragState) return;
        if (
            hoveredSelection?.listId === listId &&
            hoveredSelection?.movie?.id === movie.id
        ) {
            return;
        }
        setHoveredSelection({ listId, movie });
        setReviewOpen(false);
        setReviewMessage("");
        setReviewError("");
    }

    function handleClickMovie(listId, movie) {
        const sameAsLocked =
            lockedSelection?.listId === listId &&
            lockedSelection?.movie?.id === movie.id;

        if (sameAsLocked) {
            setLockedSelection(null);
            return;
        }

        const next = { listId, movie };
        setLockedSelection(next);
        setHoveredSelection(next);
        setReviewOpen(false);
        setReviewMessage("");
        setReviewError("");
    }

    function handleDvdDragStart(e, listId, movieId) {
        e.stopPropagation();
        setDragState({ type: "dvd", listId, movieId });
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", `dvd:${listId}:${movieId}`);
    }

    function handleDvdDragOver(e, listId, movieId) {
        if (dragState?.type !== "dvd") return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        if (
            dropTarget?.type !== "dvd" ||
            dropTarget.listId !== listId ||
            dropTarget.movieId !== movieId
        ) {
            setDropTarget({ type: "dvd", listId, movieId });
        }
    }

    function handleDvdDrop(e, targetListId, targetMovieId) {
        if (dragState?.type !== "dvd") return;
        e.preventDefault();
        e.stopPropagation();
        moveMovieInLists?.(
            dragState.listId,
            dragState.movieId,
            targetListId,
            targetMovieId,
        );
        setDragState(null);
        setDropTarget(null);
    }

    function handleShelfDragStart(e, listId) {
        setDragState({ type: "list", listId });
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", `list:${listId}`);
    }

    function handleShelfDragOver(e, targetListId) {
        if (!dragState) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";

        if (dragState.type === "list") {
            if (dropTarget?.type !== "list" || dropTarget.listId !== targetListId) {
                setDropTarget({ type: "list", listId: targetListId });
            }
        } else if (dragState.type === "dvd") {
            if (
                dropTarget?.type !== "shelf-end" ||
                dropTarget.listId !== targetListId
            ) {
                setDropTarget({ type: "shelf-end", listId: targetListId });
            }
        }
    }

    function handleShelfDrop(e, targetListId) {
        if (!dragState) return;
        e.preventDefault();

        if (dragState.type === "list") {
            reorderLists?.(dragState.listId, targetListId);
        } else if (dragState.type === "dvd") {
            moveMovieInLists?.(dragState.listId, dragState.movieId, targetListId, null);
        }

        setDragState(null);
        setDropTarget(null);
    }

    function handleDragEnd() {
        setDragState(null);
        setDropTarget(null);
    }

    function startRenaming(list) {
        setConfirmDeleteId(null);
        setEditingListId(list.id);
        setEditingName(list.name);
    }

    function submitRename(e, listId) {
        e.preventDefault();
        if (editingName.trim() && renameList) {
            renameList(listId, editingName);
        }
        setEditingListId(null);
        setEditingName("");
    }

    function handleRemoveFromList() {
        if (!activeSelection) return;
        toggleMovieInList(activeSelection.listId, activeSelection.movie);
    }

    async function handleSubmitReview(e) {
        e.preventDefault();
        if (!activeSelection || reviewBusy) return;

        if (!reviewText.trim()) {
            setReviewError("Please write a short review before submitting.");
            return;
        }

        setReviewBusy(true);
        setReviewError("");
        setReviewMessage("");

        try {
            await addMovieVaultReview({
                movieId: activeSelection.movie.id,
                movieTitle: activeSelection.movie.title,
                rating: Number(rating),
                text: reviewText,
            });

            setReviewText("");
            setRating("5");
            setReviewMessage("Your review has been archived in MovieVault.");
        } catch (err) {
            setReviewError(err.message || "Could not post your review.");
        } finally {
            setReviewBusy(false);
        }
    }

    const activeMovieId = activeSelection?.movie?.id ?? null;
    const activeList =
        lists.find((l) => l.id === activeSelection?.listId) || null;
    const activeDetail = activeMovieId ? detailsCache[activeMovieId] : null;
    const displayMovie = activeDetail || activeSelection?.movie || null;
    const loadingDetail = Boolean(activeMovieId && !activeDetail);

    const activeMatchedPlatforms = getMatchingUserPlatforms(
        activeDetail,
        preferences?.streamingPlatforms,
        REGION,
    );

    const formattedDate = activeDetail?.release_date
        ? new Intl.DateTimeFormat("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        }).format(new Date(`${activeDetail.release_date}T00:00:00`))
        : loadingDetail
            ? "Loading…"
            : "TBA";

    const formattedGenres =
        activeDetail?.genres?.length > 0
            ? activeDetail.genres.map((g) => g.name).join(" · ")
            : loadingDetail
                ? "Loading…"
                : "Genre TBA";

    const formattedRuntime = activeDetail?.runtime
        ? `${Math.floor(activeDetail.runtime / 60)}h ${activeDetail.runtime % 60}m`
        : loadingDetail
            ? "Loading…"
            : "N/A";

    const providerResults = activeDetail?.["watch/providers"]?.results || {};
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

    const releaseResults = activeDetail?.release_dates?.results || [];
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

    const movieCriticReviews = displayMovie
        ? criticReviews.filter((r) => r.movieId === displayMovie.id)
        : [];
    const criticRated = movieCriticReviews.filter((r) =>
        Number.isFinite(Number(r.rating)),
    );
    const criticScoreText =
        criticRated.length > 0
            ? `${(
                criticRated.reduce((sum, r) => sum + Number(r.rating), 0) /
                criticRated.length
            ).toFixed(1)} / 5`
            : movieCriticReviews.length > 0
                ? `${movieCriticReviews.length} review${movieCriticReviews.length === 1 ? "" : "s"}`
                : "No critic score";

    const localUserReviews = displayMovie
        ? reviews.filter(
            (r) =>
                Number(r.movieId) === displayMovie.id ||
                r.movieTitle?.toLowerCase() === displayMovie.title.toLowerCase(),
        )
        : [];
    const userRated = localUserReviews.filter((r) =>
        Number.isFinite(Number(r.rating)),
    );
    const userScoreText =
        userRated.length > 0
            ? `${(
                userRated.reduce((sum, r) => sum + Number(r.rating), 0) /
                userRated.length
            ).toFixed(1)} / 5`
            : "Unrated";

    const tmdbScore =
        typeof activeDetail?.vote_average === "number" &&
        activeDetail.vote_count > 0
            ? `${activeDetail.vote_average.toFixed(1)} / 10`
            : loadingDetail
                ? "…"
                : "Unrated";

    const glowStyle = getGoldGlowStyle(activeDetail?.vote_average);

    return (
        <div className="vault-lists-page">
            <aside className="vault-shelves-column" aria-label="Your movie shelves">
                {lists.length === 0 ? (
                    <div className="shelf-empty-panel">
                        <p>No collections yet.</p>
                        <p className="vault-muted">
                            Click <strong>CREATE LIST</strong> in the top left to add your
                            first shelf.
                        </p>
                    </div>
                ) : (
                    lists.map((list) => {
                        const visibleMovies = list.movies.filter((movie) => {
                            const detail = detailsCache[movie.id];
                            const cert = getMovieCertification(detail, REGION);
                            return isCertificationAllowed(
                                cert,
                                preferences?.maxAgeRating,
                                preferences?.hideUnrated,
                            );
                        });
                        const hiddenCount = list.movies.length - visibleMovies.length;
                        const tiers = chunkMovies(visibleMovies, DVDS_PER_SHELF);
                        const isEditing = editingListId === list.id;
                        const isConfirmingDelete = confirmDeleteId === list.id;
                        const isDraggingThisList =
                            dragState?.type === "list" && dragState.listId === list.id;
                        const isListDropTarget =
                            dropTarget?.type === "list" &&
                            dropTarget.listId === list.id &&
                            dragState?.listId !== list.id;
                        const isShelfDvdDropTarget =
                            dropTarget?.type === "shelf-end" && dropTarget.listId === list.id;

                        return (
                            <section
                                key={list.id}
                                className={`vault-shelf-unit ${isDraggingThisList ? "is-dragging" : ""} ${
                                    isListDropTarget ? "is-list-drop-target" : ""
                                } ${isShelfDvdDropTarget ? "is-dvd-shelf-target" : ""}`}
                                aria-labelledby={`shelf-heading-${list.id}`}
                                onDragOver={(e) => handleShelfDragOver(e, list.id)}
                                onDrop={(e) => handleShelfDrop(e, list.id)}
                            >
                                <div
                                    className="vault-shelf-bar"
                                    draggable={!isEditing}
                                    onDragStart={(e) => handleShelfDragStart(e, list.id)}
                                    onDragEnd={handleDragEnd}
                                >
                                    {isEditing ? (
                                        <form
                                            className="shelf-rename-form"
                                            onSubmit={(e) => submitRename(e, list.id)}
                                        >
                                            <input
                                                type="text"
                                                className="shelf-rename-input"
                                                value={editingName}
                                                onChange={(e) => setEditingName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Escape") setEditingListId(null);
                                                }}
                                                aria-label={`Rename ${list.name}`}
                                                autoFocus
                                            />
                                            <button
                                                type="submit"
                                                className="shelf-icon-btn"
                                                aria-label="Save list name"
                                                title="Save"
                                            >
                                                &#10003;
                                            </button>
                                            <button
                                                type="button"
                                                className="shelf-icon-btn"
                                                onClick={() => setEditingListId(null)}
                                                aria-label="Cancel rename"
                                                title="Cancel"
                                            >
                                                &times;
                                            </button>
                                        </form>
                                    ) : (
                                        <>
                      <span
                          className="shelf-drag-grip"
                          title="Drag to reorder shelf"
                          aria-hidden="true"
                      >
                        &#8942;&#8942;
                      </span>
                                            <h2 id={`shelf-heading-${list.id}`}>
                                                {list.name}
                                                {hiddenCount > 0 && (
                                                    <span className="shelf-filtered-count">
                            {" "}
                                                        ({hiddenCount} hidden)
                          </span>
                                                )}
                                            </h2>
                                            <div className="shelf-bar-actions">
                                                <button
                                                    type="button"
                                                    className="shelf-icon-btn"
                                                    onClick={() => startRenaming(list)}
                                                    aria-label={`Rename ${list.name} list`}
                                                    title={`Rename ${list.name}`}
                                                >
                                                    <svg
                                                        width="15"
                                                        height="15"
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2.2"
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        aria-hidden="true"
                                                    >
                                                        <path d="M12 20h9" />
                                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                                                    </svg>
                                                </button>
                                                <button
                                                    type="button"
                                                    className="shelf-icon-btn shelf-delete-trigger"
                                                    onClick={() => {
                                                        setEditingListId(null);
                                                        setConfirmDeleteId(
                                                            isConfirmingDelete ? null : list.id,
                                                        );
                                                    }}
                                                    aria-label={`Delete ${list.name} list`}
                                                    title={`Delete ${list.name}`}
                                                >
                                                    &times;
                                                </button>
                                            </div>
                                        </>
                                    )}
                                </div>

                                {isConfirmingDelete && (
                                    <div className="shelf-delete-warning" role="alert">
                                        <p>
                                            Delete <strong>{list.name}</strong>
                                            {list.movies.length > 0
                                                ? ` (${list.movies.length} movie${list.movies.length === 1 ? "" : "s"})`
                                                : ""}
                                            ? This cannot be undone.
                                        </p>
                                        <div className="shelf-delete-warning-actions">
                                            <button
                                                type="button"
                                                className="shelf-warn-confirm"
                                                onClick={() => {
                                                    deleteList(list.id);
                                                    setConfirmDeleteId(null);
                                                }}
                                            >
                                                DELETE
                                            </button>
                                            <button
                                                type="button"
                                                className="shelf-warn-cancel"
                                                onClick={() => setConfirmDeleteId(null)}
                                            >
                                                CANCEL
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {tiers.map((tierMovies, tierIndex) => (
                                    <div
                                        key={`${list.id}-tier-${tierIndex}`}
                                        className="vault-dvd-tier"
                                    >
                                        {tierMovies.length === 0 ? (
                                            <div className="vault-dvd-empty">
                                                {hiddenCount > 0
                                                    ? "Hidden by age rating filter"
                                                    : "Empty shelf — drag a DVD here"}
                                            </div>
                                        ) : (
                                            tierMovies.map((movie) => {
                                                const theme =
                                                    spineColors[movie.id] ||
                                                    getFallbackSpineTheme(movie.id);
                                                const isActive =
                                                    activeSelection?.listId === list.id &&
                                                    activeSelection?.movie?.id === movie.id;
                                                const isPinned =
                                                    lockedSelection?.listId === list.id &&
                                                    lockedSelection?.movie?.id === movie.id;
                                                const detail = detailsCache[movie.id];
                                                const cert = getMovieCertification(detail, REGION);
                                                const matchedPlatforms = getMatchingUserPlatforms(
                                                    detail,
                                                    preferences?.streamingPlatforms,
                                                    REGION,
                                                );
                                                const isDraggingDvd =
                                                    dragState?.type === "dvd" &&
                                                    dragState.listId === list.id &&
                                                    dragState.movieId === movie.id;
                                                const isDvdDropTarget =
                                                    dropTarget?.type === "dvd" &&
                                                    dropTarget.listId === list.id &&
                                                    dropTarget.movieId === movie.id &&
                                                    !isDraggingDvd;

                                                return (
                                                    <button
                                                        key={movie.id}
                                                        type="button"
                                                        draggable
                                                        className={`vault-dvd-case ${isActive ? "is-active" : ""} ${
                                                            isPinned ? "is-pinned" : ""
                                                        } ${isDraggingDvd ? "is-dragging" : ""} ${
                                                            isDvdDropTarget ? "is-drop-target" : ""
                                                        }`}
                                                        style={{
                                                            backgroundColor: theme.bg,
                                                            color: theme.text,
                                                        }}
                                                        title={`${movie.title}${cert ? ` (${cert})` : ""}${
                                                            matchedPlatforms.length > 0
                                                                ? ` · On ${matchedPlatforms.map((p) => p.label).join(", ")}`
                                                                : ""
                                                        } — click to ${isPinned ? "unpin" : "pin"}, drag to move`}
                                                        aria-pressed={isPinned}
                                                        onDragStart={(e) =>
                                                            handleDvdDragStart(e, list.id, movie.id)
                                                        }
                                                        onDragOver={(e) =>
                                                            handleDvdDragOver(e, list.id, movie.id)
                                                        }
                                                        onDrop={(e) => handleDvdDrop(e, list.id, movie.id)}
                                                        onDragEnd={handleDragEnd}
                                                        onMouseEnter={() =>
                                                            handleHoverMovie(list.id, movie)
                                                        }
                                                        onFocus={() => handleHoverMovie(list.id, movie)}
                                                        onClick={() => handleClickMovie(list.id, movie)}
                                                    >
                                                        {matchedPlatforms.length > 0 && (
                                                            <span
                                                                className="spine-stream-icon"
                                                                title={`Included with ${matchedPlatforms
                                                                    .map((p) => p.label)
                                                                    .join(", ")}`}
                                                            >
                                {matchedPlatforms[0].logoPath ? (
                                    <img
                                        src={`https://image.tmdb.org/t/p/w45${matchedPlatforms[0].logoPath}`}
                                        alt={matchedPlatforms[0].label}
                                    />
                                ) : (
                                    "▶"
                                )}
                              </span>
                                                        )}

                                                        <span className="vault-dvd-title">
                              {movie.title}
                            </span>

                                                        <span
                                                            className="spine-rating-stamp"
                                                            aria-label={
                                                                cert ? `Rated ${cert}` : "Rating pending"
                                                            }
                                                        >
                              <span className="spine-rating-top">RATED</span>
                              <span className="spine-rating-code">
                                {cert || "…"}
                              </span>
                            </span>
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                ))}
                            </section>
                        );
                    })
                )}
            </aside>

            <section
                className="vault-preview-column"
                aria-label="Selected film dossier"
            >
                {!displayMovie ? (
                    <div className="vault-preview-empty">
                        <h2>YOUR ARCHIVE SHELF</h2>
                        <p>
                            Hover over any DVD spine on the left to preview its dossier, or
                            click a spine to pin it in place while you browse.
                        </p>
                        <Link className="vault-btn" to="/">
                            BROWSE MOVIES
                        </Link>
                    </div>
                ) : (
                    <div className="vault-preview-sticky">
                        <div className="preview-status-row">
                            {activeList && (
                                <div className="preview-collection-tag">
                                    SHELF: {activeList.name}
                                </div>
                            )}

                            {lockedSelection ? (
                                <button
                                    type="button"
                                    className="preview-pin-pill is-pinned"
                                    onClick={() => setLockedSelection(null)}
                                    title="Click to unlock hover preview"
                                >
                                    PINNED · UNLOCK HOVER &times;
                                </button>
                            ) : (
                                <span className="preview-pin-hint">
                  CLICK ANY DVD TO PIN SELECTION
                </span>
                            )}
                        </div>

                        <article className="preview-dossier-card">
                            <div
                                className="preview-banner"
                                aria-hidden="true"
                                style={
                                    activeDetail?.backdrop_path
                                        ? {
                                            backgroundImage: `linear-gradient(to bottom, rgba(10,10,10,0.12), rgba(10,10,10,0.68)), url(https://image.tmdb.org/t/p/w1280${activeDetail.backdrop_path})`,
                                        }
                                        : undefined
                                }
                            />

                            <div className="preview-dossier-body">
                                <div
                                    className={`preview-poster-frame ${glowStyle ? "is-acclaimed" : ""}`}
                                    style={glowStyle}
                                >
                                    {displayMovie.poster_path ? (
                                        <img
                                            src={`https://image.tmdb.org/t/p/w500${displayMovie.poster_path}`}
                                            alt={`Poster for ${displayMovie.title}`}
                                        />
                                    ) : (
                                        <div className="poster-fallback">Poster unavailable</div>
                                    )}

                                    {activeMatchedPlatforms.length > 0 && (
                                        <div
                                            className="streaming-match-badge"
                                            title={`Stream on ${activeMatchedPlatforms
                                                .map((p) => p.label)
                                                .join(", ")}`}
                                        >
                                            {activeMatchedPlatforms.slice(0, 3).map((platform) =>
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

                                <div className="preview-meta-column">
                                    <div className="preview-title-plaque">
                                        <div>
                                            <h2>{displayMovie.title}</h2>
                                            {activeDetail?.tagline && (
                                                <p className="dossier-tagline">
                                                    {activeDetail.tagline}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="preview-meta-grid">
                                        <div className="meta-plaque">
                                            <span className="plaque-label">RELEASE DATE</span>
                                            <span className="plaque-value">{formattedDate}</span>
                                        </div>
                                        <div className="meta-plaque">
                                            <span className="plaque-label">GENRE(S)</span>
                                            <span className="plaque-value">{formattedGenres}</span>
                                        </div>
                                        <div className="meta-plaque">
                                            <span className="plaque-label">RUNTIME</span>
                                            <span className="plaque-value">{formattedRuntime}</span>
                                        </div>
                                    </div>

                                    <div className="preview-split-panels">
                                        <div className="dossier-panel">
                                            <h3 className="panel-heading">DESCRIPTION</h3>
                                            <p className="dossier-overview">
                                                {activeDetail?.overview ||
                                                    (loadingDetail
                                                        ? "Loading film notes…"
                                                        : "No description is available.")}
                                            </p>
                                        </div>

                                        <div className="dossier-panel">
                                            <h3 className="panel-heading">WHERE TO WATCH</h3>

                                            <div className="availability-badges">
                                                {inTheatres && (
                                                    <span className="vault-badge vault-badge-gold">
                            In Theatres
                          </span>
                                                )}
                                                {onDigital && (
                                                    <span className="vault-badge">Digital</span>
                                                )}
                                                {onPhysical && (
                                                    <span className="vault-badge">Blu-ray / DVD</span>
                                                )}
                                                {!inTheatres &&
                                                    !onDigital &&
                                                    !onPhysical &&
                                                    activeDetail?.status && (
                                                        <span className="vault-badge">
                              {activeDetail.status}
                            </span>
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
                                                                        displayMovie.title,
                                                                        watchData?.link,
                                                                    );

                                                                    return (
                                                                        <li key={provider.provider_id}>
                                                                            <a
                                                                                className="vault-provider-chip"
                                                                                href={providerUrl}
                                                                                target="_blank"
                                                                                rel="noopener noreferrer"
                                                                            >
                                                                                {provider.logo_path && (
                                                                                    <img
                                                                                        src={`https://image.tmdb.org/t/p/w45${provider.logo_path}`}
                                                                                        alt=""
                                                                                    />
                                                                                )}
                                                                                <span>{provider.provider_name}</span>
                                                                                <span
                                                                                    className="provider-arrow"
                                                                                    aria-hidden="true"
                                                                                >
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
                                                            All options on TMDB (JustWatch) &rarr;
                                                        </a>
                                                    )}
                                                </div>
                                            ) : (
                                                <p className="vault-muted">
                                                    {loadingDetail
                                                        ? "Checking providers…"
                                                        : "No streaming or rental providers listed right now."}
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
                                        className={`score-value ${
                                            activeDetail?.vote_average >= 7.5 ? "is-gold" : ""
                                        }`}
                                    >
                    {tmdbScore}
                                        {activeDetail?.vote_count > 0 && (
                                            <small>
                                                {" "}
                                                ({activeDetail.vote_count.toLocaleString()} votes)
                                            </small>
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

                        <div className="preview-action-row">
                            <Link
                                className="preview-action-btn"
                                to={`/movies/${displayMovie.id}`}
                            >
                                VIEW MORE
                            </Link>

                            <button
                                type="button"
                                className={`preview-action-btn ${reviewOpen ? "is-active" : ""}`}
                                onClick={() => {
                                    setReviewOpen((prev) => !prev);
                                    setReviewMessage("");
                                    setReviewError("");
                                }}
                                aria-expanded={reviewOpen}
                            >
                                WRITE REVIEW
                            </button>

                            <button
                                type="button"
                                className="preview-action-btn preview-action-danger"
                                onClick={handleRemoveFromList}
                            >
                                REMOVE FROM LIST
                            </button>
                        </div>

                        {reviewOpen && (
                            <div className="preview-review-box">
                                <h3 className="panel-heading">
                                    ARCHIVE REVIEW FOR {displayMovie.title}
                                </h3>

                                {!currentUser ? (
                                    <div className="preview-signin-notice">
                                        <p>
                                            Sign in to post your review to the MovieVault archive.
                                        </p>
                                        {onOpenAccount && (
                                            <button
                                                type="button"
                                                className="vault-btn"
                                                onClick={onOpenAccount}
                                            >
                                                SIGN IN
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <form
                                        className="preview-review-form"
                                        onSubmit={handleSubmitReview}
                                    >
                                        <label className="preview-field">
                                            <span className="plaque-label">RATING</span>
                                            <select
                                                value={rating}
                                                onChange={(e) => setRating(e.target.value)}
                                            >
                                                <option value="5">5 / 5 — Masterpiece</option>
                                                <option value="4">4 / 5 — Acclaimed</option>
                                                <option value="3">3 / 5 — Notable</option>
                                                <option value="2">2 / 5 — Flawed</option>
                                                <option value="1">1 / 5 — Skip</option>
                                            </select>
                                        </label>

                                        <label className="preview-field">
                                            <span className="plaque-label">YOUR NOTES</span>
                                            <textarea
                                                rows={4}
                                                value={reviewText}
                                                onChange={(e) => setReviewText(e.target.value)}
                                                placeholder={`Share your critique of ${displayMovie.title}...`}
                                                required
                                            />
                                        </label>

                                        <div className="preview-review-actions">
                                            <button
                                                type="submit"
                                                className="vault-btn"
                                                disabled={reviewBusy}
                                            >
                                                {reviewBusy ? "ARCHIVING…" : "POST REVIEW"}
                                            </button>
                                            <button
                                                type="button"
                                                className="preview-cancel-btn"
                                                onClick={() => setReviewOpen(false)}
                                            >
                                                CANCEL
                                            </button>
                                        </div>
                                    </form>
                                )}

                                {reviewError && (
                                    <p className="preview-feedback is-error" role="alert">
                                        {reviewError}
                                    </p>
                                )}
                                {reviewMessage && (
                                    <p className="preview-feedback is-success" role="status">
                                        {reviewMessage}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </section>
        </div>
    );
}