import { useState } from 'react';
import { Star } from 'lucide-react';
import type { ReviewItem } from '../types';

interface ReviewsViewProps {
  reviews: ReviewItem[];
  averageRating: number;
  totalReviews: number;
  onReplyReview: (id: string, reply: string) => void;
}

export function ReviewsView({
  reviews,
  averageRating,
  totalReviews,
  onReplyReview,
}: ReviewsViewProps) {
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  function submitReply(id: string) {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onReplyReview(id, trimmed);
    setReplyText('');
    setReplyingId(null);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Rating Summary */}
      <section className="bg-surface border border-outline-variant rounded-lg p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4 flex flex-col gap-1 border-b md:border-b-0 md:border-r border-outline-variant pb-4 md:pb-0 md:pr-6">
          <span className="font-label text-label-md text-on-surface-variant">
            Overall Family Rating
          </span>
          <div className="flex items-baseline gap-2">
            <span className="font-headline text-display-lg text-on-surface tabular-nums">
              {averageRating.toFixed(1)}
            </span>
            <span className="font-headline text-headline-sm text-primary">★</span>
          </div>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            Based on {totalReviews} verified family reviews
          </p>
        </div>

        <div className="md:col-span-8 flex flex-col gap-2">
          {[
            { stars: 5, pct: 94 },
            { stars: 4, pct: 5 },
            { stars: 3, pct: 1 },
            { stars: 2, pct: 0 },
            { stars: 1, pct: 0 },
          ].map((row) => (
            <div key={row.stars} className="flex items-center gap-3 text-body-sm">
              <span className="w-12 font-mono text-on-surface-variant tabular-nums">
                {row.stars} ★
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-surface-muted overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-10 text-right font-mono text-on-surface-variant tabular-nums">
                {row.pct}%
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Reviews List */}
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">Recent Family Reviews</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Feedback submitted after completed CareNest shifts.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          {reviews.map((review) => (
            <article
              key={review.id}
              className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {review.familyName}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Patient: {review.patientName} · {review.neighborhood} · {review.dateLabel}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-primary" aria-label={`${review.rating} out of 5 stars`}>
                  {Array.from({ length: review.rating }).map((_, idx) => (
                    <Star key={idx} className="w-4 h-4 fill-primary text-primary" aria-hidden="true" />
                  ))}
                </div>
              </div>

              <p className="font-body text-body-md text-on-surface">{review.comment}</p>

              {review.reply ? (
                <div className="p-3 rounded bg-surface border border-outline-variant">
                  <p className="font-label text-label-md text-primary">Your Reply</p>
                  <p className="font-body text-body-sm text-on-surface mt-0.5">{review.reply}</p>
                </div>
              ) : replyingId === review.id ? (
                <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-outline-variant">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a thank-you note to the family..."
                    className="flex-1 px-3 py-2 rounded border border-outline bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => submitReply(review.id)}
                      className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover whitespace-nowrap"
                    >
                      Post Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplyingId(null);
                        setReplyText('');
                      }}
                      className="px-3 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-2 border-t border-outline-variant">
                  <button
                    type="button"
                    onClick={() => setReplyingId(review.id)}
                    className="font-label text-label-md text-primary hover:text-primary-hover"
                  >
                    Reply to family
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
