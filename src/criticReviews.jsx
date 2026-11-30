export default function CriticReviews({ reviews }) {
  return (
    <section className="critic-reviews">
      <h2 className="label-box">Critic reviews</h2>

      {reviews.length === 0 ? (
        <p>No critic review links for this movie yet.</p>
      ) : (
        <ul>
          {reviews.map((review) => (
            <li key={review.url}>
              <a href={review.url}>
                {review.movieTitle} review by {review.author}
              </a>
              {" · RogerEbert.com"}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
