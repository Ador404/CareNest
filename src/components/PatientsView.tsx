import { useState } from 'react';
import { Phone, MapPin, FileText, MessageSquare, Search } from 'lucide-react';
import type { NavSection, PatientRecord } from '../types';
import { Avatar } from './Avatar';

interface PatientsViewProps {
  patients: PatientRecord[];
  onNavigate: (section: NavSection) => void;
}

export function PatientsView({ patients, onNavigate }: PatientsViewProps) {
  const [query, setQuery] = useState('');

  const filtered = patients.filter((p) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.neighborhood.toLowerCase().includes(q) ||
      p.primaryCondition.toLowerCase().includes(q) ||
      p.familyContact.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">My Patients</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Active home-care roster with latest recorded vitals and medication plans.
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
              placeholder="Search patient or area..."
              className="w-full pl-9 pr-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((patient) => (
            <article
              key={patient.id}
              className="p-5 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={patient.avatarUrl}
                      alt={patient.name}
                      initials={patient.initials}
                      sizeClass="w-12 h-12"
                    />
                    <div>
                      <h3 className="font-title text-title-md text-on-surface">
                        {patient.name} ({patient.age} yrs)
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {patient.primaryCondition}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-body-sm text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                    {patient.neighborhood}
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="w-4 h-4 text-primary" aria-hidden="true" />
                    {patient.familyContact} ({patient.familyPhone})
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 p-3 rounded bg-surface border border-outline-variant">
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">BP</span>
                    <p className="font-mono text-mono-md text-on-surface tabular-nums">
                      {patient.lastVitals.bloodPressure.replace(' mmHg', '')}
                    </p>
                  </div>
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">HR</span>
                    <p className="font-mono text-mono-md text-on-surface tabular-nums">
                      {patient.lastVitals.heartRate}
                    </p>
                  </div>
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">Temp</span>
                    <p className="font-mono text-mono-md text-on-surface tabular-nums">
                      {patient.lastVitals.temperature}
                    </p>
                  </div>
                  <div>
                    <span className="font-label text-label-sm text-on-surface-variant">SpO2</span>
                    <p className="font-mono text-mono-md text-on-surface tabular-nums">
                      {patient.lastVitals.spo2}%
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-on-surface">Medications</span>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    {patient.medications.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-3 border-t border-outline-variant">
                <span className="font-body text-body-sm text-on-surface-variant">
                  Next: {patient.nextShift}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('messages')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('care-reports')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Care Log</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
