import { useEffect, useState } from 'react';
import { Clock, MapPin, CheckSquare, Square, FileText, LogOut, Play } from 'lucide-react';
import type { ActiveShift, NavSection } from '../types';
import { formatBDT } from '../utils/currency';
import { Avatar } from './Avatar';

interface AttendanceViewProps {
  activeShift: ActiveShift;
  onToggleTask: (taskId: string) => void;
  onToggleClockIn: () => void;
  onAddTask: (label: string, scheduledTime: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function AttendanceView({
  activeShift,
  onToggleTask,
  onToggleClockIn,
  onAddTask,
  onNavigate,
}: AttendanceViewProps) {
  const [secondsTick, setSecondsTick] = useState(0);
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newTaskTime, setNewTaskTime] = useState('03:30 PM');

  useEffect(() => {
    if (!activeShift.clockedIn) return;
    const interval = window.setInterval(() => {
      setSecondsTick((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [activeShift.clockedIn]);

  const totalSeconds = activeShift.elapsedMinutes * 60 + secondsTick;
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const formattedTimer = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const completedCount = activeShift.tasks.filter((t) => t.completed).length;

  function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newTaskLabel.trim();
    if (!trimmed) return;
    onAddTask(trimmed, newTaskTime.trim() || '04:00 PM');
    setNewTaskLabel('');
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top Active Shift Summary Card */}
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <Avatar
            src={activeShift.patientAvatarUrl}
            alt={activeShift.patientName}
            initials="AK"
            sizeClass="w-14 h-14"
          />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-headline text-headline-sm text-on-surface">
                {activeShift.patientName} ({activeShift.patientAge} yrs)
              </h2>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${
                  activeShift.clockedIn
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-surface-muted text-on-surface-variant'
                }`}
              >
                {activeShift.clockedIn ? 'Clocked In' : 'Shift Closed'}
              </span>
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Family Contact: {activeShift.familyContact} • {activeShift.address}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-body-sm text-on-surface-variant">
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                {activeShift.dateLabel} · {activeShift.timeRange}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
                {activeShift.locationVerified ? 'Location verified at residence' : 'Pending verification'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4 lg:pt-0 border-t lg:border-t-0 border-outline-variant">
          <div className="px-4 py-2.5 rounded bg-surface-subtle border border-outline-variant flex flex-col">
            <span className="font-label text-label-sm text-on-surface-variant">
              Shift Elapsed
            </span>
            <span className="font-mono text-headline-sm text-on-surface tabular-nums">
              {formattedTimer}
            </span>
            <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
              Checked in {activeShift.clockInTime}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onToggleClockIn}
              className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded font-label text-label-lg transition-colors whitespace-nowrap ${
                activeShift.clockedIn
                  ? 'border border-error text-error hover:bg-error-container'
                  : 'bg-primary text-on-primary hover:bg-primary-hover'
              }`}
            >
              {activeShift.clockedIn ? (
                <>
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  <span>Clock Out Shift</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" aria-hidden="true" />
                  <span>Resume Shift</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('care-reports')}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded bg-primary-container text-on-primary-container font-label text-label-md hover:bg-secondary transition-colors whitespace-nowrap"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>File Care Report</span>
            </button>
          </div>
        </div>
      </section>

      {/* Care Checklist & Attendance Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-title text-title-md text-on-surface">Shift Care Checklist</h3>
              <p className="font-body text-body-sm text-on-surface-variant">
                Mark each protocol complete as care is delivered during the visit.
              </p>
            </div>
            <span className="font-mono text-mono-md text-primary tabular-nums">
              {completedCount}/{activeShift.tasks.length} Done
            </span>
          </div>

          <div className="flex flex-col gap-2.5">
            {activeShift.tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => onToggleTask(task.id)}
                className={`w-full text-left p-3.5 rounded-lg border transition-colors flex items-center justify-between gap-3 ${
                  task.completed
                    ? 'bg-primary-container/40 border-primary/30 text-on-surface'
                    : 'bg-surface-subtle border-outline-variant text-on-surface hover:bg-surface-muted'
                }`}
              >
                <span className="flex items-center gap-3">
                  {task.completed ? (
                    <CheckSquare className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  )}
                  <span
                    className={`font-body text-body-md ${
                      task.completed ? 'line-through text-on-surface-variant' : 'text-on-surface'
                    }`}
                  >
                    {task.label}
                  </span>
                </span>
                <span className="font-mono text-mono-md text-on-surface-variant tabular-nums shrink-0">
                  {task.scheduledTime}
                </span>
              </button>
            ))}
          </div>

          <form
            onSubmit={handleAddTask}
            className="pt-3 border-t border-outline-variant flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={newTaskLabel}
              onChange={(e) => setNewTaskLabel(e.target.value)}
              placeholder="Add shift observation or care task..."
              className="flex-1 px-3 py-2 rounded border border-outline bg-surface-subtle font-body text-body-md text-on-surface focus:outline-none focus:border-primary"
            />
            <input
              type="text"
              value={newTaskTime}
              onChange={(e) => setNewTaskTime(e.target.value)}
              aria-label="Scheduled time"
              className="w-full sm:w-28 px-3 py-2 rounded border border-outline bg-surface-subtle font-mono text-mono-md text-on-surface focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-hover transition-colors whitespace-nowrap"
            >
              Add Task
            </button>
          </form>
        </section>

        {/* Attendance Verification & Payout Card */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
            <h3 className="font-title text-title-md text-on-surface">Attendance Log</h3>
            <div className="flex flex-col divide-y divide-outline-variant">
              <div className="py-2.5 flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">Scheduled Window</span>
                <span className="font-mono text-on-surface tabular-nums">
                  {activeShift.timeRange}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">Actual Clock-In</span>
                <span className="font-mono text-success tabular-nums">
                  {activeShift.clockInTime} (On Time)
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">Geofence Status</span>
                <span className="font-label text-primary">Gulshan 2 Verified</span>
              </div>
              <div className="py-2.5 flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">Shift Earnings</span>
                <span className="font-mono text-primary tabular-nums">
                  {formatBDT(activeShift.shiftPayout)}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
