import { describe, expect, test } from 'bun:test';

import {
  createExperimentSession,
  experimentSessionsToCsv,
  reviewCurrentExperimentTask,
  startCurrentExperimentTask,
  stopCurrentExperimentTask,
} from '../lib/experiment-session';

describe('experiment session', () => {
  test('records three sequential tasks and closes the session', () => {
    let session = createExperimentSession({ participantCode: ' p01 ', scenarioId: 'A', now: 1000, id: 's1' });
    expect(session.participantCode).toBe('P01');
    for (let index = 0; index < 3; index += 1) {
      session = startCurrentExperimentTask(session, 2000 + index * 2000);
      session = stopCurrentExperimentTask(session, 3000 + index * 2000);
      session = reviewCurrentExperimentTask(session, { completed: true, errors: index }, 3100 + index * 2000);
    }
    expect(session.status).toBe('completed');
    expect(session.finishedAt).toBe(7100);
    expect(session.tasks.map((task) => task.elapsedMs)).toEqual([1000, 1000, 1000]);
    expect(session.tasks.map((task) => task.errors)).toEqual([0, 1, 2]);
  });

  test('exports one row per task with decimal seconds', () => {
    let session = createExperimentSession({ participantCode: 'P02', scenarioId: 'B', now: 1000, id: 's2' });
    session = startCurrentExperimentTask(session, 1500);
    session = stopCurrentExperimentTask(session, 2750);
    session = reviewCurrentExperimentTask(session, { completed: true, errors: 0, note: 'Sin ayuda' }, 2800);
    const csv = experimentSessionsToCsv([session]);
    expect(csv).toContain('"P02"');
    expect(csv).toContain('"1.25"');
    expect(csv).toContain('"Sin ayuda"');
  });
});
