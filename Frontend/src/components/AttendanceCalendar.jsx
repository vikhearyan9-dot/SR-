import React from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function buildMonthGrid(monthKey) {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) {
    return { label: '', cells: [] };
  }
  const [year, month] = monthKey.split('-').map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const startDow = firstDay.getDay();

  const cells = [];
  for (let i = 0; i < startDow; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }
  return {
    label: firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    cells,
  };
}

function SingleMonthCalendar({ monthKey, badge, statusMap, todayStr }) {
  const { label, cells } = buildMonthGrid(monthKey);

  let present = 0;
  let absent = 0;
  let holiday = 0;
  cells.forEach((c) => {
    if (!c) return;
    const st = statusMap.get(c.dateStr);
    if (st === 'present') present++;
    else if (st === 'absent') absent++;
    else if (st === 'holiday') holiday++;
  });

  return (
    <div className="paper-inset p-3.5 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
            {badge}
          </span>
          <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)]">{label}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-[4px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)] font-semibold">
            {present} Present
          </span>
          <span className="px-2.5 py-1 rounded-[4px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] text-[var(--status-err-text)] font-semibold">
            {absent} Absent
          </span>
          <span className="px-2.5 py-1 rounded-[4px] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-[var(--status-warn-text)] font-semibold">
            {holiday} Holiday
          </span>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 mb-2 text-center">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] py-1"
          >
            {w}
          </div>
        ))}
      </div>

      {/* Calendar days */}
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-10 rounded-[4px]" />;
          }
          const st = statusMap.get(cell.dateStr);
          const isToday = cell.dateStr === todayStr;

          let style =
            'bg-[var(--bg-surface)] border-[var(--border-edge)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]';
          let statusLabel = 'Not Marked';

          if (st === 'present') {
            style =
              'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)] font-semibold';
            statusLabel = 'Present';
          } else if (st === 'absent') {
            style =
              'bg-[var(--status-err-bg)] border-[var(--status-err-border)] text-[var(--status-err-text)] font-semibold';
            statusLabel = 'Absent';
          } else if (st === 'holiday') {
            style =
              'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-text)] font-semibold';
            statusLabel = 'Official Class Holiday';
          }

          return (
            <div
              key={cell.dateStr}
              title={`${cell.dateStr} — ${statusLabel}`}
              className={`h-10 rounded-[4px] border flex flex-col items-center justify-center text-xs transition relative ${style} ${
                isToday ? 'ring-2 ring-[var(--accent-primary)] ring-offset-1 ring-offset-[var(--bg-page)]' : ''
              }`}
            >
              <span>{cell.day}</span>
              {st && (
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                    st === 'present'
                      ? 'bg-[#2D5A43]'
                      : st === 'absent'
                      ? 'bg-[#8A3828]'
                      : 'bg-[#8C6823]'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function AttendanceCalendar({ currentMonthKey, prevMonthKey, records, totals }) {
  const statusMap = new Map();
  for (const r of records || []) {
    statusMap.set(r.date, r.status);
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const totalMarked = (totals?.present || 0) + (totals?.absent || 0);
  const rate = totalMarked > 0 ? Math.round(((totals?.present || 0) / totalMarked) * 100) : 100;

  return (
    <div className="paper-card p-6 sm:p-7">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] flex items-center justify-center">
            <CalendarIcon className="w-5 h-5 text-[var(--accent-primary)]" />
          </div>
          <div>
            <h2 className="font-luxury text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Attendance &amp; Presenty Calendar
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Previous month &amp; current month daily attendance breakdown
            </p>
          </div>
        </div>

        {/* Color Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs paper-inset px-4 py-2.5">
          <span className="flex items-center gap-2 text-[var(--status-ok-text)] font-semibold">
            <span className="w-3 h-3 rounded-[3px] bg-[#2D5A43]" />
            Green = Present
          </span>
          <span className="flex items-center gap-2 text-[var(--status-err-text)] font-semibold">
            <span className="w-3 h-3 rounded-[3px] bg-[#8A3828]" />
            Red = Absent
          </span>
          <span className="flex items-center gap-2 text-[var(--status-warn-text)] font-semibold">
            <span className="w-3 h-3 rounded-[3px] bg-[#A37B2D]" />
            Yellow = Official Class Holiday
          </span>
        </div>
      </div>

      {/* Overall Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="rounded-[6px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] p-4">
          <div className="text-xs font-medium text-[var(--status-ok-text)]">Total Present Days</div>
          <div className="text-2xl font-bold text-[var(--status-ok-text)] mt-1">{totals?.present || 0}</div>
        </div>
        <div className="rounded-[6px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] p-4">
          <div className="text-xs font-medium text-[var(--status-err-text)]">Total Absent Days</div>
          <div className="text-2xl font-bold text-[var(--status-err-text)] mt-1">{totals?.absent || 0}</div>
        </div>
        <div className="rounded-[6px] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] p-4">
          <div className="text-xs font-medium text-[var(--status-warn-text)]">Official Holidays</div>
          <div className="text-2xl font-bold text-[var(--status-warn-text)] mt-1">{totals?.holiday || 0}</div>
        </div>
        <div className="paper-inset p-4">
          <div className="text-xs font-medium text-[var(--text-secondary)]">Attendance Consistency</div>
          <div className="text-2xl font-bold text-[var(--text-primary)] mt-1">{rate}%</div>
        </div>
      </div>

      {/* Two-Month Calendar Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <SingleMonthCalendar
          monthKey={prevMonthKey}
          badge="Previous Month"
          statusMap={statusMap}
          todayStr={todayStr}
        />
        <SingleMonthCalendar
          monthKey={currentMonthKey}
          badge="This Month"
          statusMap={statusMap}
          todayStr={todayStr}
        />
      </div>
    </div>
  );
}
