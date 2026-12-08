import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, MapPin, Search, ShieldCheck, Star, X } from 'lucide-react';
import type { AuthUser, FamilyNavSection, NurseDirectoryItem } from '../../types';
import { formatBDT } from '../../utils/currency';
import { Avatar } from '../Avatar';

interface BookNurseViewProps {
  user: AuthUser;
  nurses: NurseDirectoryItem[];
  initialNurseId?: string;
  onCreateBooking: (payload: {
    nurseId: string;
    dateLabel: string;
    isoDate: string;
    timeRange: string;
    hours: number;
    neighborhood: string;
    address: string;
    careNotes: string;
    careChecklist: string[];
  }) => Promise<void>;
  onNavigate: (section: FamilyNavSection) => void;
}

export function BookNurseView({
  user,
  nurses,
  initialNurseId,
  onCreateBooking,
  onNavigate,
}: BookNurseViewProps) {
  const [selectedNurseId, setSelectedNurseId] = useState(
    initialNurseId || nurses[0]?.id || 'nurse-farhana'
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialNurseId && nurses.some((n) => n.id === initialNurseId)) {
      setSelectedNurseId(initialNurseId);
    }
  }, [initialNurseId, nurses]);

  const filteredNurses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return nurses;
    return nurses.filter(
      (nurse) =>
        nurse.name.toLowerCase().includes(q) ||
        nurse.location.toLowerCase().includes(q) ||
        nurse.serviceAreas.some((area) => area.toLowerCase().includes(q))
    );
  }, [nurses, searchQuery]);
  const [dateInput, setDateInput] = useState('2026-12-13');
  const [startTime, setStartTime] = useState('09:00 AM');
  const [hours, setHours] = useState(6);
  const [neighborhood, setNeighborhood] = useState(
    user.familyContext?.neighborhood || 'Gulshan 2'
  );
  const [address, setAddress] = useState(
    user.familyContext?.address || 'House 14, Road 71, Gulshan 2'
  );
  const [careNotes, setCareNotes] = useState(
    'Morning medication reminders, blood pressure check, and light indoor walk.'
  );
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  const selectedNurse = nurses.find((n) => n.id === selectedNurseId) ?? nurses[0];
  const estimatedTotal = (selectedNurse?.hourlyRate ?? 500) * hours;

  function formatDateLabel(iso: string): string {
    const parsed = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) return iso;
    return parsed.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedNurse) return;
    setSubmitting(true);
    try {
      const endHourLabel =
        hours === 8 && startTime === '09:00 AM'
          ? '05:00 PM'
          : hours === 6 && startTime === '09:00 AM'
            ? '03:00 PM'
            : hours === 4 && startTime === '09:00 AM'
              ? '01:00 PM'
              : 'Afternoon';

      await onCreateBooking({
        nurseId: selectedNurse.id,
        dateLabel: formatDateLabel(dateInput),
        isoDate: dateInput,
        timeRange: `${startTime} – ${endHourLabel} (${hours} hrs)`,
        hours,
        neighborhood,
        address,
        careNotes,
        careChecklist: [
          'Morning vitals & blood pressure check',
          'Scheduled medication reminder',
          'Summary care report before departure',
        ],
      });
      setSubmittedNotice(true);
      window.setTimeout(() => setSubmittedNotice(false), 4000);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Verified Nurse Directory */}
      <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">
              Verified CareNest Nurses
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Search by nurse name or place to find licensed Registered Nurses in your area.
            </p>
          </div>
          <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container self-start shrink-0 tabular-nums">
            {filteredNurses.length} {filteredNurses.length === 1 ? 'nurse' : 'nurses'}
          </span>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by nurse name or place (e.g., Farhana, Gulshan, Uttara)..."
            aria-label="Search nurses by name or place"
            className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-on-surface-variant hover:bg-surface-muted hover:text-on-surface"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          {filteredNurses.length === 0 ? (
            <div className="p-6 rounded-lg border border-outline-variant bg-surface-subtle text-center flex flex-col items-center gap-2">
              <p className="font-title text-title-md text-on-surface">
                No nurses matched &ldquo;{searchQuery.trim()}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-1.5 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted"
              >
                Show All Nurses
              </button>
            </div>
          ) : (
            filteredNurses.map((nurse) => {
            const isSelected = nurse.id === selectedNurseId;
            return (
              <article
                key={nurse.id}
                className={`p-4 rounded-lg border transition-colors flex flex-col gap-3 ${
                  isSelected
                    ? 'bg-primary-container/40 border-primary'
                    : 'bg-surface-subtle border-outline-variant'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Avatar
                      src={nurse.avatarUrl}
                      alt={nurse.name}
                      initials={nurse.initials}
                      sizeClass="w-12 h-12"
                      fallbackTone="primary"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-title text-title-md text-on-surface">{nurse.name}</h3>
                        <span className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          {nurse.licenseNumber}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-on-surface">
                        {nurse.qualification}
                      </p>
                      <p className="font-body text-body-sm text-on-surface-variant">
                        {nurse.yearsExperience} yrs experience · {nurse.specialties.join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <span className="font-mono text-title-md text-primary tabular-nums">
                      {formatBDT(nurse.hourlyRate)}/hr
                    </span>
                    <span className="inline-flex items-center gap-1 font-body text-body-sm text-on-surface-variant tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-primary text-primary" aria-hidden="true" />
                      {nurse.rating.toFixed(1)} ({nurse.reviewCount})
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant">
                  <div className="flex flex-wrap items-center gap-3 text-body-sm text-on-surface-variant">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      {nurse.serviceAreas.join(', ')}
                    </span>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm ${
                        nurse.available
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-surface-muted text-on-surface-variant'
                      }`}
                    >
                      {nurse.available ? 'Available' : 'Unavailable'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedNurseId(nurse.id)}
                    className={`px-4 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline text-on-surface hover:bg-surface-muted'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Select Nurse'}
                  </button>
                </div>
              </article>
            );
          })
          )}
        </div>
      </section>

      {/* Right 5 cols: Shift Request Form */}
      <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">Request Home Care</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Booking for {user.familyContext?.patientName || 'Abdul Karim'} with{' '}
            {selectedNurse?.name}.
          </p>
        </div>

        {submittedNotice && (
          <div className="p-3.5 rounded bg-success-container text-on-success-container flex flex-col gap-1.5">
            <div className="flex items-center gap-2 font-label text-label-md">
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Booking request sent to {selectedNurse?.name}</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('family-bookings')}
              className="self-start font-label text-label-sm underline"
            >
              View in My Bookings
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-date" className="font-label text-label-md text-on-surface">
                Visit Date
              </label>
              <input
                id="book-date"
                type="date"
                required
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-start" className="font-label text-label-md text-on-surface">
                Start Time
              </label>
              <select
                id="book-start"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="08:00 AM">08:00 AM</option>
                <option value="09:00 AM">09:00 AM</option>
                <option value="10:00 AM">10:00 AM</option>
                <option value="02:00 PM">02:00 PM</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-hours" className="font-label text-label-md text-on-surface">
                Shift Duration
              </label>
              <select
                id="book-hours"
                value={hours}
                onChange={(e) => setHours(Number(e.target.value))}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              >
                <option value={4}>4 hours</option>
                <option value={6}>6 hours</option>
                <option value={8}>8 hours</option>
                <option value={10}>10 hours</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-area" className="font-label text-label-md text-on-surface">
                Neighborhood
              </label>
              <input
                id="book-area"
                type="text"
                required
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="book-address" className="font-label text-label-md text-on-surface">
              Home Address
            </label>
            <input
              id="book-address"
              type="text"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="book-notes" className="font-label text-label-md text-on-surface">
              Care Instructions
            </label>
            <textarea
              id="book-notes"
              rows={3}
              value={careNotes}
              onChange={(e) => setCareNotes(e.target.value)}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="p-3.5 rounded bg-surface-subtle border border-outline-variant flex items-center justify-between">
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Estimated Total ({hours} hrs × {formatBDT(selectedNurse?.hourlyRate ?? 500)}/hr)
            </span>
            <span className="font-mono text-title-md text-primary tabular-nums">
              {formatBDT(estimatedTotal)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors disabled:opacity-60"
          >
            {submitting ? 'Sending Request...' : 'Send Booking Request'}
          </button>
        </form>
      </section>
    </div>
  );
}
