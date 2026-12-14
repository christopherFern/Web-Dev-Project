import { supabase } from "./supabaseClient.js";

export async function loadMovieVaultReviews(movieId) {
  if (!supabase) {
    throw new Error("MovieVault reviews are not configured.");
  }

  const { data, error } = await supabase
    .from("reviews")
    .select("id, movie_id, movie_title, rating, review_text, created_at")
    .eq("movie_id", movieId)
    .order("created_at", { ascending: false });

  if (error) throw error;

  // match the fields ReviewCard already uses
  return data.map((review) => ({
    id: review.id,
    movieId: review.movie_id,
    tmdbId: review.movie_id,
    movieTitle: review.movie_title,
    author: "MovieVault member",
    rating: review.rating,
    text: review.review_text,
  }));
}