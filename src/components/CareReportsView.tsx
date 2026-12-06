import { useState } from 'react';
import { CheckCircle2, FilePlus2 } from 'lucide-react';
import type { CareReport, PatientRecord } from '../types';

interface CareReportsViewProps {
  reports: CareReport[];
  patients: PatientRecord[];
  onSubmitReport: (report: Omit<CareReport, 'id' | 'submittedAt'>) => void;
}

export function CareReportsView({
  reports,
  patients,
  onSubmitReport,
}: CareReportsViewProps) {
  const [selectedPatientId, setSelectedPatientId] = useState(patients[0]?.id ?? '');
  const [bloodPressure, setBloodPressure] = useState('126/78');
  const [heartRate, setHeartRate] = useState('72');
  const [temperature, setTemperature] = useState('98.2');
  const [bloodGlucose, setBloodGlucose] = useState('108 mg/dL');
  const [moodAndAppetite, setMoodAndAppetite] = useState('Calm, cooperative, good appetite');
  const [medicationsGiven, setMedicationsGiven] = useState(true);
  const [mobilityCompleted, setMobilityCompleted] = useState(true);
  const [summaryNotes, setSummaryNotes] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const selectedPatient = patients.find((p) => p.id === selectedPatientId) ?? patients[0];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatient) return;

    onSubmitReport({
      patientId: selectedPatient.id,
      patientName: selectedPatient.name,
      familyContact: selectedPatient.familyContact,
      shiftDate: 'Sat, Dec 05, 2026',
      timeRange: '09:00 AM – 05:00 PM',
      bloodPressure: bloodPressure.trim() || '120/80',
      heartRate: heartRate.trim() || '72',
      temperature: temperature.trim() || '98.2',
      bloodGlucose: bloodGlucose.trim() || '105 mg/dL',
      moodAndAppetite: moodAndAppetite.trim() || 'Stable',
      medicationsGiven,
      mobilityCompleted,
      summaryNotes:
        summaryNotes.trim() ||
        'Completed all scheduled care tasks and recorded evening vitals. Patient comfortable.',
    });

    setSummaryNotes('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3500);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Submit New Care Report */}
      <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">Submit Care Report</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Log shift vitals and daily notes shared with the family.
            </p>
          </div>
          <FilePlus2 className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
        </div>

        {submittedNotice && (
          <div className="p-3 rounded bg-success-container text-on-success-container font-label text-label-md flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Care report filed and shared with family.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="report-patient" className="font-label text-label-md text-on-surface">
              Patient
            </label>
            <select
              id="report-patient"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.age} yrs) · {p.neighborhood}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="bp-input" className="font-label text-label-md text-on-surface">
                Blood Pressure (mmHg)
              </label>
              <input
                id="bp-input"
                type="text"
                value={bloodPressure}
                onChange={(e) => setBloodPressure(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="hr-input" className="font-label text-label-md text-on-surface">
                Heart Rate (bpm)
              </label>
              <input
                id="hr-input"
                type="text"
                value={heartRate}
                onChange={(e) => setHeartRate(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="temp-input" className="font-label text-label-md text-on-surface">
                Temperature (°F)
              </label>
              <input
                id="temp-input"
                type="text"
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="glucose-input" className="font-label text-label-md text-on-surface">
                Blood Glucose
              </label>
              <input
                id="glucose-input"
                type="text"
                value={bloodGlucose}
                onChange={(e) => setBloodGlucose(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="mood-input" className="font-label text-label-md text-on-surface">
              Mood & Appetite
            </label>
            <input
              id="mood-input"
              type="text"
              value={moodAndAppetite}
              onChange={(e) => setMoodAndAppetite(e.target.value)}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="inline-flex items-center gap-2.5 font-body text-body-md text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={medicationsGiven}
                onChange={(e) => setMedicationsGiven(e.target.checked)}
                className="w-4 h-4 rounded border-outline text-primary focus:ring-primary"
              />
              <span>All scheduled medications administered on time</span>
            </label>
            <label className="inline-flex items-center gap-2.5 font-body text-body-md text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={mobilityCompleted}
                onChange={(e) => setMobilityCompleted(e.target.checked)}
                className="w-4 h-4 rounded border-outline text-primary focus:ring-primary"
              />
              <span>Assisted mobility / exercise session completed</span>
            </label>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="summary-notes" className="font-label text-label-md text-on-surface">
              Clinical Summary for Family
            </label>
            <textarea
              id="summary-notes"
              rows={3}
              value={summaryNotes}
              onChange={(e) => setSummaryNotes(e.target.value)}
              placeholder="Summarize patient comfort, walk duration, fluid intake, or follow-up items..."
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors"
          >
            Submit Care Report
          </button>
        </form>
      </section>

      {/* Right: Filed Care Reports History */}
      <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">Filed Care Reports</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              100% of completed shifts have verified reports attached.
            </p>
          </div>
          <span className="font-mono text-mono-md text-primary tabular-nums">
            {reports.length} Reports
          </span>
        </div>

        <div className="flex flex-col gap-4">
          {reports.map((report) => (
            <article
              key={report.id}
              className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-md text-on-surface">
                    {report.patientName}
                  </h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Family: {report.familyContact} · {report.shiftDate} ({report.timeRange})
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md">
                  Filed {report.submittedAt}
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
                Mood & Appetite: {report.moodAndAppetite} · Meds:{' '}
                {report.medicationsGiven ? 'Administered' : 'Pending'} · Mobility:{' '}
                {report.mobilityCompleted ? 'Completed' : 'Skipped'}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
