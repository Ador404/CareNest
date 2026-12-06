import { useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import type { NavSection, ScheduleShift } from '../types';
import { formatBDT } from '../utils/currency';

interface ScheduleViewProps {
  shifts: ScheduleShift[];
  onNavigate: (section: NavSection) => void;
}

export function ScheduleView({ shifts, onNavigate }: ScheduleViewProps) {
  const [filter, setFilter] = useState<'all' | 'in-progress' | 'upcoming' | 'completed'>('all');

  const filtered = shifts.filter((s) => filter === 'all' || s.status === filter);
  const totalUpcomingHours = shifts
    .filter((s) => s.status !== 'completed')
    .reduce((acc, s) => acc + s.hours, 0);

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">My Schedule</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Confirmed home-care visits synced with accepted booking requests.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-mono-md text-primary tabular-nums">
              {totalUpcomingHours} hrs scheduled
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-outline-variant pb-4">
          {(
            [
              { key: 'all', label: `All Shifts (${shifts.length})` },
              {
                key: 'in-progress',
                label: `In Progress (${shifts.filter((s) => s.status === 'in-progress').length})`,
              },
              {
                key: 'upcoming',
                label: `Upcoming (${shifts.filter((s) => s.status === 'upcoming').length})`,
              },
              {
                key: 'completed',
                label: `Completed (${shifts.filter((s) => s.status === 'completed').length})`,
              },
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
          <div className="py-10 text-center flex flex-col items-center gap-2">
            <p className="font-title text-title-md text-on-surface">No shifts in this view</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Accept pending booking requests to add new shifts to your calendar.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((shift) => (
              <article
                key={shift.id}
                className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="font-title text-title-md text-on-surface">
                      {shift.patientName}
                    </h3>
                    <span className="font-mono text-mono-md text-on-surface-variant">
                      {shift.bookingCode}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        shift.status === 'in-progress'
                          ? 'bg-success-container text-on-success-container'
                          : shift.status === 'upcoming'
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-muted text-on-surface-variant'
                      }`}
                    >
                      {shift.status === 'in-progress'
                        ? 'In Progress'
                        : shift.status === 'upcoming'
                          ? 'Upcoming'
                          : 'Completed'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-body-sm text-on-surface-variant">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
                      {shift.dateLabel}
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                      {shift.timeRange} ({shift.hours} hrs)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                      {shift.neighborhood}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 pt-3 md:pt-0 border-t md:border-t-0 border-outline-variant">
                  <span className="font-mono text-mono-md text-primary tabular-nums">
                    {formatBDT(shift.payout)}
                  </span>
                  {shift.status === 'in-progress' ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('attendance')}
                      className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
                    >
                      Open Shift
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigate('my-patients')}
                      className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                    >
                      Patient Brief
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
