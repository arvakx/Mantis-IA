import { calculatePreventiveSchedule, calculatePreventiveState, type PreventiveTrigger } from './preventive-maintenance';
function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  return JSON.stringify(value);
}
export function optionalNumber(value: unknown): number | null {
  if (toText(value).trim() === '') return null;
  const n = Number(value); return Number.isFinite(n) && n >= 0 ? n : null;
}
export function validDay(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : null;
}
export function dayInZone(date = new Date(), timezone = 'America/Bogota') {
  return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export type OperationalPlan = {
  trigger_type: PreventiveTrigger; interval_usage: number | null; interval_days: number | null;
  last_completed_usage: number | null; last_completed_at: string | null; lead_usage: number; lead_days: number;
  current_value: number | null; last_reading_at: string | null; reading_max_age_days: number;
  next_due_usage?: number | null; next_due_at?: string | null;
};
export function planAssessment(p: OperationalPlan, today: string) {
  const input = { trigger: p.trigger_type, intervalUsage: p.interval_usage, intervalDays: p.interval_days,
    lastCompletedUsage: p.last_completed_usage, lastCompletedAt: p.last_completed_at, leadUsage: p.lead_usage, leadDays: p.lead_days,
    dueUsage: p.next_due_usage ?? null, dueAt: p.next_due_at ?? null };
  const schedule = calculatePreventiveSchedule(input); const reasons: string[] = [];
  if (p.trigger_type !== 'calendar') {
    if (schedule.nextDueUsage === null || p.current_value === null) reasons.push('Falta lectura o base de uso');
    if (!p.last_reading_at || (Date.parse(today) - Date.parse(p.last_reading_at.slice(0, 10))) / 86400000 > p.reading_max_age_days) reasons.push('Lectura desactualizada');
  }
  if (p.trigger_type !== 'usage' && schedule.nextDueAt === null) reasons.push('Falta fecha base');
  const knownState = calculatePreventiveState(input, { today, usage: p.current_value });
  return { state: reasons.length && knownState !== 'overdue' ? 'unknown' : knownState ?? 'unknown', reasons };
}
export function nextFixedDate(previousDue: string, intervalDays: number, performedDay: string) {
  const base = Date.parse(previousDue), done = Date.parse(performedDay), span = intervalDays * 86400000;
  if (!validDay(previousDue) || !validDay(performedDay) || !(span > 0)) throw new Error('Calendario inválido');
  return new Date(base + Math.max(1, Math.floor((done - base) / span) + 1) * span).toISOString().slice(0, 10);
}
export function parseAssetCsv(input: string) {
  if (input.length > 1_000_000) throw new Error('El CSV supera 1 MB. Divide la importación.');
  const delimiter = input.split(/\r?\n/)[0]?.includes(';') ? ';' : ',';
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false;
  const source = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') { if (quoted && source[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && (c === delimiter || c === '\n')) { row.push(cell.trim()); cell = ''; if (c === '\n') { if (row.some(Boolean)) rows.push(row); row = []; } }
    else cell += c;
  }
  if (quoted) throw new Error('Comillas sin cerrar en el CSV.');
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  const headers = rows.shift()?.map(h => h.toLowerCase()) ?? [];
  if (!['codigo', 'nombre', 'tipo'].every(h => headers.includes(h))) throw new Error('Columnas necesarias: codigo,nombre,tipo. Opcionales: ubicacion,fabricante,modelo,serie.');
  if (!rows.length || rows.length > 200) throw new Error('Importa entre 1 y 200 equipos por lote.');
  const seen = new Set<string>();
  return rows.map((cells, i) => {
    const get = (name: string) => cells[headers.indexOf(name)] ?? '';
    const item = { code: get('codigo').toUpperCase(), name: get('nombre'), type: get('tipo'), location: get('ubicacion'), manufacturer: get('fabricante'), model: get('modelo'), serialNumber: get('serie') };
    if (!item.code || !item.name || !item.type || item.code.length > 30 || Object.values(item).some(v => v.length > 160)) throw new Error(`Fila ${i + 2}: código, nombre o tipo inválido.`);
    if (seen.has(item.code)) throw new Error(`Código duplicado: ${item.code}.`);
    seen.add(item.code); return item;
  });
}
export function csvCell(value: unknown) {
  let text = toText(value); if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
