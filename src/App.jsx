import { useState } from "react";
import { Link, Route, Routes } from "react-router-dom";
import useMovieLists from "./useMovieLists.js";
import AccountMenu from "./AccountMenu.jsx";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";
import ListsPage from "./ListsPage.jsx";

export default function App() {
  const [accountOpen, setAccountOpen] = useState(false);
  const { lists, createList, toggleMovieInList, deleteList } = useMovieLists();

  return (
    <>
      <nav>
        <div className="container nav-content">
          <div className="nav-links">
            <Link to="/">Main Page</Link>
            <Link to="/lists">My Lists</Link>
          </div>
          <AccountMenu open={accountOpen} onOpenChange={setAccountOpen} />
        </div>
      </nav>

      <main className="container">
        <Routes>
          <Route
            path="/"
            element={
              <HomePage />
            }
          />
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
              <ListsPage
                lists={lists}
                createList={createList}
                toggleMovieInList={toggleMovieInList}
                deleteList={deleteList}
              />
            }
          />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
