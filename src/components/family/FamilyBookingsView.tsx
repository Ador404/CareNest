import { useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import type { AuthUser, BookingRequest, FamilyNavSection, RequestStatus } from '../../types';
import { formatBDT } from '../../utils/currency';

interface FamilyBookingsViewProps {
  user: AuthUser;
  requests: BookingRequest[];
  onCancelRequest: (id: string) => Promise<void>;
  onNavigate: (section: FamilyNavSection) => void;
}

export function FamilyBookingsView({
  user,
  requests,
  onCancelRequest,
  onNavigate,
}: FamilyBookingsViewProps) {
  const [filter, setFilter] = useState<'all' | RequestStatus>('all');
  const patientName = user.familyContext?.patientName || 'Abdul Karim';

  const mine = requests.filter(
    (r) =>
      r.familyContact.toLowerCase() === user.name.toLowerCase() ||
      r.patientName.toLowerCase() === patientName.toLowerCase()
  );
  const filtered = mine.filter((r) => filter === 'all' || r.status === filter);

  return (
    <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">
            My Booking Requests
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Track nurse confirmations and scheduled shifts for {patientName}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('book-nurse')}
          className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap self-start"
        >
          Request New Shift
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant pb-4">
        {(
          [
            { key: 'all', label: `All (${mine.length})` },
            { key: 'pending', label: `Pending (${mine.filter((r) => r.status === 'pending').length})` },
            {
              key: 'accepted',
              label: `Confirmed (${mine.filter((r) => r.status === 'accepted').length})`,
            },
            {
              key: 'declined',
              label: `Declined (${mine.filter((r) => r.status === 'declined').length})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap tabular-nums ${
              filter === tab.key
                ? 'bg-primary-container text-on-primary-container'
                : 'bg-surface-muted text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="py-10 text-center flex flex-col items-center gap-3">
          <p className="font-title text-title-md text-on-surface">No bookings in this view</p>
          <p className="font-body text-body-sm text-on-surface-variant">
            Submit a new care request to schedule a verified nurse visit.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('book-nurse')}
            className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover"
          >
            Book a Nurse
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-title text-title-md text-on-surface">
                      {req.nurseName || 'Farhana Rahman, RN'}
                    </h3>
                    <span className="font-mono text-mono-md text-on-surface-variant">
                      {req.bookingCode}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Patient: {req.patientName} · {req.address}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {formatBDT(req.totalPayout)}
                  </span>
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm ${
                      req.status === 'accepted'
                        ? 'bg-success-container text-on-success-container'
                        : req.status === 'declined'
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {req.status === 'accepted'
                      ? 'Confirmed'
                      : req.status === 'declined'
                        ? 'Declined'
                        : 'Pending Nurse Reply'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-body-sm text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
                  {req.dateLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                  {req.timeRange}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                  {req.neighborhood}
                </span>
              </div>

              {req.careNotes && (
                <p className="font-body text-body-sm text-on-surface">{req.careNotes}</p>
              )}

              {req.status === 'pending' && (
                <div className="pt-2 border-t border-outline-variant flex justify-end">
                  <button
                    type="button"
                    onClick={() => onCancelRequest(req.id)}
                    className="px-3.5 py-1.5 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors"
                  >
                    Cancel Request
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
