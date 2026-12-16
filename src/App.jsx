import { useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import useMovieLists from "./useMovieLists.js";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";
import ListsPage from "./ListsPage.jsx";
import MovieSearch from "./MovieSearch.jsx";
import AccountMenu from "./AccountMenu.jsx";
import useUserPreferences from "./useUserPreferences.js";

export default function App() {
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
          <Route path="/" element={<HomePage />} />
          <Route
            path="/movies/:movieId"
            element={
              <MovieDetailPage
                lists={lists}
                createList={createList}
                toggleMovieInList={toggleMovieInList}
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
