import { Link, Route, Routes } from "react-router-dom";
import useSavedReviews from "./useSavedReviews.js";
import useMovieLists from "./useMovieLists.js";
import HomePage from "./HomePage.jsx";
import MovieDetailPage from "./MovieDetailPage.jsx";
import ListsPage from "./ListsPage.jsx";

export default function App() {
    const { reviews, addReview, saveFailed } = useSavedReviews();
    const { lists, createList, toggleMovieInList, deleteList } = useMovieLists();

    return (
        <>
            <nav>
                <div className="container nav-content">
                    <Link to="/">Main Page</Link>
                    <Link to="/lists">My Lists</Link>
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
                    <Route
                        path="/movies/:movieId"
                        element={
                            <MovieDetailPage
                                lists={lists}
                                createList={createList}
                                toggleMovieInList={toggleMovieInList}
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