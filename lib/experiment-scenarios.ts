import type { MantisData } from './backup';
import { calculateMachineStatus, initialMachines, type Machine } from './machines';

export type ExperimentScenarioId = 'A' | 'B';

export type ExperimentScenario = {
  id: ExperimentScenarioId;
  title: string;
  description: string;
  priorityMachineId: string;
  overdueHours: number;
  data: MantisData;
};

const rows = {
  A: [
    ['PNE-01', 'Prensa hidráulica', 860, 600, 400],
    ['TAL-01', 'Taladro de banco', 1120, 900, 300],
    ['BOM-01', 'Bomba centrífuga', 730, 500, 500],
    ['ESM-01', 'Esmeriladora', 390, 100, 400],
    ['TOR-01', 'Torno', 1960, 1500, 500],
    ['FRE-01', 'Fresadora vertical', 1240, 1000, 300],
    ['SIE-01', 'Sierra de cinta', 515, 300, 300],
    ['COMP-01', 'Compresor principal', 2547, 2000, 500],
    ['MEZ-01', 'Mezclador de laboratorio', 680, 400, 400],
    ['EXT-01', 'Extractor de gases', 275, 0, 500],
    ['HOR-01', 'Horno eléctrico', 1320, 900, 500],
    ['VEN-01', 'Ventilador industrial', 455, 200, 400],
  ],
  B: [
    ['PNE-02', 'Prensa neumática', 910, 600, 400],
    ['TAL-02', 'Taladro de columna', 1275, 1000, 350],
    ['BOM-02', 'Bomba auxiliar', 1050, 900, 300],
    ['TOR-02', 'Torno auxiliar', 1480, 1200, 300],
    ['ESM-02', 'Esmeril de pedestal', 620, 400, 300],
    ['FRE-02', 'Fresadora universal', 1390, 1100, 350],
    ['COMP-02', 'Compresor auxiliar', 1840, 1500, 300],
    ['SIE-02', 'Sierra alternativa', 775, 500, 400],
    ['MEZ-02', 'Agitador industrial', 850, 600, 350],
    ['HOR-02', 'Horno de secado', 1580, 1250, 400],
    ['VEN-02', 'Sistema de ventilación', 530, 300, 350],
    ['POL-02', 'Pulidora de banco', 465, 200, 400],
  ],
} satisfies Record<ExperimentScenarioId, ReadonlyArray<readonly [string, string, number, number, number]>>;

function buildMachines(scenarioId: ExperimentScenarioId): Machine[] {
  return rows[scenarioId].map(([id, name, hours, lastServiceHours, maintenanceInterval]) => ({
    ...initialMachines[0],
    id,
    name,
    hours,
    lastServiceHours,
    maintenanceInterval,
    type: 'Equipo de prueba',
    manufacturer: 'No documentado',
    model: 'No documentado',
    serialNumber: '',
    location: 'Escenario sintético',
    source: 'Escenario sintético para prueba controlada',
    dataStatus: 'Demostrativo',
    lastService: 'Fecha no documentada',
    function: 'Función no validada; escenario de consulta y registro.',
    operatingContext: 'Prueba controlada de escritorio.',
    performanceStandard: 'Pendiente de validación',
    nextTask: 'Cambio de aceite y revisión de filtro',
    status: calculateMachineStatus(hours, lastServiceHours, maintenanceInterval),
  }));
}

function buildData(id: ExperimentScenarioId): MantisData {
  return { machines: buildMachines(id), cases: [], readings: [], maintenance: [], documents: [] };
}

export const experimentScenarios: Record<ExperimentScenarioId, ExperimentScenario> = {
  A: {
    id: 'A',
    title: 'Prueba A',
    description: '12 máquinas · escenario sintético A',
    priorityMachineId: 'COMP-01',
    overdueHours: 47,
    data: buildData('A'),
  },
  B: {
    id: 'B',
    title: 'Prueba B',
    description: '12 máquinas · escenario sintético B',
    priorityMachineId: 'COMP-02',
    overdueHours: 40,
    data: buildData('B'),
  },
};

export function getExperimentScenario(id: ExperimentScenarioId): ExperimentScenario {
  return structuredClone(experimentScenarios[id]);
}
