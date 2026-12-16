import { useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import useSavedReviews from "./useSavedReviews.js";
import useMovieLists from "./useMovieLists.js";
import AccountMenu from "./AccountMenu.jsx";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";
import ListsPage from "./ListsPage.jsx";
import MovieSearch from "./MovieSearch.jsx";

export default function App() {
    const { reviews, addReview, saveFailed } = useSavedReviews();
    const { lists, createList, toggleMovieInList, deleteList } = useMovieLists();
    const [searchOpen, setSearchOpen] = useState(false);
    const [accountOpen, setAccountOpen] = useState(false);

    function closeSearch() {
        setSearchOpen(false);
    }

    return (
        <>
            <header className="site-header">
                <nav className="louvre-nav" aria-label="Main navigation">
                    <div className="nav-left">
                        <button
                            type="button"
                            className={`nav-action ${searchOpen ? "is-active" : ""}`}
                            onClick={() => setSearchOpen((prev) => !prev)}
                            aria-expanded={searchOpen}
                            aria-controls="global-search-drawer"
                        >
                            SEARCH
                        </button>
                    </div>

                    <Link className="nav-brand" to="/" onClick={closeSearch}>
                        MOVIE VAULT
                    </Link>

                    <div className="nav-right">
                        <Link className="nav-action" to="/lists" onClick={closeSearch}>
                            MY LIST
                        </Link>
                        <AccountMenu open={accountOpen} onOpenChange={setAccountOpen} />
                    </div>
                </nav>

                {searchOpen && <MovieSearch onClose={closeSearch} />}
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
                                onRequestSignIn={() => setAccountOpen(true)}
                            />
                        }
                    />
                    <Route
                        path="/lists"
                        element={
                            <div className="container page-content">
                                <ListsPage
                                    lists={lists}
                                    createList={createList}
                                    toggleMovieInList={toggleMovieInList}
                                    deleteList={deleteList}
                                />
                            </div>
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