import { Calendar, Clock, CheckCircle2, MessageSquare, Plus, Activity } from 'lucide-react';
import type {
  ActiveShift,
  AuthUser,
  BookingRequest,
  CareReport,
  FamilyNavSection,
  PatientRecord,
  ScheduleShift,
} from '../../types';
import { formatBDT } from '../../utils/currency';
import { Avatar } from '../Avatar';

interface FamilyDashboardViewProps {
  user: AuthUser;
  activeShift: ActiveShift;
  requests: BookingRequest[];
  schedule: ScheduleShift[];
  reports: CareReport[];
  patientRecord?: PatientRecord;
  onNavigate: (section: FamilyNavSection) => void;
}

export function FamilyDashboardView({
  user,
  activeShift,
  requests,
  schedule,
  reports,
  patientRecord,
  onNavigate,
}: FamilyDashboardViewProps) {
  const patientName = user.familyContext?.patientName || activeShift.patientName;
  const familyRequests = requests.filter(
    (r) =>
      r.familyContact.toLowerCase() === user.name.toLowerCase() ||
      r.patientName.toLowerCase() === patientName.toLowerCase()
  );
  const familyReports = reports.filter(
    (r) =>
      r.familyContact.toLowerCase() === user.name.toLowerCase() ||
      r.patientName.toLowerCase() === patientName.toLowerCase()
  );
  const upcomingCount = schedule.filter(
    (s) =>
      s.status === 'upcoming' &&
      (s.patientName.toLowerCase() === patientName.toLowerCase() ||
        s.familyContact?.toLowerCase() === user.name.toLowerCase())
  ).length;
  const pendingCount = familyRequests.filter((r) => r.status === 'pending').length;

  const isShiftForThisPatient =
    activeShift.patientName.toLowerCase() === patientName.toLowerCase();
  const completedTasks = activeShift.tasks.filter((t) => t.completed).length;
  const latestReport = familyReports[0] ?? reports[0];

  return (
    <div className="flex flex-col gap-6">
      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Active Care Visit</span>
          <p className="font-headline text-headline-md text-primary tabular-nums">
            {isShiftForThisPatient && activeShift.clockedIn ? 'In Progress' : 'None Today'}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            {isShiftForThisPatient
              ? `${activeShift.nurseName} · ${activeShift.clockInTime}`
              : 'Book a nurse anytime'}
          </p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">
            Upcoming Shifts
          </span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {upcomingCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">Confirmed on calendar</p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">
            Pending Requests
          </span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {pendingCount}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">Awaiting nurse reply</p>
        </article>

        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col justify-between gap-2">
          <span className="font-label text-label-md text-on-surface-variant">Care Reports</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {familyReports.length}
          </p>
          <p className="font-body text-body-sm text-success">Vitals & daily notes synced</p>
        </article>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Live Visit + Booking Requests */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          {/* Active Visit Card */}
          <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Live Home-Care Visit
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Patient: {patientName} · {user.familyContext?.neighborhood || activeShift.neighborhood}
                </p>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-md ${
                  isShiftForThisPatient && activeShift.clockedIn
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-surface-muted text-on-surface-variant'
                }`}
              >
                {isShiftForThisPatient && activeShift.clockedIn ? 'Nurse On Site' : 'Scheduled'}
              </span>
            </div>

            {isShiftForThisPatient ? (
              <div className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      src={activeShift.nurseAvatarUrl}
                      alt={activeShift.nurseName}
                      initials="FR"
                      sizeClass="w-11 h-11"
                      fallbackTone="primary"
                    />
                    <div>
                      <p className="font-title text-title-md text-on-surface">
                        {activeShift.nurseName}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                        {activeShift.timeRange} · Checked in {activeShift.clockInTime}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('family-messages')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      <span>Message</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('live-care')}
                      className="px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
                    >
                      Live Checklist
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between text-body-sm pt-2 border-t border-outline-variant">
                  <span className="text-on-surface-variant">Today&apos;s care checklist progress</span>
                  <span className="font-mono text-primary tabular-nums">
                    {completedTasks} of {activeShift.tasks.length} completed
                  </span>
                </div>
              </div>
            ) : (
              <div className="p-5 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-title text-title-md text-on-surface">
                    No active shift right now
                  </p>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Request a verified CareNest nurse for {patientName} in minutes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('book-nurse')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap self-start"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Book a Nurse</span>
                </button>
              </div>
            )}
          </section>

          {/* Recent Booking Requests */}
          <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-headline-sm text-on-surface">
                  Recent Care Bookings
                </h2>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Live status of shifts requested for {patientName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('book-nurse')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Booking</span>
              </button>
            </div>

            {familyRequests.length === 0 ? (
              <p className="font-body text-body-sm text-on-surface-variant py-4">
                No booking requests submitted yet. Click &ldquo;New Booking&rdquo; to request a nurse shift.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {familyRequests.slice(0, 3).map((req) => (
                  <article
                    key={req.id}
                    className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-title text-title-md text-on-surface">
                          {req.nurseName || 'Farhana Rahman, RN'}
                        </span>
                        <span className="font-mono text-mono-md text-on-surface-variant">
                          {req.bookingCode}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-body-sm text-on-surface-variant">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          {req.dateLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                          {req.timeRange}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-mono-md text-on-surface tabular-nums">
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
                            : 'Pending'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right 5 cols: Latest Vitals & Care Report */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-md text-on-surface">Latest Recorded Vitals</h2>
              <Activity className="w-4 h-4 text-primary" aria-hidden="true" />
            </div>

            {patientRecord ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-surface-subtle border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Blood Pressure
                    </span>
                    <p className="font-mono text-title-md text-on-surface tabular-nums">
                      {patientRecord.lastVitals.bloodPressure}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-surface-subtle border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Heart Rate
                    </span>
                    <p className="font-mono text-title-md text-on-surface tabular-nums">
                      {patientRecord.lastVitals.heartRate} bpm
                    </p>
                  </div>
                  <div className="p-3 rounded bg-surface-subtle border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Temperature
                    </span>
                    <p className="font-mono text-title-md text-on-surface tabular-nums">
                      {patientRecord.lastVitals.temperature}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-surface-subtle border border-outline-variant">
                    <span className="font-label text-label-sm text-on-surface-variant">SpO2</span>
                    <p className="font-mono text-title-md text-on-surface tabular-nums">
                      {patientRecord.lastVitals.spo2}%
                    </p>
                  </div>
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">
                  Recorded {patientRecord.lastVitals.recordedAt}
                </p>
              </>
            ) : null}
          </section>

          {latestReport && (
            <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-md text-on-surface">Latest Care Report</h2>
                <CheckCircle2 className="w-4 h-4 text-success" aria-hidden="true" />
              </div>
              <p className="font-body text-body-sm text-on-surface-variant">
                {latestReport.shiftDate} · {latestReport.nurseName || 'Farhana Rahman, RN'}
              </p>
              <p className="font-body text-body-sm text-on-surface">{latestReport.summaryNotes}</p>
              <button
                type="button"
                onClick={() => onNavigate('live-care')}
                className="self-start font-label text-label-md text-primary hover:text-primary-hover pt-1"
              >
                View all vitals & reports
              </button>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
