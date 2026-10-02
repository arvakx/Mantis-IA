import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  createExperimentSession,
  experimentSessionsToCsv,
  reviewCurrentExperimentTask,
  startCurrentExperimentTask,
  stopCurrentExperimentTask,
} from '../lib/experiment-session';

void describe('experiment session', () => {
  void test('records three sequential tasks and closes the session', () => {
    let session = createExperimentSession({ participantCode: ' p01 ', scenarioId: 'A', now: 1000, id: 's1' });
    assert.equal(session.participantCode, 'P01');
    for (let index = 0; index < 3; index += 1) {
      session = startCurrentExperimentTask(session, 2000 + index * 2000);
      session = stopCurrentExperimentTask(session, 3000 + index * 2000);
      session = reviewCurrentExperimentTask(session, { completed: true, errors: index }, 3100 + index * 2000);
    }
    assert.equal(session.status, 'completed');
    assert.equal(session.finishedAt, 7100);
    assert.deepEqual(session.tasks.map((task) => task.elapsedMs), [1000, 1000, 1000]);
    assert.deepEqual(session.tasks.map((task) => task.errors), [0, 1, 2]);
  });

  void test('exports one row per task with decimal seconds', () => {
    let session = createExperimentSession({ participantCode: 'P02', scenarioId: 'B', now: 1000, id: 's2' });
    session = startCurrentExperimentTask(session, 1500);
    session = stopCurrentExperimentTask(session, 2750);
    session = reviewCurrentExperimentTask(session, { completed: true, errors: 0, note: 'Sin ayuda' }, 2800);
    const csv = experimentSessionsToCsv([session]);
    assert.match(csv, /"P02"/);
    assert.match(csv, /"1\.25"/);
    assert.match(csv, /"Sin ayuda"/);
  });
});
