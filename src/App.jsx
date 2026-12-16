import { useEffect, useRef, useState } from "react";
import { Link, Route, Routes, useLocation } from "react-router-dom";
import useSavedReviews from "./useSavedReviews.js";
import useMovieLists from "./useMovieLists.js";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";
import ListsPage from "./ListsPage.jsx";
import MovieSearch from "./MovieSearch.jsx";
import AccountMenu from "./AccountMenu.jsx";
import useUserPreferences from "./useUserPreferences.js";

export default function App() {
    const { reviews, addReview, saveFailed } = useSavedReviews();
    const {
        lists,
        createList,
        renameList,
        toggleMovieInList,
        deleteList,
        reorderLists,
        moveMovieInLists,
    } = useMovieLists();
    const {
        preferences,
        togglePlatform,
        setMaxAgeRating,
        setHideUnrated,
    } = useUserPreferences();
    const location = useLocation();
    const isListsPage = location.pathname === "/lists";
    const [searchOpen, setSearchOpen] = useState(false);
    const [createListOpen, setCreateListOpen] = useState(false);
    const [accountOpen, setAccountOpen] = useState(false);
    const [newListName, setNewListName] = useState("");
    const createInputRef = useRef(null);


    useEffect(() => {
        setSearchOpen(false);
        setCreateListOpen(false);
    }, [location.pathname]);

    useEffect(() => {
        if (createListOpen) {
            createInputRef.current?.focus();
        }
    }, [createListOpen]);

    function closeDrawers() {
        setSearchOpen(false);
        setCreateListOpen(false);
    }

    function handleCreateListSubmit(e) {
        e.preventDefault();
        const trimmed = newListName.trim();
        if (!trimmed) return;
        createList(trimmed);
        setNewListName("");
        setCreateListOpen(false);
    }

    return (
        <>
            <header className="site-header">
                <nav className="louvre-nav" aria-label="Main navigation">
                    <div className="nav-left">
                        {isListsPage ? (
                            <button
                                type="button"
                                className={`nav-action ${createListOpen ? "is-active" : ""}`}
                                onClick={() => {
                                    setCreateListOpen((prev) => !prev);
                                    setAccountOpen(false);
                                }}
                                aria-expanded={createListOpen}
                                aria-controls="create-list-drawer"
                            >
                                CREATE LIST
                            </button>
                        ) : (
                            <button
                                type="button"
                                className={`nav-action ${searchOpen ? "is-active" : ""}`}
                                onClick={() => {
                                    setSearchOpen((prev) => !prev);
                                    setAccountOpen(false);
                                }}
                                aria-expanded={searchOpen}
                                aria-controls="global-search-drawer"
                            >
                                SEARCH
                            </button>
                        )}
                    </div>

                    <Link className="nav-brand" to="/" onClick={closeDrawers}>
                        MOVIE VAULT
                    </Link>

                    <div className="nav-right">
                        <AccountMenu
                            open={accountOpen}
                            onOpenChange={(nextOpen) => {
                                setAccountOpen(nextOpen);
                                if (nextOpen) closeDrawers();
                            }}
                            preferences={preferences}
                            onTogglePlatform={togglePlatform}
                            onChangeMaxRating={setMaxAgeRating}
                            onChangeHideUnrated={setHideUnrated}
                        />
                        <Link className="nav-action" to="/lists" onClick={closeDrawers}>
                            MY LIST
                        </Link>
                    </div>
                </nav>

                {!isListsPage && searchOpen && (
                    <MovieSearch
                        onClose={() => setSearchOpen(false)}
                        preferences={preferences}
                    />
                )}

                {isListsPage && createListOpen && (
                    <div id="create-list-drawer" className="search-drawer">
                        <form
                            className="search-drawer-inner"
                            onSubmit={handleCreateListSubmit}
                        >
                            <input
                                ref={createInputRef}
                                className="drawer-search-input"
                                type="text"
                                value={newListName}
                                onChange={(e) => setNewListName(e.target.value)}
                                placeholder="ENTER NEW LIST NAME"
                                aria-label="Enter new list name"
                            />
                            <button type="submit" className="vault-btn">
                                CREATE
                            </button>
                            <button
                                type="button"
                                className="drawer-close-btn"
                                onClick={() => setCreateListOpen(false)}
                                aria-label="Close create list bar"
                            >
                                &times;
                            </button>
                        </form>
                    </div>
                )}
            </header>

            <main>
                <Routes>
                    <Route
                        path="/"
                        element={
                            <HomePage
                                reviews={reviews}
                                addReview={addReview}
                                saveFailed={saveFailed}
                                preferences={preferences}
                            />
                        }
                    />
                    <Route
                        path="/movies/:movieId"
                        element={
                            <MovieDetailPage
                                lists={lists}
                                createList={createList}
                                toggleMovieInList={toggleMovieInList}
                                reviews={reviews}
                            />
                        }
                    />
                    <Route
                        path="/lists"
                        element={
                            <ListsPage
                                lists={lists}
                                createList={createList}
                                renameList={renameList}
                                toggleMovieInList={toggleMovieInList}
                                deleteList={deleteList}
                                reorderLists={reorderLists}
                                moveMovieInLists={moveMovieInLists}
                                reviews={reviews}
                                preferences={preferences}
                                onOpenAccount={() => setAccountOpen(true)}
                            />
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <div className="container page-content">
                                <p>Page not found.</p>
                            </div>
                        }
                    />
                </Routes>
            </main>
        </>
    );
}