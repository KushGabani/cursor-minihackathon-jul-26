/**
 * Calendar helpers adapted from CalendarCN patterns — month grid + all-day
 * bill events — without the infinite-scroll / popover chrome.
 */

import {
  addDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";

import { isoToEpoch } from "@/lib/dates";
import type { BillInShifts } from "@/lib/engine/bills";
import type { WeekdayRhythmPoint } from "@/lib/engine/insights";

export interface CalendarBillEvent {
  id: string;
  title: string;
  amount: number;
  start: Date;
  end: Date;
  movable: boolean;
  paid: boolean;
}

export function isoToDate(iso: string): Date {
  return new Date(isoToEpoch(iso));
}

export function billsToEvents(bills: BillInShifts[]): CalendarBillEvent[] {
  return bills
    .filter((bill) => !bill.paid)
    .map((bill) => {
      const start = isoToDate(bill.dueDate);
      return {
        id: bill.id,
        title: bill.name,
        amount: bill.amount,
        start,
        end: start,
        movable: bill.movable,
        paid: bill.paid,
      };
    });
}

export function monthCells(month: Date): Date[] {
  const start = startOfWeek(startOfMonth(month), { weekStartsOn: 0 });
  const end = endOfWeek(endOfMonth(month), { weekStartsOn: 0 });
  return eachDayOfInterval({ start, end });
}

export function heatForDate(date: Date, rhythm: WeekdayRhythmPoint[]): number {
  const point = rhythm.find((row) => row.weekday === date.getDay());
  return point?.heat ?? 0;
}

export function eventsOnDate(events: CalendarBillEvent[], date: Date): CalendarBillEvent[] {
  return events.filter((event) => isSameDay(event.start, date));
}

export function monthLabel(date: Date): string {
  return format(date, "MMMM yyyy");
}

export function shiftMonth(date: Date, delta: number): Date {
  return addDays(startOfMonth(date), delta * 32);
}

export { isSameMonth, isSameDay, format };
