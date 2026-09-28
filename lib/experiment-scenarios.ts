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
    ['COMP-01', 'Compresor principal', 2547, 2000, 500],
    ['TOR-01', 'Torno', 1960, 1500, 500],
    ['BOM-01', 'Bomba', 730, 500, 500],
  ],
  B: [
    ['COMP-02', 'Compresor auxiliar', 1840, 1500, 300],
    ['TOR-02', 'Torno auxiliar', 1480, 1200, 300],
    ['BOM-02', 'Bomba auxiliar', 1050, 900, 300],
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
    description: 'Compresor principal · plan cada 500 h',
    priorityMachineId: 'COMP-01',
    overdueHours: 47,
    data: buildData('A'),
  },
  B: {
    id: 'B',
    title: 'Prueba B',
    description: 'Compresor auxiliar · plan cada 300 h',
    priorityMachineId: 'COMP-02',
    overdueHours: 40,
    data: buildData('B'),
  },
};

export function getExperimentScenario(id: ExperimentScenarioId): ExperimentScenario {
  return structuredClone(experimentScenarios[id]);
}
