import type { Machine } from '@/lib/machines';
import type { ConsequenceCategory, TaskStrategy } from '@/lib/maintenance-cases';

/**
 * Puerta de calidad RCM.
 *
 * Todas las reglas son deterministas y explicables: no son IA ni un diagnóstico.
 * Verifican que la cadena RCM exista con un mínimo de detalle y señalan
 * incoherencias típicas para que el técnico revisor las confirme o corrija.
 */

export type CaseQualityInput = {
  functionalFailure: string;
  failureMode: string;
  failureCause: string;
  failureEffect: string;
  consequences: ConsequenceCategory[];
  consequenceReason: string;
  proposedTask: string;
  taskStrategy: TaskStrategy;
  intervalTrigger: string;
  source: string;
};

export type CaseQualityMachine = Pick<Machine, 'function' | 'performanceStandard' | 'dataStatus' | 'source'>;

export type QualityCheck = {
  label: string;
  complete: boolean;
  /** Qué falta para cumplir el criterio. Solo se muestra si está incompleto. */
  hint: string;
};

export type CoherenceWarning = {
  id: string;
  message: string;
};

export const MIN_DETAIL_WORDS = 4;

const STOP_WORDS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'y', 'o', 'u', 'a', 'en', 'por', 'para',
  'con', 'sin', 'se', 'que', 'su', 'sus', 'es', 'lo', 'le', 'no', 'si', 'más', 'mas', 'muy', 'cada', 'sobre',
]);

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function words(text: string) {
  return normalize(text).split(' ').filter((word) => word.length >= 2);
}

/** Palabra con al menos una vocal: descarta cadenas como "asdf" o "xxxx". */
function looksLikeWord(word: string) {
  return /[aeiou]/.test(word) && !/^(.)\1+$/.test(word) && !/[^aeiou\d]{5,}/.test(word);
}

/**
 * Un texto tiene detalle suficiente cuando contiene al menos `minWords`
 * palabras reales y distintas. No evalúa si es técnicamente correcto.
 */
export function hasDetail(text: string, minWords = MIN_DETAIL_WORDS) {
  const realWords = words(text).filter(looksLikeWord);
  return new Set(realWords).size >= minWords;
}

function sameText(a: string, b: string) {
  const left = normalize(a);
  return left.length > 0 && left === normalize(b);
}

function keywordStems(text: string) {
  return new Set(
    words(text)
      .filter((word) => word.length >= 5 && !STOP_WORDS.has(word))
      .map((word) => word.slice(0, 5)),
  );
}

function sharesKeyword(a: string, b: string) {
  const stems = keywordStems(b);
  return [...keywordStems(a)].some((stem) => stems.has(stem));
}

const STRATEGIES_WITHOUT_INTERVAL: TaskStrategy[] = ['Operar hasta fallar', 'Rediseño'];
const MEASURABLE_LIMIT = /(bar|psi|kpa|mpa|°|grados|celsius|mm|micr|db|vibraci|temperatura|presi|nivel|caudal|amper|volt|rpm|%|Δ|delta|desgaste|espesor|holgura|ruido)/i;
const TIME_UNIT = /(\bh\b|horas?|d[ií]as?|semanas?|mes(es)?|años?|ciclos?|turnos?|km|\d\s*h)/i;
const TRACEABLE_SOURCE = /(manual|fabricante|norma|iso|historial|registro|medici|medida|orden|ot[\s-]?\d|ficha|cat[aá]logo|t[eé]cnico|docente|inspecci|prueba)/i;

export function evaluateCaseQuality(form: CaseQualityInput, machine: CaseQualityMachine | undefined): QualityCheck[] {
  const performance = machine?.performanceStandard.trim() ?? '';
  const intervalNeedsNumber = !STRATEGIES_WITHOUT_INTERVAL.includes(form.taskStrategy);

  return [
    {
      label: 'Función y desempeño específicos',
      complete: Boolean(machine?.function.trim() && performance && !performance.toLowerCase().includes('pendiente')),
      hint: 'Registra en la ficha del activo un estándar de desempeño medible.',
    },
    {
      label: 'Datos base validados y con fuente',
      complete: Boolean(machine?.dataStatus === 'Validado' && machine.source.trim() && machine.source !== 'Sin fuente documentada'),
      hint: 'La ficha del activo debe estar en estado «Validado» y con fuente.',
    },
    {
      label: 'Falla funcional descrita',
      complete: hasDetail(form.functionalFailure),
      hint: `Describe qué deja de cumplir la máquina (mínimo ${MIN_DETAIL_WORDS} palabras).`,
    },
    {
      label: 'Modo y causa de falla',
      complete: hasDetail(form.failureMode, 3)
        && hasDetail(form.failureCause, 3)
        && !sameText(form.failureMode, form.failureCause)
        && !sameText(form.failureMode, form.functionalFailure),
      hint: 'Modo y causa deben estar descritos y ser distintos entre sí y de la falla funcional.',
    },
    {
      label: 'Efecto observable explicado',
      complete: hasDetail(form.failureEffect),
      hint: 'Explica qué percibe el operador cuando ocurre la falla.',
    },
    {
      label: 'Consecuencia justificada',
      complete: form.consequences.length > 0 && hasDetail(form.consequenceReason),
      hint: 'Marca al menos una consecuencia y justifica por qué aplica.',
    },
    {
      label: 'Política o tarea propuesta',
      complete: Boolean(form.taskStrategy) && hasDetail(form.proposedTask),
      hint: 'Describe una acción concreta y elige la estrategia RCM.',
    },
    {
      label: 'Intervalo o disparador definido',
      complete: intervalNeedsNumber ? /\d/.test(form.intervalTrigger) : hasDetail(form.intervalTrigger, 2),
      hint: intervalNeedsNumber
        ? 'Incluye un valor numérico: horas, días o un límite medido.'
        : 'Explica brevemente por qué no se fija un intervalo.',
    },
    {
      label: 'Fuente técnica trazable',
      complete: hasDetail(form.source, 2),
      hint: 'Indica de dónde sale la decisión: manual, historial, medición o técnico.',
    },
  ];
}

/**
 * Advertencias de coherencia: no bloquean el guardado, orientan la revisión humana.
 */
export function findCoherenceWarnings(form: CaseQualityInput): CoherenceWarning[] {
  const warnings: CoherenceWarning[] = [];
  const has = (text: string) => normalize(text).length > 0;

  if (form.consequences.includes('Seguridad') && form.taskStrategy === 'Operar hasta fallar') {
    warnings.push({ id: 'safety-run-to-failure', message: 'Hay consecuencia de seguridad: RCM no admite «operar hasta fallar». Considera una tarea preventiva o un rediseño.' });
  }
  if (form.taskStrategy === 'Por condición' && has(form.intervalTrigger) && !MEASURABLE_LIMIT.test(form.intervalTrigger)) {
    warnings.push({ id: 'condition-without-limit', message: 'Una tarea «por condición» necesita un límite medible (presión, temperatura, vibración, desgaste…).' });
  }
  if ((form.taskStrategy === 'Restauración programada' || form.taskStrategy === 'Sustitución programada') && has(form.intervalTrigger) && !TIME_UNIT.test(form.intervalTrigger)) {
    warnings.push({ id: 'scheduled-without-unit', message: 'Una tarea programada necesita una unidad de tiempo o uso (horas, días, ciclos).' });
  }
  if (has(form.proposedTask) && has(form.failureMode) && !sharesKeyword(form.proposedTask, `${form.failureMode} ${form.failureCause}`)) {
    warnings.push({ id: 'task-mode-link', message: 'La tarea no menciona ningún término del modo o la causa de falla. Verifica que actúe sobre ellos.' });
  }
  if (has(form.source) && !TRACEABLE_SOURCE.test(form.source)) {
    warnings.push({ id: 'source-untraceable', message: 'La fuente no menciona un manual, historial, medición u otra evidencia comprobable.' });
  }
  if (form.consequences.length > 1 && has(form.consequenceReason) && words(form.consequenceReason).length < form.consequences.length * MIN_DETAIL_WORDS) {
    warnings.push({ id: 'consequence-brief', message: 'Marcaste varias consecuencias; la justificación parece corta para explicar cada una.' });
  }

  return warnings;
}
