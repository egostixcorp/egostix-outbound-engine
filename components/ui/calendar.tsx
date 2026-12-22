'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface DateRange {
  from?: Date;
  to?: Date;
}

interface CalendarProps {
  mode?: 'single' | 'range';
  selected?: Date | DateRange;
  onSelect?: (value: any) => void;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a?: Date, b?: Date): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function Calendar({
  mode = 'range',
  selected,
  onSelect,
  className,
}: CalendarProps) {
  const initialDate =
    mode === 'single'
      ? (selected as Date | undefined) || new Date()
      : (selected as DateRange | undefined)?.from || new Date();

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  const today = useMemo(() => startOfDay(new Date()), []);

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ date: Date; outside: boolean }> = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      cells.push({
        date: new Date(viewYear, viewMonth, -i),
        outside: true,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        date: new Date(viewYear, viewMonth, d),
        outside: false,
      });
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date;
      cells.push({
        date: new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1),
        outside: true,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (day: Date) => {
    const clicked = startOfDay(day);
    if (mode === 'single') {
      onSelect?.(clicked);
      return;
    }

    const current = (selected as DateRange | undefined) || {};
    if (!current.from || (current.from && current.to)) {
      onSelect?.({ from: clicked, to: undefined });
      return;
    }

    if (clicked.getTime() < startOfDay(current.from).getTime()) {
      onSelect?.({ from: clicked, to: startOfDay(current.from) });
    } else {
      onSelect?.({ from: startOfDay(current.from), to: clicked });
    }
  };

  const rangeFrom = mode === 'range' ? (selected as DateRange | undefined)?.from : undefined;
  const rangeTo = mode === 'range' ? (selected as DateRange | undefined)?.to : undefined;
  const singleDate = mode === 'single' ? (selected as Date | undefined) : undefined;

  return (
    <div className={cn('w-[256px] select-none', className)}>
      <div className="flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Previous month"
          className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50 hover:text-[#0f172a]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <div className="text-xs font-semibold text-[#0f172a]">
          {MONTHS[viewMonth]} {viewYear}
        </div>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Next month"
          className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-[#e2e8f0] bg-white text-[#475569] hover:bg-slate-50 hover:text-[#0f172a]"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="h-7 flex items-center justify-center text-[10px] font-semibold text-[#64748b]"
          >
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-0.5">
        {days.map(({ date, outside }, idx) => {
          const isStart = isSameDay(date, rangeFrom) || isSameDay(date, singleDate);
          const isEnd = isSameDay(date, rangeTo);
          const inRange =
            mode === 'range' &&
            rangeFrom &&
            rangeTo &&
            startOfDay(date).getTime() > startOfDay(rangeFrom).getTime() &&
            startOfDay(date).getTime() < startOfDay(rangeTo).getTime();
          const isToday = isSameDay(date, today);

          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleDayClick(date)}
              className={cn(
                'h-8 w-full text-[11px] font-medium flex items-center justify-center rounded-md transition-colors',
                outside ? 'text-slate-300 hover:bg-slate-50' : 'text-[#0f172a] hover:bg-slate-100',
                inRange && 'bg-slate-100 text-[#0f172a] rounded-none',
                (isStart || isEnd) && 'bg-[#0f172a] text-white hover:bg-[#1e293b] font-semibold',
                isToday && !isStart && !isEnd && 'ring-1 ring-[#2563eb]/50 font-semibold text-[#2563eb]'
              )}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}
