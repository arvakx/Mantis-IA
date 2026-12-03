// Convierte un evento del registro de actividad (acción + datos en JSON) en una frase legible.

const availabilityLabel: Record<string, string> = {
  available: 'Disponible',
  out_of_service: 'Fuera de servicio',
  pending_review: 'Pendiente de revisión',
};

type Data = Record<string, unknown>;

function parse(payload: unknown): Data {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) return payload as Data;
  if (typeof payload !== 'string' || !payload) return {};
  try {
    const value: unknown = JSON.parse(payload);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Data) : {};
  } catch {
    return {};
  }
}

const kindText: Record<string, string> = { calibration: 'de calibración ', verification: 'de verificación ' };
const resultText: Record<string, string> = { conforming: 'conforme', non_conforming: 'no conforme' };
const str = (value: unknown) => (typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '');
const withReason = (base: string, reason: string) => (reason ? `${base}: ${reason}` : base);

export function describeEvent(action: string, payload: unknown): string {
  const d = parse(payload);
  switch (action) {
    case 'asset.created': return d.imported === true ? 'Equipo importado desde CSV.' : 'Equipo registrado.';
    case 'asset.availability': {
      const base = `Disponibilidad cambiada de «${availabilityLabel[str(d.from)] ?? str(d.from)}» a «${availabilityLabel[str(d.to)] ?? str(d.to)}».`;
      if (d.automatic === true) return `${base} Cambio automático por un resultado no conforme${str(d.order) ? ` (orden ${str(d.order)})` : ''}.`;
      return str(d.note) ? `${base} Motivo: ${str(d.note)}` : base;
    }
    case 'asset.updated': return `Equipo editado. Cambió: ${Array.isArray(d.fields) ? d.fields.map(str).filter(Boolean).join(', ') : 'datos'}.`;
    case 'asset.deactivated': return withReason('Equipo desactivado', str(d.reason)) + '.';
    case 'asset.reactivated': return 'Equipo reactivado.';
    case 'account.reset_issued': return `Se entregó un código para restablecer la contraseña de ${str(d.target) || 'una persona'}.`;
    case 'meter.reading': return `Lectura registrada: ${str(d.value)} (anterior: ${str(d.previous)}).`;
    case 'plan.approved': return `Plan ${kindText[str(d.kind)] ?? ''}«${str(d.title)}» aprobado (versión 1).`;
    case 'plan.updated': {
      const fields = Array.isArray(d.fields) ? d.fields.map(str).filter(Boolean).join(', ') : '';
      const base = `Plan «${str(d.title)}» pasó a la versión ${str(d.version)}${fields ? `. Cambió: ${fields}` : ''}.`;
      return str(d.note) ? `${base} Nota: ${str(d.note)}` : base;
    }
    case 'plan.deactivated': return withReason(`Plan «${str(d.title)}» desactivado`, str(d.reason)) + '.';
    case 'plan.reactivated': return `Plan «${str(d.title)}» reactivado.`;
    case 'order.created': return `Orden ${str(d.code)} creada${d.planVersion ? ` con la versión ${str(d.planVersion)} del plan` : ''}.`;
    case 'asset.criticality': return `Criticidad ${str(d.from) ? `cambiada de ${str(d.from)} a ${str(d.to)}` : `calificada: ${str(d.to)}`}${str(d.note) ? `. Justificación: ${str(d.note)}` : ''}.`;
    case 'report.generated': return `Reporte generado: ${str(d.title) || str(d.type)}.`;
    case 'evidence.added': return `Archivo adjuntado: ${str(d.name)}.`;
    case 'order.assign': return 'Orden asignada.';
    case 'order.start': return 'Trabajo iniciado o retomado.';
    case 'order.block': return withReason('Orden bloqueada', str(d.reason)) + '.';
    case 'order.complete': {
      const c = parse(d.calibration);
      const fl = parse(d.failure);
      if (!str(c.result)) return str(fl.mode) ? `Ejecución enviada a revisión con una falla registrada${typeof fl.downtimeHours === 'number' ? ` (${fl.downtimeHours} h parado)` : ''}.` : 'Ejecución enviada a revisión.';
      const what = str(c.kind) === 'verification' ? 'Verificación' : 'Calibración';
      return `${what} enviada a revisión: ${resultText[str(c.result)] ?? str(c.result)}${str(c.certificate) ? ` (certificado ${str(c.certificate)})` : ''}.`;
    }
    case 'order.validate': return str(d.selfValidation) ? `Ejecución validada por quien la ejecutó (excepción del Propietario). Motivo: ${str(d.selfValidation)}.` : 'Ejecución validada por el responsable.';
    case 'order.return': return withReason('Devuelta para corrección', str(d.reason)) + '.';
    case 'order.cancel': return withReason('Orden cancelada', str(d.reason)) + '.';
    default: return action;
  }
}
