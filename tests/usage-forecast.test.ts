import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateDailyUsage, forecastNextService, formatForecastDate, parseSpanishDate } from '../lib/usage-forecast';

void test('interpreta los formatos de fecha usados en Mantis', () => {
  assert.deepEqual(parseSpanishDate('14 jun 2026'), new Date(2026, 5, 14));
  assert.deepEqual(parseSpanishDate('30 de sept de 2026'), new Date(2026, 8, 30));
  assert.deepEqual(parseSpanishDate('02 ago. 2026'), new Date(2026, 7, 2));
  assert.deepEqual(parseSpanishDate('30/09/2026'), new Date(2026, 8, 30));
  assert.equal(parseSpanishDate('Sin servicio registrado'), null);
  assert.equal(parseSpanishDate('Fecha no documentada'), null);
});

void test('ritmo desde el último servicio: 300 h en 30 días = 10 h/día', () => {
  const rate = estimateDailyUsage({ hours: 1300, lastServiceHours: 1000, lastService: '01 sep 2026' }, [], new Date(2026, 9, 1));
  assert.equal(rate?.basis, 'ultimo-servicio');
  assert.equal(rate?.hoursPerDay, 10);
});

void test('las lecturas trazables tienen prioridad sobre la fecha del servicio', () => {
  const readings = [
    { previousHours: 1000, currentHours: 1040, recordedAt: '2026-09-01T12:00:00Z' },
    { previousHours: 1040, currentHours: 1080, recordedAt: '2026-09-05T12:00:00Z' },
  ];
  const rate = estimateDailyUsage({ hours: 1080, lastServiceHours: 900, lastService: '01 ago 2026' }, readings, new Date(2026, 8, 6));
  assert.equal(rate?.basis, 'lecturas');
  assert.equal(rate?.hoursPerDay, 20);
});

void test('sin datos suficientes no inventa una fecha', () => {
  assert.equal(estimateDailyUsage({ hours: 100, lastServiceHours: 0, lastService: 'Sin servicio registrado' }, []), null);
  assert.deepEqual(forecastNextService(50, null), { kind: 'unknown' });
});

void test('servicio vencido no proyecta fecha', () => {
  assert.deepEqual(forecastNextService(-47, { hoursPerDay: 5, basis: 'ultimo-servicio', spanDays: 30 }), { kind: 'due' });
});

void test('65 h restantes a 6,5 h/día son 10 días', () => {
  const now = new Date(2026, 8, 30);
  const forecast = forecastNextService(65, { hoursPerDay: 6.5, basis: 'lecturas', spanDays: 7 }, now);
  assert.equal(forecast.kind, 'date');
  if (forecast.kind === 'date') {
    assert.equal(forecast.days, 10);
    assert.deepEqual(forecast.date, new Date(2026, 9, 10));
  }
});

void test('no calcula el ritmo con una base de más de dos años', () => {
  const staleReadings = [
    { previousHours: 100, currentHours: 110, recordedAt: '2022-01-01T12:00:00Z' },
    { previousHours: 110, currentHours: 120, recordedAt: '2022-01-03T12:00:00Z' },
  ];
  assert.equal(estimateDailyUsage(
    { hours: 120, lastServiceHours: 100, lastService: '01 ene 2022' },
    staleReadings,
    new Date(2026, 9, 1),
  ), null);
});

void test('una proyeccion superior a 365 dias se identifica como mas de un año', () => {
  const forecast = forecastNextService(500, { hoursPerDay: 1, basis: 'lecturas', spanDays: 30 }, new Date(2026, 9, 1));
  assert.equal(forecast.kind, 'long-term');
  if (forecast.kind === 'long-term') assert.equal(forecast.days, 500);
});

void test('una base de exactamente dos años sigue siendo utilizable', () => {
  const rate = estimateDailyUsage(
    { hours: 830, lastServiceHours: 100, lastService: '02 oct 2024' },
    [],
    new Date(2026, 9, 1),
  );
  assert.equal(rate?.basis, 'ultimo-servicio');
});

void test('la fecha estimada incluye el año solo cuando cambia de año', () => {
  const sameYear = formatForecastDate(new Date(2026, 10, 5), new Date(2026, 9, 1));
  const nextYear = formatForecastDate(new Date(2027, 0, 5), new Date(2026, 9, 1));
  assert.doesNotMatch(sameYear, /2026/);
  assert.match(nextYear, /2027/);
});
