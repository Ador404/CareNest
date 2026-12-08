import { useState } from 'react';
import { ShieldCheck, CheckCircle2, MapPin, GraduationCap, Plus, X } from 'lucide-react';
import { NURSE_LOCATIONS, NURSE_QUALIFICATIONS } from '../constants/nurseOptions';
import type { NurseProfile } from '../types';
import { formatBDT } from '../utils/currency';
import { Avatar } from './Avatar';

interface ProfileViewProps {
  profile: NurseProfile;
  onUpdateProfile: (next: NurseProfile) => void;
}

export function ProfileView({ profile, onUpdateProfile }: ProfileViewProps) {
  const [draft, setDraft] = useState<NurseProfile>(profile);
  const [newAreaInput, setNewAreaInput] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const initials = profile.name
    .replace(/,\s*RN$/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'RN';

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onUpdateProfile(draft);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Nurse Credentials Card */}
      <aside className="lg:col-span-4 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-center gap-4">
          <Avatar
            src={profile.avatarUrl}
            alt={profile.name}
            initials={initials}
            sizeClass="w-16 h-16"
            fallbackTone="primary"
          />
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">{profile.name}</h2>
            <p className="font-body text-body-sm text-on-surface-variant">{profile.verifiedLabel}</p>
          </div>
        </div>

        <div className="p-3.5 rounded bg-primary-container text-on-primary-container flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
          <div className="text-body-sm">
            <p className="font-label text-label-md">BNMC License Verified</p>
            <p className="font-mono text-mono-md">{profile.licenseNumber}</p>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-outline-variant text-body-sm">
          <div className="py-2.5 flex items-center justify-between gap-2">
            <span className="text-on-surface-variant inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Location
            </span>
            <span className="font-label text-on-surface text-right">{profile.location}</span>
          </div>
          <div className="py-2.5 flex flex-col gap-1">
            <span className="text-on-surface-variant inline-flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              Qualification
            </span>
            <span className="font-body text-on-surface">{profile.qualification}</span>
          </div>
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-on-surface-variant">Experience</span>
            <span className="font-label text-on-surface tabular-nums">
              {profile.yearsExperience} years
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-on-surface-variant">Hourly Rate</span>
            <span className="font-mono text-primary tabular-nums">
              {formatBDT(profile.hourlyRate)}/hr
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between">
            <span className="text-on-surface-variant">Languages</span>
            <span className="font-body text-on-surface">{profile.languages.join(', ')}</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-on-surface">Service Areas</span>
          <p className="font-body text-body-sm text-on-surface-variant">
            {profile.serviceAreas.join(' · ')}
          </p>
        </div>
      </aside>

      {/* Right: Editable Profile Form */}
      <section className="lg:col-span-8 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div>
          <h3 className="font-headline text-headline-sm text-on-surface">Profile Details</h3>
          <p className="font-body text-body-sm text-on-surface-variant">
            Keep your service location, qualification, hourly rate, and bio updated for families on CareNest.
          </p>
        </div>

        {savedNotice && (
          <div className="p-3 rounded bg-success-container text-on-success-container font-label text-label-md flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Profile changes saved.</span>
          </div>
        )}

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="nurse-name" className="font-label text-label-md text-on-surface">
                Display Name
              </label>
              <input
                id="nurse-name"
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nurse-rate" className="font-label text-label-md text-on-surface">
                Hourly Rate (BDT)
              </label>
              <input
                id="nurse-rate"
                type="number"
                min={100}
                max={10000}
                value={draft.hourlyRate}
                onChange={(e) =>
                  setDraft({ ...draft, hourlyRate: Number(e.target.value) || 500 })
                }
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-location" className="font-label text-label-md text-on-surface">
                Primary Service Location
              </label>
              <select
                id="prof-location"
                value={draft.location}
                onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              >
                {!NURSE_LOCATIONS.includes(draft.location as (typeof NURSE_LOCATIONS)[number]) &&
                  draft.location && <option value={draft.location}>{draft.location}</option>}
                {NURSE_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="prof-qual" className="font-label text-label-md text-on-surface">
                Qualification
              </label>
              <select
                id="prof-qual"
                value={draft.qualification}
                onChange={(e) => setDraft({ ...draft, qualification: e.target.value })}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              >
                {NURSE_QUALIFICATIONS.map((qual) => (
                  <option key={qual} value={qual}>
                    {qual}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nurse-email" className="font-label text-label-md text-on-surface">
                Contact Email
              </label>
              <input
                id="nurse-email"
                type="email"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="nurse-phone" className="font-label text-label-md text-on-surface">
                Phone Number
              </label>
              <input
                id="nurse-phone"
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="prof-add-area" className="font-label text-label-md text-on-surface">
              Service Areas Covered (Dhaka)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                id="prof-add-area"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !draft.serviceAreas.includes(val)) {
                    setDraft({ ...draft, serviceAreas: [...draft.serviceAreas, val] });
                  }
                }}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-sm text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="">+ Add Dhaka area from list...</option>
                {NURSE_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newAreaInput}
                  onChange={(e) => setNewAreaInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const trimmed = newAreaInput.trim();
                      if (trimmed && !draft.serviceAreas.includes(trimmed)) {
                        setDraft({ ...draft, serviceAreas: [...draft.serviceAreas, trimmed] });
                        setNewAreaInput('');
                      }
                    }
                  }}
                  placeholder="Or type custom Dhaka area..."
                  className="flex-1 min-w-0 px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-sm text-on-surface focus:outline-none focus:border-primary"
                />
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = newAreaInput.trim();
                    if (trimmed && !draft.serviceAreas.includes(trimmed)) {
                      setDraft({ ...draft, serviceAreas: [...draft.serviceAreas, trimmed] });
                      setNewAreaInput('');
                    }
                  }}
                  aria-label="Add service area"
                  className="px-2.5 py-2 rounded border border-outline text-on-surface hover:bg-surface-muted inline-flex items-center justify-center shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {draft.serviceAreas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {draft.serviceAreas.map((area) => (
                  <span
                    key={area}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm"
                  >
                    <span>{area}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          serviceAreas: draft.serviceAreas.filter((item) => item !== area),
                        })
                      }
                      aria-label={`Remove ${area}`}
                      className="hover:opacity-75"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nurse-title" className="font-label text-label-md text-on-surface">
              Headline
            </label>
            <input
              id="nurse-title"
              type="text"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="nurse-bio" className="font-label text-label-md text-on-surface">
              Professional Bio
            </label>
            <textarea
              id="nurse-bio"
              rows={4}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors"
            >
              Save Profile
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
