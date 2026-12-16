import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient.js";

const STORAGE_KEY = "movievault-user-preferences-v1";

export const STREAMING_PLATFORMS = [
    { id: "netflix", label: "Netflix", match: ["netflix"] },
    { id: "prime", label: "Prime Video", match: ["amazon", "prime video"] },
    { id: "disney", label: "Disney+", match: ["disney"] },
    { id: "crave", label: "Crave", match: ["crave"] },
    { id: "apple", label: "Apple TV", match: ["apple tv"] },
    { id: "paramount", label: "Paramount+", match: ["paramount"] },
    { id: "tubi", label: "Tubi", match: ["tubi"] },
    { id: "cbc", label: "CBC Gem", match: ["cbc gem"] },
    { id: "plex", label: "Plex", match: ["plex"] },
    { id: "mubi", label: "MUBI", match: ["mubi"] },
];

export const AGE_RATING_OPTIONS = [
    { value: "all", label: "All Ratings (No Filter)" },
    { value: "G", label: "G Only" },
    { value: "PG", label: "PG & Under" },
    { value: "PG-13", label: "PG-13 / 14A & Under" },
    { value: "R", label: "R / 18A & Under" },
];

const DEFAULT_PREFERENCES = {
    streamingPlatforms: [],
    maxAgeRating: "all",
    hideUnrated: false,
};

const RATING_RANK = {
    G: 1,
    U: 1,
    "TV-G": 1,
    "TV-Y": 1,
    "TV-Y7": 1,
    PG: 2,
    GP: 2,
    "7+": 2,
    "TV-PG": 2,
    "PG-13": 3,
    "PG13": 3,
    "14A": 3,
    "13+": 3,
    "12A": 3,
    "12": 3,
    M: 3,
    "TV-14": 3,
    R: 4,
    "18A": 4,
    "16+": 4,
    "15": 4,
    "MA-15+": 4,
    "TV-MA": 4,
    "NC-17": 5,
    "18+": 5,
    "18": 5,
    X: 5,
    A: 5,
};

function sanitizePreferences(raw) {
    if (!raw || typeof raw !== "object") return DEFAULT_PREFERENCES;
    const validPlatformIds = new Set(STREAMING_PLATFORMS.map((p) => p.id));
    const validRatings = new Set(AGE_RATING_OPTIONS.map((r) => r.value));

    return {
        streamingPlatforms: Array.isArray(raw.streamingPlatforms)
            ? raw.streamingPlatforms.filter((id) => validPlatformIds.has(id))
            : [],
        maxAgeRating: validRatings.has(raw.maxAgeRating)
            ? raw.maxAgeRating
            : "all",
        hideUnrated: Boolean(raw.hideUnrated),
    };
}

function loadLocalPreferences() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? sanitizePreferences(JSON.parse(raw)) : DEFAULT_PREFERENCES;
    } catch {
        return DEFAULT_PREFERENCES;
    }
}

export function isCertificationAllowed(
    certification,
    maxAgeRating,
    hideUnrated = false,
) {
    if (!maxAgeRating || maxAgeRating === "all") return true;

    const limitRank = RATING_RANK[maxAgeRating];
    if (!limitRank) return true;

    const normalized = (certification || "").trim().toUpperCase();
    if (!normalized || normalized === "NR" || normalized === "UNRATED") {
        return !hideUnrated;
    }

    const movieRank = RATING_RANK[normalized];
    if (!movieRank) return !hideUnrated;

    return movieRank <= limitRank;
}

export function getMatchingUserPlatforms(
    movieDetail,
    selectedPlatformIds = [],
    region = "CA",
) {
    if (!movieDetail || selectedPlatformIds.length === 0) return [];

    const providerResults = movieDetail["watch/providers"]?.results || {};
    const watchData = providerResults[region] || providerResults.US || null;
    if (!watchData) return [];

    const availableProviders = [
        ...(watchData.flatrate || []),
        ...(watchData.free || []),
        ...(watchData.ads || []),
    ];

    const matched = [];
    const seenIds = new Set();

    for (const platformId of selectedPlatformIds) {
        const platform = STREAMING_PLATFORMS.find((p) => p.id === platformId);
        if (!platform) continue;

        const hit = availableProviders.find((provider) => {
            const name = (provider.provider_name || "").toLowerCase();
            return platform.match.some((keyword) => name.includes(keyword));
        });

        if (hit && !seenIds.has(platform.id)) {
            seenIds.add(platform.id);
            matched.push({
                id: platform.id,
                label: platform.label,
                logoPath: hit.logo_path || "",
            });
        }
    }

    return matched;
}

export default function useUserPreferences() {
    const [preferences, setPreferences] = useState(loadLocalPreferences);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
        } catch {
        }
    }, [preferences]);

    useEffect(() => {
        if (!supabase) return;
        let active = true;

        const applyUserPrefs = (user) => {
            const saved = user?.user_metadata?.vault_preferences;
            if (active && saved) {
                setPreferences(sanitizePreferences(saved));
            }
        };

        supabase.auth.getSession().then(({ data }) => {
            applyUserPrefs(data.session?.user);
        });

        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
            applyUserPrefs(session?.user);
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    function syncToSupabase(nextPrefs) {
        if (!supabase) return;
        supabase.auth.getSession().then(({ data }) => {
            if (data.session?.user) {
                supabase.auth
                    .updateUser({ data: { vault_preferences: nextPrefs } })
                    .catch(() => {
                    });
            }
        });
    }

    function updatePreferences(updater) {
        setPreferences((prev) => {
            const next = sanitizePreferences(updater(prev));
            syncToSupabase(next);
            return next;
        });
    }

    function togglePlatform(platformId) {
        updatePreferences((prev) => {
            const exists = prev.streamingPlatforms.includes(platformId);
            return {
                ...prev,
                streamingPlatforms: exists
                    ? prev.streamingPlatforms.filter((id) => id !== platformId)
                    : [...prev.streamingPlatforms, platformId],
            };
        });
    }

    function setMaxAgeRating(maxAgeRating) {
        updatePreferences((prev) => ({ ...prev, maxAgeRating }));
    }

    function setHideUnrated(hideUnrated) {
        updatePreferences((prev) => ({ ...prev, hideUnrated }));
    }

    return {
        preferences,
        togglePlatform,
        setMaxAgeRating,
        setHideUnrated,
    };
}