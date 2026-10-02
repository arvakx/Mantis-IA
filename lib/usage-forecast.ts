import type { Machine } from '@/lib/machines';
import type { MeterReading } from '@/lib/meter-readings';

/**
 * Estimación de la fecha del próximo servicio a partir del ritmo de uso.
 *
 * Modelo: uso constante (horas por día) calculado con datos registrados.
 *   ritmo = Δhoras / Δdías
 *   días hasta el servicio = horas restantes / ritmo
 * Es una proyección lineal, no una predicción de falla.
 */

const DAY_MS = 86_400_000;
const MIN_SPAN_DAYS = 1;
const MAX_BASE_AGE_DAYS = 365 * 2;

const MONTHS: Record<string, number> = {
  ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, sep: 8, set: 8, oct: 9, nov: 10, dic: 11,
};

/** Interpreta fechas como «14 jun 2026», «30 de sept de 2026», «30/09/2026» o ISO. */
export function parseSpanishDate(value: string): Date | null {
  const text = value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!text) return null;

  const numeric = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (numeric) {
    const date = new Date(Number(numeric[3]), Number(numeric[2]) - 1, Number(numeric[1]));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const named = text.replace(/\./g, '').replace(/\bde\b/g, ' ').replace(/\s+/g, ' ').match(/^(\d{1,2}) ([a-z]{3,}) (\d{4})$/);
  if (named) {
    const month = MONTHS[named[2].slice(0, 3)];
    if (month === undefined) return null;
    return new Date(Number(named[3]), month, Number(named[1]));
  }

  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  return null;
}

export type UsageRate = {
  hoursPerDay: number;
  basis: 'lecturas' | 'ultimo-servicio';
  spanDays: number;
};

export function estimateDailyUsage(
  machine: Pick<Machine, 'hours' | 'lastServiceHours' | 'lastService'>,
  readings: readonly Pick<MeterReading, 'currentHours' | 'previousHours' | 'recordedAt'>[],
  now: Date = new Date(),
): UsageRate | null {
  // 1. Preferir lecturas trazables: primera y última lectura registradas.
  const dated = readings
    .map((reading) => ({ ...reading, time: Date.parse(reading.recordedAt) }))
    .filter((reading) => Number.isFinite(reading.time))
    .sort((a, b) => a.time - b.time);
  if (dated.length >= 2) {
    const first = dated[0];
    const last = dated[dated.length - 1];
    const spanDays = (last.time - first.time) / DAY_MS;
    const addedHours = last.currentHours - first.previousHours;
    const baseAgeDays = (now.getTime() - last.time) / DAY_MS;
    if (spanDays >= MIN_SPAN_DAYS && addedHours > 0 && baseAgeDays >= 0 && baseAgeDays <= MAX_BASE_AGE_DAYS) {
      return { hoursPerDay: addedHours / spanDays, basis: 'lecturas', spanDays };
    }
  }

  // 2. Si no hay suficientes lecturas: horas acumuladas desde la fecha del último servicio.
  const serviceDate = parseSpanishDate(machine.lastService);
  const usedHours = machine.hours - machine.lastServiceHours;
  if (serviceDate && usedHours > 0) {
    const spanDays = (now.getTime() - serviceDate.getTime()) / DAY_MS;
    if (spanDays >= MIN_SPAN_DAYS && spanDays <= MAX_BASE_AGE_DAYS) {
      return { hoursPerDay: usedHours / spanDays, basis: 'ultimo-servicio', spanDays };
    }
  }
  return null;
}

export type ServiceForecast =
  | { kind: 'due' }
  | { kind: 'unknown' }
  | { kind: 'date'; date: Date; days: number; rate: UsageRate }
  | { kind: 'long-term'; days: number; rate: UsageRate };

export function formatForecastDate(date: Date, now: Date = new Date()) {
  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' as const } : {}),
  }).format(date);
}

export function forecastNextService(
  remainingHours: number,
  rate: UsageRate | null,
  now: Date = new Date(),
): ServiceForecast {
  if (remainingHours <= 0) return { kind: 'due' };
  if (!rate || rate.hoursPerDay <= 0) return { kind: 'unknown' };
  const days = remainingHours / rate.hoursPerDay;
  if (days > 365) return { kind: 'long-term', days, rate };
  return { kind: 'date', days, rate, date: new Date(now.getTime() + days * DAY_MS) };
}
