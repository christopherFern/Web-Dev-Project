import { useState } from "react";
import ReviewCard from "./ReviewCard.jsx";

export default function ReviewSection({ title, reviews = [] }) {
    const [activeReviewId, setActiveReviewId] = useState(null);

    const activeReview = reviews.find((review) => review.id === activeReviewId);

    function handleToggleReview(reviewId) {
        setActiveReviewId((prev) => (prev === reviewId ? null : reviewId));
    }

    return (
        <div className="review-section-wrapper">
            <section>
                <h2 className="label-box">{title}</h2>

                <div className="content-area review-scroll-area">
                    {reviews.map((review) => (
                        <ReviewCard
                            key={review.id}
                            review={review}
                            isExpanded={activeReviewId === review.id}
                            onToggle={() => handleToggleReview(review.id)}
                        />
                    ))}
                </div>
            </section>

            {activeReview && (
                <div
                    className="review-reader-panel"
                    role="region"
                    aria-label={`Review by ${activeReview.author}`}
                >
                    <div className="review-reader-header">
                        <div>
                            <h3 className="review-reader-title">
                                {activeReview.movieTitle}
                            </h3>
                            <p className="review-reader-meta">
                                <span>By {activeReview.author}</span>
                                {activeReview.rating != null && (
                                    <span> · Rating: {activeReview.rating}/5</span>
                                )}
                            </p>
                        </div>

                        <button
                            type="button"
                            className="vault-btn"
                            onClick={() => setActiveReviewId(null)}
                        >
                            Hide Review
                        </button>
                    </div>

                    <p className="review-reader-body">{activeReview.text}</p>
                </div>
            )}
        </div>
    );
}