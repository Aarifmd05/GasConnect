
import { useEffect, useState } from 'react';
import { Star, MessageSquare, RefreshCw } from 'lucide-react';
import './Reviews.css';

const API_URL = 'http://localhost:3006/api';

function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReviews = async () => {
    try {
      setLoading(true);
      setError('');

      const user = JSON.parse(sessionStorage.getItem('user') || '{}');
      const technicianId = user._id || user.id;
      const token = sessionStorage.getItem('token');

      if (!technicianId) {
        throw new Error('Technician information not found.');
      }

      const response = await fetch(
        `${API_URL}/reviews/technician/${technicianId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (!response.ok) {
        throw new Error('Unable to load customer reviews.');
      }

      const data = await response.json();

      setReviews(
        Array.isArray(data)
          ? data
          : data.reviews || data.data || []
      );
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, []);

  const averageRating = reviews.length
    ? (
        reviews.reduce((total, review) => total + review.rating, 0) /
        reviews.length
      ).toFixed(1)
    : '0.0';

  return (
    <div className="technician-reviews">
      <div className="reviews-heading">
        <div>
          <h2>Customer Reviews</h2>
          <p>See what your customers say about your service.</p>
        </div>

        <button
          className="reviews-refresh"
          onClick={fetchReviews}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="reviews-summary">
        <div className="reviews-summary-rating">
          <Star size={25} fill="currentColor" />
          <h2>{averageRating}</h2>
          <p>Average Rating</p>
        </div>

        <div className="reviews-summary-total">
          <MessageSquare size={25} />
          <h2>{reviews.length}</h2>
          <p>Total Reviews</p>
        </div>
      </div>

      {loading ? (
        <div className="reviews-message">Loading reviews...</div>
      ) : error ? (
        <div className="reviews-error">
          <p>{error}</p>
          <button onClick={fetchReviews}>Try Again</button>
        </div>
      ) : reviews.length === 0 ? (
        <div className="reviews-empty">
          <MessageSquare size={35} />
          <h3>No Reviews Yet</h3>
          <p>Customer feedback will appear here after they review your completed work.</p>
        </div>
      ) : (
        <div className="reviews-list">
          {reviews.map(review => (
            <div className="review-card" key={review._id}>
              <div className="review-card-header">
                <div>
                  <h3>{review.customer?.name || 'Customer'}</h3>
                  <p>
                    {review.createdAt
                      ? new Date(review.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric'
                        })
                      : 'Date unavailable'}
                  </p>
                </div>

                <div className="review-rating">
                  <Star size={17} fill="currentColor" />
                  <span>{review.rating}/5</span>
                </div>
              </div>

              <p className="review-comment">
                {review.comment || 'No written feedback provided.'}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Reviews;
