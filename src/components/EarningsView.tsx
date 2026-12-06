import { useState } from 'react';
import { Download } from 'lucide-react';
import type { EarningEntry, WeeklyBarDay } from '../types';
import { formatBDT } from '../utils/currency';

interface EarningsViewProps {
  totalEarnings: number;
  payoutAccountBalance: number;
  weeklyDays: WeeklyBarDay[];
  ledger: EarningEntry[];
}

export function EarningsView({
  totalEarnings,
  payoutAccountBalance,
  weeklyDays,
  ledger,
}: EarningsViewProps) {
  const [selectedDay, setSelectedDay] = useState<WeeklyBarDay | null>(null);
  const weeklyTotal = weeklyDays.reduce((sum, d) => sum + d.amount, 0);
  const weeklyHours = weeklyDays.reduce((sum, d) => sum + d.hours, 0);

  function handleDownloadCsv() {
    const header = 'Booking Code,Date,Patient,Hours,Amount (BDT),Status\n';
    const rows = ledger
      .map(
        (entry) =>
          `${entry.bookingCode},"${entry.dateLabel}","${entry.patientName}",${entry.hours},${entry.amount.toFixed(0)},${entry.status}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'carenest-earnings-ledger.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Summary Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface-variant">Total Earnings</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {formatBDT(totalEarnings)}
          </p>
          <p className="font-body text-body-sm text-success">
            +{formatBDT(weeklyTotal)} this week
          </p>
        </article>
        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface-variant">This Week</span>
          <p className="font-headline text-headline-md text-primary tabular-nums">
            {formatBDT(weeklyTotal)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant tabular-nums">
            {weeklyHours.toFixed(1)} hrs across 7 days
          </p>
        </article>
        <article className="bg-surface border border-outline-variant rounded-lg p-5 flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface-variant">Payout Account</span>
          <p className="font-headline text-headline-md text-on-surface tabular-nums">
            {formatBDT(payoutAccountBalance)}
          </p>
          <p className="font-body text-body-sm text-on-surface-variant">
            City Bank •••• 4821 · Direct deposit
          </p>
        </article>
      </section>

      {/* Weekly Earnings Chart */}
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-sm text-on-surface">
              Weekly Earnings Breakdown
            </h2>
            <p className="font-body text-body-sm text-on-surface-variant">
              {selectedDay
                ? `${selectedDay.day}: ${formatBDT(selectedDay.amount)} earned over ${selectedDay.hours} hrs`
                : 'Select a bar to inspect daily shift revenue.'}
            </p>
          </div>
          <span className="font-mono text-title-md text-primary tabular-nums">
            {formatBDT(weeklyTotal)}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-3 items-end h-44 pt-6 border-b border-outline-variant pb-3">
          {weeklyDays.map((item) => {
            const isSelected = selectedDay?.day === item.day;
            const barClass = isSelected
              ? 'bg-primary-hover'
              : item.variant === 'primary'
                ? 'bg-primary hover:bg-primary-hover'
                : item.variant === 'container'
                  ? 'bg-primary-container hover:bg-primary/40'
                  : 'bg-surface-muted hover:bg-outline';

            return (
              <button
                key={item.day}
                type="button"
                onClick={() => setSelectedDay(isSelected ? null : item)}
                className="flex flex-col items-center gap-2 h-full justify-end group"
              >
                <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                  {formatBDT(item.amount)}
                </span>
                <div className={`w-full rounded-t transition-colors ${item.heightClass} ${barClass}`} />
                <span className="font-label text-label-md text-on-surface-variant group-hover:text-on-surface">
                  {item.day}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Payout Ledger */}
      <section className="bg-surface border border-outline-variant rounded-lg p-6 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-headline text-headline-sm text-on-surface">Shift Payout Ledger</h3>
            <p className="font-body text-body-sm text-on-surface-variant">
              Itemized earnings per verified home-care shift.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-outline text-on-surface font-label text-label-md hover:bg-surface-muted transition-colors whitespace-nowrap self-start"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download CSV</span>
          </button>
        </div>

        {ledger.length === 0 ? (
          <div className="py-10 text-center flex flex-col items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-subtle">
            <p className="font-title text-title-md text-on-surface">No earnings recorded yet</p>
            <p className="font-body text-body-sm text-on-surface-variant">
              Accept a booking request or complete a shift to automatically add earnings here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant text-on-surface-variant font-label text-label-md">
                  <th className="py-3 pr-4">Booking</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Patient</th>
                  <th className="py-3 pr-4 text-right">Hours</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant text-body-sm">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-surface-subtle transition-colors">
                    <td className="py-3 pr-4 font-mono text-mono-md text-on-surface tabular-nums">
                      {entry.bookingCode}
                    </td>
                    <td className="py-3 pr-4 text-on-surface-variant tabular-nums">
                      {entry.dateLabel}
                    </td>
                    <td className="py-3 pr-4 font-medium text-on-surface">{entry.patientName}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">{entry.hours}h</td>
                    <td className="py-3 pr-4 text-right font-mono text-primary tabular-nums">
                      {formatBDT(entry.amount)}
                    </td>
                    <td className="py-3 text-right">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          entry.status === 'Paid'
                            ? 'bg-success-container text-on-success-container'
                            : entry.status === 'Processing'
                              ? 'bg-warning-container text-on-warning-container'
                              : 'bg-surface-muted text-on-surface-variant'
                        }`}
                      >
                        {entry.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
