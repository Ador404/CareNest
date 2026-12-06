import { useState } from 'react';
import { Calendar, Clock, ArrowRight } from 'lucide-react';
import type { ActiveShift, BookingRequest, NavSection, WeeklyBarDay } from '../types';
import { formatBDT } from '../utils/currency';
import { Avatar } from './Avatar';

interface DashboardViewProps {
  requests: BookingRequest[];
  activeShift: ActiveShift;
  weeklyDays: WeeklyBarDay[];
  totalEarnings: number;
  upcomingShiftsCount: number;
  completedShiftsCount: number;
  averageRating: number;
  reviewCount: number;
  onRespondRequest: (id: string, status: 'accepted' | 'declined' | 'pending') => void;
  onNavigate: (section: NavSection) => void;
}

export function DashboardView({
  requests,
  activeShift,
  weeklyDays,
  totalEarnings,
  upcomingShiftsCount,
  completedShiftsCount,
  averageRating,
  reviewCount,
  onRespondRequest,
  onNavigate,
}: DashboardViewProps) {
  const [hoveredDay, setHoveredDay] = useState<WeeklyBarDay | null>(null);
  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const activeRequests = requests.filter((r) => r.status !== 'declined');
  const declinedCount = requests.length - activeRequests.length;
  const visibleRequests = activeRequests.slice(0, 2);
  const weeklyTotal = weeklyDays.reduce((acc, d) => acc + d.amount, 0);
  const weeklyHours = weeklyDays.reduce((acc, d) => acc + d.hours, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* 5 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-stretch">
        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-md text-on-surface-variant">Total Earnings</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {formatBDT(totalEarnings)}
          </p>
          <p className="font-body text-body-sm text-success">
            +{formatBDT(weeklyTotal)} this week
          </p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-md text-on-surface-variant">Upcoming Shifts</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {upcomingShiftsCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">Next: Today, 09:00 AM</p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-md text-on-surface-variant">Completed Shifts</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {completedShiftsCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">100% reports filed</p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-md text-on-surface-variant">Pending Requests</span>
          <p className="font-headline text-headline-md text-primary tabular-nums">
            {pendingCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {pendingCount > 0 ? 'Awaiting response' : 'All requests reviewed'}
          </p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2 h-full">
          <span className="font-label text-label-md text-on-surface-variant">Average Rating</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {averageRating.toFixed(1)} ★
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {reviewCount} family reviews
          </p>
        </article>
      </section>

      {/* Booking Requests & Weekly Earnings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Booking Requests */}
        <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-sm text-on-surface">
                Recent Booking Requests
              </h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                Review patient care needs and respond promptly.
              </p>
            </div>
            <span
              className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md whitespace-nowrap shrink-0 tabular-nums ${
                pendingCount > 0
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {pendingCount > 0 ? `${pendingCount} Pending` : '0 Pending'}
            </span>
          </div>

          {visibleRequests.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-2 rounded-lg border border-outline-variant bg-surface-subtle">
              <p className="font-title text-title-md text-on-surface">
                No active booking requests
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                New care requests from families will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {visibleRequests.map((req) => (
                <article
                  key={req.id}
                  className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <Avatar
                        src={req.patientAvatarUrl}
                        alt={req.patientName}
                        initials={req.patientInitials}
                      />
                      <div>
                        <p className="font-title text-title-md text-on-surface">
                          {req.patientName} ({req.patientAge} yrs)
                        </p>
                        <p className="font-body text-body-sm text-on-surface-variant">
                          Family: {req.familyContact} • {req.neighborhood}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-mono-md text-primary tabular-nums shrink-0">
                      {formatBDT(req.totalPayout)}
                    </span>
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
                  </div>

                  {req.id === 'req-4109' && req.careNotes && (
                    <p className="font-body text-body-sm text-on-surface">{req.careNotes}</p>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-outline-variant">
                    {req.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onRespondRequest(req.id, 'accepted')}
                          className="flex-1 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors duration-150 whitespace-nowrap"
                        >
                          Accept Request
                        </button>
                        <button
                          type="button"
                          onClick={() => onRespondRequest(req.id, 'declined')}
                          className="px-4 py-2 rounded border border-outline text-on-surface font-label text-label-lg hover:bg-surface-muted transition-colors duration-150 whitespace-nowrap"
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <div className="flex items-center justify-between w-full gap-3">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                          Accepted • Added to Schedule
                        </span>
                        <button
                          type="button"
                          onClick={() => onRespondRequest(req.id, 'pending')}
                          className="font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors"
                        >
                          Undo
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}

          {(activeRequests.length > 2 || declinedCount > 0) && (
            <div className="flex items-center justify-between pt-1">
              <span className="font-body text-body-sm text-on-surface-variant">
                Showing {visibleRequests.length} of {activeRequests.length} active requests
              </span>
              <button
                type="button"
                onClick={() => onNavigate('booking-requests')}
                className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:text-primary-hover transition-colors"
              >
                <span>View all requests</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </section>

        {/* Right 5 cols: Active Shift + Weekly Earnings Chart */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Upcoming / Active Shift Card */}
          <article className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-on-surface">Current Shift</h2>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md ${
                  activeShift.clockedIn
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-surface-muted text-on-surface-variant'
                }`}
              >
                {activeShift.clockedIn ? 'In Progress' : 'Completed'}
              </span>
            </div>

            <div className="p-4 rounded-md bg-surface-subtle border border-outline-variant flex items-center justify-between gap-3">
              <div>
                <p className="font-title text-title-md text-on-surface">
                  {activeShift.patientName}
                </p>
                <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                  {activeShift.timeRange} • {activeShift.neighborhood}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('attendance')}
                className="shrink-0 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                Open Shift
              </button>
            </div>
          </article>

          {/* Weekly Earnings Bar Chart */}
          <article className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-title text-title-md text-on-surface">Weekly Earnings</h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  {hoveredDay
                    ? `${hoveredDay.day}: ${formatBDT(hoveredDay.amount)} (${hoveredDay.hours} hrs)`
                    : 'Hover a day for shift breakdown'}
                </p>
              </div>
              <span className="font-mono text-mono-md text-primary tabular-nums">
                {formatBDT(weeklyTotal)}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-36 pt-4 border-b border-outline-variant pb-2">
              {weeklyDays.map((item) => {
                const barColorClass =
                  item.variant === 'primary'
                    ? 'bg-primary hover:bg-primary-hover'
                    : item.variant === 'container'
                      ? 'bg-primary-container hover:bg-primary/40'
                      : 'bg-surface-muted hover:bg-outline';

                return (
                  <button
                    key={item.day}
                    type="button"
                    onMouseEnter={() => setHoveredDay(item)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(item)}
                    onBlur={() => setHoveredDay(null)}
                    onClick={() => onNavigate('earnings')}
                    aria-label={`${item.day}: ${formatBDT(item.amount)}`}
                    className="flex flex-col items-center gap-1.5 h-full justify-end group focus-visible:outline-none"
                  >
                    <div
                      className={`w-full rounded-t transition-colors duration-150 ${item.heightClass} ${barColorClass}`}
                    />
                    <span className="font-label text-label-sm text-on-surface-variant group-hover:text-on-surface">
                      {item.day}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                {weeklyHours} hrs logged this week
              </span>
              <button
                type="button"
                onClick={() => onNavigate('earnings')}
                className="font-label text-label-md text-primary hover:text-primary-hover transition-colors"
              >
                View Payouts
              </button>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
