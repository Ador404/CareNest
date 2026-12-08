import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
  X,
} from 'lucide-react';
import { PRIMARY_CARE_NEEDS } from '../../constants/nurseOptions';
import type { AuthUser, NurseDirectoryItem, ReviewItem } from '../../types';
import { formatBDT } from '../../utils/currency';
import { Avatar } from '../Avatar';

interface FamilyProfileViewProps {
  user: AuthUser;
  nurses: NurseDirectoryItem[];
  onSelectNurseForBooking: (nurseId: string) => void;
  onUpdateProfile: (payload: {
    name: string;
    patientName: string;
    patientAge: number;
    relationship: string;
    neighborhood: string;
    address: string;
    primaryCondition: string;
    phone: string;
  }) => Promise<void>;
}

export function FamilyProfileView({
  user,
  nurses,
  onSelectNurseForBooking,
  onUpdateProfile,
}: FamilyProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [patientName, setPatientName] = useState(
    user.familyContext?.patientName || 'Abdul Karim'
  );
  const [patientAge, setPatientAge] = useState(
    Math.max(50, user.familyContext?.patientAge || 50)
  );
  const [relationship, setRelationship] = useState(
    user.familyContext?.relationship || 'Son'
  );
  const [neighborhood, setNeighborhood] = useState(
    user.familyContext?.neighborhood || 'Gulshan 2'
  );
  const [address, setAddress] = useState(
    user.familyContext?.address || 'House 14, Road 71, Gulshan 2'
  );
  const [primaryCondition, setPrimaryCondition] = useState(
    user.familyContext?.primaryCondition || PRIMARY_CARE_NEEDS[1]
  );
  const [phone, setPhone] = useState(user.familyContext?.phone || '+880 1712-903411');
  const [savedNotice, setSavedNotice] = useState(false);

  const [nurseSearchQuery, setNurseSearchQuery] = useState('');

  const quickAreaSuggestions = useMemo(() => {
    const areas = [
      user.familyContext?.neighborhood,
      'Gulshan',
      'Banani',
      'Dhanmondi',
      'Uttara',
      'Bashundhara',
      'Mirpur',
    ].filter((val): val is string => Boolean(val && val.trim()));
    return Array.from(new Set(areas));
  }, [user.familyContext?.neighborhood]);

  const filteredNurses = useMemo(() => {
    const q = nurseSearchQuery.trim().toLowerCase();
    if (!q) return nurses;
    return nurses.filter((nurse) => {
      const nameMatch = nurse.name.toLowerCase().includes(q);
      const locationMatch = nurse.location.toLowerCase().includes(q);
      const areaMatch = nurse.serviceAreas.some((area) =>
        area.toLowerCase().includes(q)
      );
      return nameMatch || locationMatch || areaMatch;
    });
  }, [nurses, nurseSearchQuery]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const safeAge = Math.max(50, Number(patientAge) || 50);
    setPatientAge(safeAge);
    await onUpdateProfile({
      name,
      patientName,
      patientAge: safeAge,
      relationship,
      neighborhood,
      address,
      primaryCondition,
      phone,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Find Nurses by Name or Place */}
      <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface flex items-center gap-2">
              <Stethoscope className="w-5 h-5 text-primary" aria-hidden="true" />
              <span>Find Nurses by Name or Place</span>
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Search by a nurse&apos;s name or any Dhaka area to view all matching nurse profiles.
            </p>
          </div>
          <span className="font-label text-label-sm px-2.5 py-1 rounded-full bg-primary-container text-on-primary-container self-start shrink-0 tabular-nums">
            {filteredNurses.length} {filteredNurses.length === 1 ? 'nurse' : 'nurses'}
          </span>
        </div>

        {/* Search Input */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="profile-nurse-search"
              type="search"
              value={nurseSearchQuery}
              onChange={(e) => setNurseSearchQuery(e.target.value)}
              placeholder="Search nurse name or place (e.g., Farhana, Gulshan, Uttara, Mirpur)..."
              aria-label="Search nurses by name or place"
              className="w-full pl-10 pr-10 py-2.5 rounded-lg border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
            {nurseSearchQuery && (
              <button
                type="button"
                onClick={() => setNurseSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-on-surface-variant hover:bg-surface-muted hover:text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant mr-1">
              Quick areas:
            </span>
            {quickAreaSuggestions.map((area) => {
              const isSelected =
                nurseSearchQuery.trim().toLowerCase() === area.toLowerCase();
              return (
                <button
                  key={area}
                  type="button"
                  onClick={() =>
                    setNurseSearchQuery(isSelected ? '' : area)
                  }
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm border transition-colors ${
                    isSelected
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-subtle text-on-surface-variant border-outline-variant hover:bg-surface-muted hover:text-on-surface'
                  }`}
                >
                  {area}
                </button>
              );
            })}
          </div>
        </div>

        {/* Matching Nurse Profiles */}
        {filteredNurses.length === 0 ? (
          <div className="p-6 rounded-lg border border-outline-variant bg-surface-subtle text-center flex flex-col items-center gap-2">
            <p className="font-title text-title-md text-on-surface">
              No nurses found for &ldquo;{nurseSearchQuery.trim()}&rdquo;
            </p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Try searching a broader area name like Gulshan, Banani, Dhanmondi, Uttara, Bashundhara, or Mirpur.
            </p>
            <button
              type="button"
              onClick={() => setNurseSearchQuery('')}
              className="mt-1 px-4 py-1.5 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted"
            >
              Show All Nurses
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {filteredNurses.map((nurse) => (
              <article
                key={nurse.id}
                className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-3"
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
                    <div className="flex flex-col gap-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-title text-title-md text-on-surface">
                          {nurse.name}
                        </h3>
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

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-outline-variant">
                  <div className="flex flex-wrap items-center gap-2.5 text-body-sm text-on-surface-variant">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                      <span>{nurse.serviceAreas.join(', ')}</span>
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
                    onClick={() => onSelectNurseForBooking(nurse.id)}
                    className="px-4 py-1.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
                  >
                    Book Nurse
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Patient & Family Profile Form */}
      <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">
            Patient & Family Profile
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Shared with assigned nurses prior to home visits so care instructions stay accurate.
          </p>
        </div>

        {savedNotice && (
          <div className="p-3 rounded bg-success-container text-on-success-container font-label text-label-md flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Family & patient profile updated.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fam-name" className="font-label text-label-md text-on-surface">
                Family Coordinator Name
              </label>
              <input
                id="fam-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fam-phone" className="font-label text-label-md text-on-surface">
                Contact Phone
              </label>
              <input
                id="fam-phone"
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pat-name" className="font-label text-label-md text-on-surface">
                Patient Full Name
              </label>
              <input
                id="pat-name"
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pat-age" className="font-label text-label-md text-on-surface">
                  Patient Age (50+)
                </label>
                <input
                  id="pat-age"
                  type="number"
                  min={50}
                  max={115}
                  value={patientAge}
                  onChange={(e) => setPatientAge(Number(e.target.value) || 50)}
                  onBlur={() => {
                    if (patientAge < 50) setPatientAge(50);
                  }}
                  className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="pat-rel" className="font-label text-label-md text-on-surface">
                  Relationship
                </label>
                <input
                  id="pat-rel"
                  type="text"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fam-area" className="font-label text-label-md text-on-surface">
                Neighborhood
              </label>
              <input
                id="fam-area"
                type="text"
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="fam-address" className="font-label text-label-md text-on-surface">
                Home Address
              </label>
              <input
                id="fam-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="pat-cond" className="font-label text-label-md text-on-surface">
              Primary Care Need
            </label>
            <select
              id="pat-cond"
              value={primaryCondition}
              onChange={(e) => setPrimaryCondition(e.target.value)}
              className="px-3.5 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            >
              {!PRIMARY_CARE_NEEDS.includes(
                primaryCondition as (typeof PRIMARY_CARE_NEEDS)[number]
              ) &&
                primaryCondition && <option value={primaryCondition}>{primaryCondition}</option>}
              {PRIMARY_CARE_NEEDS.map((need) => (
                <option key={need} value={need}>
                  {need}
                </option>
              ))}
            </select>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors"
            >
              Save Family Profile
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

interface FamilyReviewsViewProps {
  reviews: ReviewItem[];
  onSubmitReview: (payload: { rating: number; comment: string; nurseName: string }) => Promise<void>;
}

export function FamilyReviewsView({ reviews, onSubmitReview }: FamilyReviewsViewProps) {
  const [rating, setRating] = useState(5);
  const [nurseName, setNurseName] = useState('Farhana Rahman, RN');
  const [comment, setComment] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (comment.trim().length < 5) return;
    await onSubmitReview({ rating, comment, nurseName });
    setComment('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3500);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <section className="lg:col-span-5 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div>
          <h2 className="font-headline text-headline-sm text-on-surface">Rate Your Nurse</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Share feedback from completed home-care visits.
          </p>
        </div>

        {submittedNotice && (
          <div className="p-3 rounded bg-success-container text-on-success-container font-label text-label-md flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Thank you! Review published to nurse profile.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="rev-nurse" className="font-label text-label-md text-on-surface">
              Nurse
            </label>
            <select
              id="rev-nurse"
              value={nurseName}
              onChange={(e) => setNurseName(e.target.value)}
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="Farhana Rahman, RN">Farhana Rahman, RN</option>
              <option value="Nusrat Jahan, RN">Nusrat Jahan, RN</option>
              <option value="Mahmudul Hasan, RN">Mahmudul Hasan, RN</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-on-surface">Rating</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-1.5 rounded border border-outline-variant hover:bg-surface-muted"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating ? 'fill-primary text-primary' : 'text-on-surface-variant'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rev-comment" className="font-label text-label-md text-on-surface">
              Review Comment
            </label>
            <textarea
              id="rev-comment"
              rows={3}
              required
              minLength={5}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was your family's experience with punctuality, vitals tracking, and care?"
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            className="w-full px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors"
          >
            Submit Review
          </button>
        </form>
      </section>

      <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <h2 className="font-headline text-headline-sm text-on-surface">Community Reviews</h2>
        <div className="flex flex-col gap-4">
          {reviews.map((rev) => (
            <article
              key={rev.id}
              className="p-4 rounded-lg border border-outline-variant bg-surface-subtle flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-title-md text-on-surface">{rev.familyName}</h3>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    For {rev.nurseName || 'Farhana Rahman, RN'} · {rev.dateLabel}
                  </p>
                </div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star
                      key={idx}
                      className="w-4 h-4 fill-primary text-primary"
                      aria-hidden="true"
                    />
                  ))}
                </div>
              </div>
              <p className="font-body text-body-md text-on-surface">{rev.comment}</p>
              {rev.reply && (
                <div className="p-3 rounded bg-surface border border-outline-variant">
                  <p className="font-label text-label-sm text-primary">Nurse Reply</p>
                  <p className="font-body text-body-sm text-on-surface mt-0.5">{rev.reply}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
