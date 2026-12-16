import { supabase } from "./supabaseClient.js";

const reviewColumns =
  "id, user_id, movie_id, movie_title, username, rating, review_text, created_at";

function mapReview(review) {
  return {
    id: review.id,
    userId: review.user_id,
    movieId: review.movie_id,
    movieTitle: review.movie_title,
    author: review.username,
    rating: review.rating,
    text: review.review_text,
    createdAt: review.created_at,
  };
}

export async function loadMovieVaultReviews(movieId) {
  if (!supabase) {
    throw new Error("MovieVault reviews are not configured.");
  }

  const { data, error } = await supabase
    .from("reviews")
    .select(reviewColumns)
    .eq("movie_id", movieId)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data.map(mapReview);
}

export async function loadRecentMovieVaultReviews() {
  if (!supabase) {
    throw new Error("MovieVault reviews are not configured.");
  }

  const { data, error } = await supabase
    .from("reviews")
    .select(reviewColumns)
    .order("created_at", { ascending: false })
    .limit(6);

  if (error) throw error;
  return data.map(mapReview);
}

export async function addMovieVaultReview({
  movieId,
  movieTitle,
  rating,
  text,
}) {
  if (!supabase) {
    throw new Error("MovieVault reviews are not configured.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Sign in to post a review.");
  }

  const username = user.user_metadata?.username?.trim();

  if (!/^[A-Za-z0-9_]{3,24}$/.test(username || "")) {
    throw new Error("Set a username in your account before posting.");
  }

  const { error } = await supabase.from("reviews").insert({
    user_id: user.id,
    movie_id: movieId,
    movie_title: movieTitle,
    username,
    rating,
    review_text: text.trim(),
  });

  if (error) throw error;
}

export async function deleteMovieVaultReview(reviewId) {
  if (!supabase) {
    throw new Error("MovieVault reviews are not configured.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Sign in to delete your review.");
  }

  const { data, error } = await supabase
    .from("reviews")
    .delete()
    .eq("id", reviewId)
    .eq("user_id", user.id)
    .select("id");

  if (error) throw error;
  if (!data?.length) {
    throw new Error("Review was not found or could not be deleted.");
  }
}
