export type DocumentCategory = 'Manual técnico' | 'Ficha técnica' | 'Orden de trabajo' | 'Evidencia' | 'Seguridad' | 'Certificado';
export type DocumentStatus = 'Vigente' | 'Pendiente de validación' | 'Vencido';

export type AssetDocument = {
  id: string;
  title: string;
  fileName: string;
  machineId: string;
  category: DocumentCategory;
  status: DocumentStatus;
  uploadedAt: string;
  responsible: string;
  version: string;
  source: string;
  validatedBy?: string;
  validatedAt?: string;
  validationNote?: string;
  validationHistory?: Array<{
    action: 'Validado' | 'Actualizado' | 'Reabierto';
    responsible: string;
    at: string;
    note?: string;
  }>;
};

export const initialDocuments: AssetDocument[] = [
  {
    id: 'DOC-001',
    title: 'Manual demostrativo del compresor',
    fileName: 'manual-compresor-demo.pdf',
    machineId: 'COMP-01',
    category: 'Manual técnico',
    status: 'Pendiente de validación',
    uploadedAt: '2026-09-17T14:00:00.000Z',
    responsible: 'Equipo Mantis',
    version: 'Demo 1.0',
    source: 'Documento de demostración; sustituir por el manual del fabricante.',
  },
  {
    id: 'DOC-002',
    title: 'Orden de cambio de aceite y filtro',
    fileName: 'OT-DEMO-001.pdf',
    machineId: 'COMP-01',
    category: 'Orden de trabajo',
    status: 'Pendiente de validación',
    uploadedAt: '2026-09-17T14:10:00.000Z',
    responsible: 'Equipo Mantis',
    version: '1',
    source: 'Escenario construido para probar la trazabilidad del prototipo.',
  },
  {
    id: 'DOC-003',
    title: 'Lista de inspección de guarda y muela',
    fileName: 'inspeccion-esmeriladora-demo.pdf',
    machineId: 'ESM-01',
    category: 'Seguridad',
    status: 'Pendiente de validación',
    uploadedAt: '2026-09-17T14:20:00.000Z',
    responsible: 'Equipo Mantis',
    version: 'Demo 1.0',
    source: 'Contenido demostrativo pendiente de revisión por el laboratorio.',
  },
];

// Corrige la referencia inicial antigua sin alterar revisiones hechas por el usuario.
export function migrateStoredDocument(document: AssetDocument): AssetDocument {
  const isUnreviewedDemo = document.id === 'DOC-003'
    && document.fileName === 'inspeccion-esmeriladora-demo.pdf'
    && document.status === 'Vigente'
    && !document.validatedBy?.trim()
    && !document.validatedAt
    && !document.validationHistory?.length;

  return isUnreviewedDemo
    ? { ...document, status: 'Pendiente de validación' }
    : document;
}

export function formatDocumentDate(value: string) {
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(value));
}
