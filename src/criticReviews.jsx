export default function CriticReviews({ reviews }) {
  if (reviews.length === 0) return null;

  return (
    <section className="mv-community" aria-labelledby="critic-reviews-title">
      <header className="mv-community-header">
        <div>
          <p className="mv-eyebrow">FROM THE CRITICS</p>
          <h2 id="critic-reviews-title">Selected critic reviews</h2>
          <p className="mv-muted">
            A few reviews we selected from RogerEbert.com.
          </p>
        </div>
      </header>

      <ul className="mv-critic-list">
        {reviews.map((review) => (
          <li key={review.url} className="mv-member-review">
            <h3>{review.movieTitle}</h3>
            <p className="mv-muted">Review by {review.author}</p>
            <a href={review.url} target="_blank" rel="noopener noreferrer">
              Read on RogerEbert.com ↗
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
