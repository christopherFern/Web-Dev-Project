import { useState } from "react";
import { Link } from "react-router-dom";

const SPINE_COLORS = [
    "spine-green",
    "spine-orange",
    "spine-blue",
    "spine-pink",
    "spine-black",
    "spine-red",
];

export default function ListsPage({
                                      lists,
                                      createList,
                                      toggleMovieInList,
                                      deleteList,
                                  }) {
    const [newListName, setNewListName] = useState("");
    const [filterText, setFilterText] = useState("");

    function handleCreate(e) {
        e.preventDefault();
        if (!newListName.trim()) return;
        createList(newListName);
        setNewListName("");
    }

    const query = filterText.trim().toLowerCase();

    return (
        <>
            <header className="hero">
                <h1>My Movie Lists</h1>
            </header>

            <div className="list-toolbar">
                <form className="new-list-form" onSubmit={handleCreate}>
                    <input
                        type="text"
                        className="search-input"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        placeholder="New list name (e.g. Horror Night)..."
                        aria-label="New list name"
                    />
                    <button type="submit" className="btn-primary">
                        Create List
                    </button>
                </form>

                <input
                    type="search"
                    className="search-bar"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Filter shelves..."
                    aria-label="Filter movies in your lists"
                />
            </div>

            {lists.length === 0 && (
                <p className="muted-text">
                    No lists yet. Create your first shelf above.
                </p>
            )}

            {lists.map((list) => {
                const visibleMovies = query
                    ? list.movies.filter((m) => m.title.toLowerCase().includes(query))
                    : list.movies;

                return (
                    <section key={list.id} className="shelf-section">
                        <div className="shelf-header">
                            <h2 className="shelf-title">{list.name}</h2>
                            <button
                                type="button"
                                className="btn-subtle"
                                onClick={() => deleteList(list.id)}
                            >
                                Delete list
                            </button>
                        </div>

                        <div className="dvd-row">
                            {visibleMovies.length === 0 ? (
                                <div className="dvd-spine spine-empty" aria-hidden="true" />
                            ) : (
                                visibleMovies.map((movie, index) => {
                                    const colorClass = SPINE_COLORS[index % SPINE_COLORS.length];
                                    return (
                                        <div key={movie.id} className="dvd-spine-wrapper">
                                            <Link
                                                to={`/movies/${movie.id}`}
                                                className={`dvd-spine ${colorClass}`}
                                                title={movie.title}
                                            >
                                                {movie.title}
                                            </Link>
                                            <button
                                                type="button"
                                                className="spine-remove"
                                                aria-label={`Remove ${movie.title} from ${list.name}`}
                                                onClick={() => toggleMovieInList(list.id, movie)}
                                            >
                                                &times;
                                            </button>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </section>
                );
            })}
        </>
    );
}