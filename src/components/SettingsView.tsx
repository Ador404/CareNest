import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { NurseSettings } from '../types';

interface SettingsViewProps {
  isAvailable: boolean;
  onToggleAvailability: () => void;
  settings: NurseSettings;
  onUpdateSettings: (next: NurseSettings) => void;
  onResetDemoData: () => void;
}

export function SettingsView({
  isAvailable,
  onToggleAvailability,
  settings,
  onUpdateSettings,
  onResetDemoData,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState(false);

  function updateField<K extends keyof NurseSettings>(key: K, value: NurseSettings[K]) {
    onUpdateSettings({ ...settings, [key]: value });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="max-w-3xl flex flex-col gap-6">
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">Shift & Portal Settings</h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              Control your booking visibility, alerts, and preferred shift hours.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-md">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Saved
            </span>
          )}
        </div>

        <div className="flex flex-col divide-y divide-outline-variant">
          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">Available for New Shifts</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Show your profile in family search results for upcoming home care bookings.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleAvailability}
              className={`px-4 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                isAvailable
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-surface-muted text-on-surface-variant border border-outline'
              }`}
            >
              {isAvailable ? 'Available' : 'Unavailable'}
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">
                Instant Booking Notifications
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Receive immediate alerts when a family submits a new shift request.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Instant Booking Notifications"
              checked={settings.instantBookingNotifications}
              onChange={(e) =>
                updateField('instantBookingNotifications', e.target.checked)
              }
              className="w-5 h-5 rounded border-outline text-primary focus:ring-primary cursor-pointer"
            />
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">SMS Shift Reminders</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Send a reminder 90 minutes before each scheduled home visit.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="SMS Shift Reminders"
              checked={settings.smsShiftReminders}
              onChange={(e) => updateField('smsShiftReminders', e.target.checked)}
              className="w-5 h-5 rounded border-outline text-primary focus:ring-primary cursor-pointer"
            />
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">
                Auto-Share Filed Care Reports
              </p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Deliver submitted vitals and daily notes to the primary family contact immediately.
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Auto-Share Filed Care Reports"
              checked={settings.autoShareCareReports}
              onChange={(e) => updateField('autoShareCareReports', e.target.checked)}
              className="w-5 h-5 rounded border-outline text-primary focus:ring-primary cursor-pointer"
            />
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">Preferred Shift Window</p>
              <p className="font-body text-body-sm text-on-surface-variant">
                Default daily hours highlighted to families requesting care.
              </p>
            </div>
            <select
              value={settings.preferredShiftWindow}
              onChange={(e) =>
                updateField(
                  'preferredShiftWindow',
                  e.target.value as NurseSettings['preferredShiftWindow']
                )
              }
              className="px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="Morning (07:00–15:00)">Morning (07:00–15:00)</option>
              <option value="Daytime (09:00–17:00)">Daytime (09:00–17:00)</option>
              <option value="Evening (14:00–22:00)">Evening (14:00–22:00)</option>
              <option value="Flexible">Flexible</option>
            </select>
          </div>

          <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-title text-title-md text-on-surface">Maximum Travel Radius</p>
              <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
                Currently accepting shifts within {settings.maxTravelRadiusKm} km of Gulshan 2.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={3}
                max={25}
                value={settings.maxTravelRadiusKm}
                onChange={(e) => updateField('maxTravelRadiusKm', Number(e.target.value))}
                className="accent-primary cursor-pointer"
              />
              <span className="font-mono text-mono-md text-on-surface w-12 text-right tabular-nums">
                {settings.maxTravelRadiusKm} km
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-title text-title-md text-on-surface">Reset Sample Portal Data</h3>
          <p className="font-body text-body-sm text-on-surface-variant">
            Restore initial booking requests, shift tasks, and care reports.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex items-center gap-2 px-4 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Reset Data</span>
        </button>
      </section>
    </div>
  );
}
