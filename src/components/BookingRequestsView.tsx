import { useState } from 'react';
import { Calendar, Clock, MapPin, CheckCircle2, Search } from 'lucide-react';
import type { BookingRequest, NavSection, RequestStatus } from '../types';
import { formatBDT } from '../utils/currency';
import { Avatar } from './Avatar';

interface BookingRequestsViewProps {
  requests: BookingRequest[];
  onRespondRequest: (id: string, status: RequestStatus) => void;
  onNavigate: (section: NavSection) => void;
}

export function BookingRequestsView({
  requests,
  onRespondRequest,
  onNavigate,
}: BookingRequestsViewProps) {
  const [filter, setFilter] = useState<'all' | RequestStatus>('pending');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(requests[0]?.id ?? null);

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === 'pending').length,
    accepted: requests.filter((r) => r.status === 'accepted').length,
    declined: requests.filter((r) => r.status === 'declined').length,
  };

  const filtered = requests.filter((req) => {
    const matchesStatus = filter === 'all' || req.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      req.patientName.toLowerCase().includes(q) ||
      req.familyContact.toLowerCase().includes(q) ||
      req.neighborhood.toLowerCase().includes(q) ||
      req.bookingCode.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">Booking Requests</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Review care checklists, family instructions, and shift compensation before confirming.
            </p>
          </div>
          <div className="relative w-full md:w-72">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search patient, family, area..."
              className="w-full pl-9 pr-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Segmented Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant pb-4">
          {(
            [
              { key: 'all', label: `All (${counts.all})` },
              { key: 'pending', label: `Pending (${counts.pending})` },
              { key: 'accepted', label: `Accepted (${counts.accepted})` },
              { key: 'declined', label: `Declined (${counts.declined})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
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
          <div className="py-12 text-center flex flex-col items-center gap-3">
            <p className="font-title text-title-md text-on-surface">No booking requests match</p>
            <p className="font-body text-body-sm text-on-surface-variant max-w-md">
              Try clearing your search or switching to another request status tab.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilter('all');
                setQuery('');
              }}
              className="px-4 py-2 rounded border border-outline font-label text-label-md text-on-surface hover:bg-surface-muted"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((req) => {
              const isExpanded = expandedId === req.id;
              return (
                <article
                  key={req.id}
                  className="p-5 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <Avatar
                        src={req.patientAvatarUrl}
                        alt={req.patientName}
                        initials={req.patientInitials}
                        sizeClass="w-12 h-12"
                      />
                      <div className="flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-title text-title-md text-on-surface">
                            {req.patientName} ({req.patientAge} yrs)
                          </h3>
                          <span className="font-mono text-mono-md text-on-surface-variant">
                            {req.bookingCode}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Family: {req.familyContact} • {req.address}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                      <span className="font-mono text-title-md text-primary tabular-nums">
                        {formatBDT(req.totalPayout)}
                      </span>
                      <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {formatBDT(req.ratePerHour)}/hr · {req.hours} hrs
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
                    <p className="font-body text-body-md text-on-surface">{req.careNotes}</p>
                  )}

                  {isExpanded && (
                    <div className="p-4 rounded bg-surface border border-outline-variant flex flex-col gap-2">
                      <p className="font-label text-label-md text-on-surface">
                        Requested Care Checklist
                      </p>
                      <ul className="flex flex-col gap-1.5">
                        {req.careChecklist.map((task) => (
                          <li
                            key={task}
                            className="flex items-start gap-2 font-body text-body-sm text-on-surface-variant"
                          >
                            <CheckCircle2
                              className="w-4 h-4 text-primary shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{task}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-outline-variant">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : req.id)}
                      className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors"
                    >
                      {isExpanded ? 'Hide care checklist' : 'View care checklist'}
                    </button>

                    <div className="flex flex-wrap items-center gap-3">
                      {req.status === 'pending' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onRespondRequest(req.id, 'declined')}
                            className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-lg hover:bg-surface-muted transition-colors whitespace-nowrap"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondRequest(req.id, 'accepted')}
                            className="px-5 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors whitespace-nowrap"
                          >
                            Accept Request
                          </button>
                        </>
                      ) : req.status === 'accepted' ? (
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                            Accepted • Added to Schedule
                          </span>
                          <button
                            type="button"
                            onClick={() => onNavigate('schedule')}
                            className="font-label text-label-md text-primary hover:text-primary-hover"
                          >
                            Open Schedule
                          </button>
                          <button
                            type="button"
                            onClick={() => onRespondRequest(req.id, 'pending')}
                            className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                          >
                            Undo
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-error-container text-on-error-container font-label text-label-md">
                            Declined
                          </span>
                          <button
                            type="button"
                            onClick={() => onRespondRequest(req.id, 'pending')}
                            className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                          >
                            Reconsider
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
