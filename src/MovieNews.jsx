import { useEffect, useState } from "react";

const NEWS_FEEDS = [
    {
        id: "thr",
        name: "The Hollywood Reporter",
        url: "https://www.hollywoodreporter.com/c/movies/movie-news/feed/",
    },
    {
        id: "variety",
        name: "Variety",
        url: "https://variety.com/v/film/feed/",
    },
    {
        id: "deadline",
        name: "Deadline",
        url: "https://deadline.com/v/film/feed/",
    },
];

const CACHE_KEY = "movievault-industry-news-v1";
const CACHE_TTL_MS = 10 * 60 * 1000;

function stripHtml(html) {
    if (!html) return "";
    const doc = new DOMParser().parseFromString(html, "text/html");
    return (doc.body.textContent || "")
        .replace(/\s+/g, " ")
        .replace(/\[\.\.\.\]|\[…\]/g, "…")
        .trim();
}

function truncateText(text, maxLength = 210) {
    if (!text || text.length <= maxLength) return text;
    const sliced = text.slice(0, maxLength);
    const lastSpace = sliced.lastIndexOf(" ");
    return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
}

function parseRssDate(pubDate) {
    if (!pubDate) return 0;
    const normalized = pubDate.includes("T")
        ? pubDate
        : `${pubDate.replace(" ", "T")}Z`;
    const parsed = Date.parse(normalized);
    return Number.isNaN(parsed) ? Date.parse(pubDate) || 0 : parsed;
}

function formatDateline(timestamp) {
    if (!timestamp) return "Recent Dispatch";
    return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
    }).format(new Date(timestamp));
}

function classifyArticle(title, categories = []) {
    const haystack = `${title} ${categories.join(" ")}`.toLowerCase();
    if (/trailer|teaser|first look|clip/.test(haystack)) return "Trailer";
    if (/box office|gross|opening|weekend|million|billion/.test(haystack))
        return "Box Office";
    if (/cast|joins|stars|boards|tapped|attached/.test(haystack))
        return "Casting";
    if (
        /greenlit|in the works|sequel|reboot|remake|direct|filming|production|release date/.test(
            haystack,
        )
    ) {
        return "In Development";
    }
    if (/oscar|award|festival|cannes|sundance|tiff|venice/.test(haystack)) {
        return "Awards & Festivals";
    }
    return "Industry Wire";
}

function isSafeHttpUrl(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url);
}

export default function MovieNews() {
    const [articles, setArticles] = useState([]);
    const [activeSource, setActiveSource] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadNews() {
            try {
                const cachedRaw = sessionStorage.getItem(CACHE_KEY);
                if (cachedRaw) {
                    const cached = JSON.parse(cachedRaw);
                    if (
                        Array.isArray(cached.articles) &&
                        cached.articles.length > 0 &&
                        Date.now() - cached.savedAt < CACHE_TTL_MS
                    ) {
                        setArticles(cached.articles);
                        setLoading(false);
                        return;
                    }
                }
            } catch {
            }

            try {
                setLoading(true);
                setError("");

                const settled = await Promise.allSettled(
                    NEWS_FEEDS.map(async (feed) => {
                        const endpoint = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(
                            feed.url,
                        )}`;
                        const response = await fetch(endpoint, {
                            signal: controller.signal,
                        });
                        if (!response.ok) {
                            throw new Error(`${feed.name} feed failed (${response.status})`);
                        }
                        const data = await response.json();
                        if (data.status !== "ok" || !Array.isArray(data.items)) {
                            throw new Error(`${feed.name} returned an unexpected format`);
                        }

                        return data.items
                            .filter((item) => isSafeHttpUrl(item.link))
                            .slice(0, 6)
                            .map((item) => {
                                const title = stripHtml(item.title);
                                const summary = truncateText(stripHtml(item.description), 220);
                                const timestamp = parseRssDate(item.pubDate);
                                const image =
                                    (isSafeHttpUrl(item.thumbnail) && item.thumbnail) ||
                                    (isSafeHttpUrl(item.enclosure?.link) && item.enclosure.link) ||
                                    "";

                                return {
                                    id: `${feed.id}-${item.guid || item.link}`,
                                    sourceId: feed.id,
                                    sourceName: feed.name,
                                    title,
                                    summary,
                                    link: item.link,
                                    author: stripHtml(item.author) || feed.name,
                                    timestamp,
                                    dateLabel: formatDateline(timestamp),
                                    tag: classifyArticle(title, item.categories),
                                    image,
                                };
                            });
                    }),
                );

                const combined = settled
                    .filter((result) => result.status === "fulfilled")
                    .flatMap((result) => result.value)
                    .sort((a, b) => b.timestamp - a.timestamp);

                if (combined.length === 0) {
                    throw new Error("Could not load film industry dispatches right now.");
                }

                if (!controller.signal.aborted) {
                    setArticles(combined);
                    try {
                        sessionStorage.setItem(
                            CACHE_KEY,
                            JSON.stringify({ savedAt: Date.now(), articles: combined }),
                        );
                    } catch {
                    }
                }
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(err.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadNews();
        return () => controller.abort();
    }, []);

    const filteredArticles =
        activeSource === "all"
            ? articles
            : articles.filter((article) => article.sourceId === activeSource);

    const leadStory = filteredArticles[0] || null;
    const sideWire = filteredArticles.slice(1, 4);
    const lowerColumns = filteredArticles.slice(4, 7);

    const todayEdition = new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
    }).format(new Date());

    return (
        <section className="gazette-section" aria-labelledby="news-heading">
            <div className="gazette-plaque-header">
                <h2 id="news-heading">LATEST MOVIE NEWS &amp; UPDATES</h2>
            </div>

            <div className="gazette-sheet">
                <header className="gazette-masthead">
                    <div className="gazette-edition-bar">
                        <span>ARCHIVE EDITION · FILM WIRE</span>
                        <span>{todayEdition.toUpperCase()}</span>
                        <span>NO. {new Date().getFullYear()}</span>
                    </div>

                    <h3 className="gazette-title">THE MOVIE VAULT GAZETTE</h3>

                    <div
                        className="gazette-filter-bar"
                        role="group"
                        aria-label="Filter news by publication"
                    >
                        <button
                            type="button"
                            className={`gazette-filter-btn ${activeSource === "all" ? "is-active" : ""}`}
                            onClick={() => setActiveSource("all")}
                        >
                            All Dispatches
                        </button>
                        {NEWS_FEEDS.map((feed) => (
                            <button
                                key={feed.id}
                                type="button"
                                className={`gazette-filter-btn ${activeSource === feed.id ? "is-active" : ""}`}
                                onClick={() => setActiveSource(feed.id)}
                            >
                                {feed.name}
                            </button>
                        ))}
                    </div>
                </header>

                {loading && (
                    <p className="gazette-status" role="status">
                        Setting type for today&apos;s film dispatches…
                    </p>
                )}

                {error && (
                    <p className="gazette-status" role="alert">
                        {error}
                    </p>
                )}

                {!loading && !error && leadStory && (
                    <>
                        <div className="gazette-top-fold">
                            <article className="gazette-lead">
                                <div className="gazette-kicker">
                                    <span className="gazette-stamp">{leadStory.tag}</span>
                                    <span>
                    {leadStory.sourceName} · {leadStory.dateLabel}
                  </span>
                                </div>

                                <h4 className="gazette-lead-headline">
                                    <a
                                        href={leadStory.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        {leadStory.title}
                                    </a>
                                </h4>

                                {leadStory.image && (
                                    <a
                                        className="gazette-photo-frame"
                                        href={leadStory.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        tabIndex={-1}
                                    >
                                        <img src={leadStory.image} alt="" loading="lazy" />
                                    </a>
                                )}

                                {leadStory.summary && (
                                    <p className="gazette-lead-copy">{leadStory.summary}</p>
                                )}

                                <a
                                    className="gazette-read-more"
                                    href={leadStory.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    READ FULL DISPATCH &#8599;
                                </a>
                            </article>

                            <div className="gazette-side-wire">
                                <h4 className="gazette-column-heading">LATEST ON THE WIRE</h4>
                                {sideWire.map((story) => (
                                    <article className="gazette-wire-item" key={story.id}>
                                        <div className="gazette-kicker">
                                            <span className="gazette-stamp">{story.tag}</span>
                                            <span>{story.sourceName}</span>
                                        </div>
                                        <h5 className="gazette-wire-headline">
                                            <a
                                                href={story.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                {story.title}
                                            </a>
                                        </h5>
                                        <p className="gazette-byline">{story.dateLabel}</p>
                                    </article>
                                ))}
                            </div>
                        </div>

                        {lowerColumns.length > 0 && (
                            <div className="gazette-lower-fold">
                                {lowerColumns.map((story) => (
                                    <article className="gazette-column-card" key={story.id}>
                                        <div className="gazette-kicker">
                                            <span className="gazette-stamp">{story.tag}</span>
                                            <span>{story.sourceName}</span>
                                        </div>
                                        <h5 className="gazette-column-headline">
                                            <a
                                                href={story.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                {story.title}
                                            </a>
                                        </h5>
                                        {story.summary && (
                                            <p className="gazette-column-copy">
                                                {truncateText(story.summary, 130)}
                                            </p>
                                        )}
                                        <p className="gazette-byline">{story.dateLabel}</p>
                                    </article>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </section>
    );
}