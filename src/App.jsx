import { Link, Route, Routes } from "react-router-dom";
import useSavedReviews from "./useSavedReviews.js";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";


export default function App() {
  const { reviews, addReview, saveFailed } = useSavedReviews();

  return (
    <>
      <nav>
        <div className="container nav-content">
          <Link to="/">Main Page</Link>
          <a href="list.html">My Lists</a>
        </div>
      </nav>

      <main className="container">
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
          <Route path="/movies/:movieId" element={<MovieDetailPage/>} />
          <Route path="*" element={<p>Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}