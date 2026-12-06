import { CheckSquare, Square, Clock, MapPin } from 'lucide-react';
import type { ActiveShift, AuthUser, CareReport } from '../../types';

interface FamilyLiveCareViewProps {
  user: AuthUser;
  activeShift: ActiveShift;
  reports: CareReport[];
}

export function FamilyLiveCareView({
  user,
  activeShift,
  reports,
}: FamilyLiveCareViewProps) {
  const patientName = user.familyContext?.patientName || activeShift.patientName;
  const familyReports = reports.filter(
    (r) =>
      r.familyContact.toLowerCase() === user.name.toLowerCase() ||
      r.patientName.toLowerCase() === patientName.toLowerCase()
  );
  const displayReports = familyReports.length > 0 ? familyReports : reports;
  const isShiftForThisPatient =
    activeShift.patientName.toLowerCase() === patientName.toLowerCase();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 5 cols: Live Shift Checklist */}
      <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">
              Today&apos;s Care Checklist
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {isShiftForThisPatient
                ? `${activeShift.nurseName} · ${activeShift.timeRange}`
                : `Care protocol for ${patientName}`}
            </p>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full font-label text-label-sm ${
              isShiftForThisPatient && activeShift.clockedIn
                ? 'bg-success-container text-on-success-container'
                : 'bg-surface-muted text-on-surface-variant'
            }`}
          >
            {isShiftForThisPatient && activeShift.clockedIn ? 'Live' : 'Standby'}
          </span>
        </div>

        {isShiftForThisPatient ? (
          <>
            <div className="flex flex-wrap items-center gap-3 text-body-sm text-on-surface-variant pb-2 border-b border-outline-variant">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                Checked in {activeShift.clockInTime}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                {activeShift.neighborhood}
              </span>
            </div>

            <div className="flex flex-col gap-2.5">
              {activeShift.tasks.map((task) => (
                <div
                  key={task.id}
                  className={`p-3 rounded-lg border flex items-center justify-between gap-3 ${
                    task.completed
                      ? 'bg-primary-container/40 border-primary/30'
                      : 'bg-surface-subtle border-outline-variant'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {task.completed ? (
                      <CheckSquare className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                    ) : (
                      <Square
                        className="w-4 h-4 text-on-surface-variant shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`font-body text-body-sm ${
                        task.completed ? 'line-through text-on-surface-variant' : 'text-on-surface'
                      }`}
                    >
                      {task.label}
                    </span>
                  </span>
                  <span className="font-mono text-label-sm text-on-surface-variant tabular-nums shrink-0">
                    {task.scheduledTime}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="font-body text-body-sm text-on-surface-variant py-4">
            Real-time checklist updates appear here once a nurse clocks in for {patientName}&apos;s shift.
          </p>
        )}
      </section>

      {/* Right 7 cols: Vitals & Filed Care Reports */}
      <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">
              Vitals & Shift Care Reports
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Clinical logs filed by your assigned CareNest nurse.
            </p>
          </div>
          <span className="font-mono text-mono-md text-primary tabular-nums">
            {displayReports.length} Reports
          </span>
        </div>

        <div className="flex flex-col gap-4">
          {displayReports.map((report) => (
            <article
              key={report.id}
              className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {report.patientName} · {report.shiftDate}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Nurse: {report.nurseName || 'Farhana Rahman, RN'} · {report.timeRange}
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                  {report.submittedAt}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded bg-surface border border-outline-variant">
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">BP</span>
                  <p className="font-mono text-mono-md text-on-surface tabular-nums">
                    {report.bloodPressure}
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Pulse</span>
                  <p className="font-mono text-mono-md text-on-surface tabular-nums">
                    {report.heartRate} bpm
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Temp</span>
                  <p className="font-mono text-mono-md text-on-surface tabular-nums">
                    {report.temperature} °F
                  </p>
                </div>
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">Glucose</span>
                  <p className="font-mono text-mono-md text-on-surface tabular-nums">
                    {report.bloodGlucose}
                  </p>
                </div>
              </div>

              <p className="font-body text-body-sm text-on-surface">{report.summaryNotes}</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Mood & Appetite: {report.moodAndAppetite}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
