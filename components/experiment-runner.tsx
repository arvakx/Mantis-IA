'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Clock3, Download, Play, Square } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  experimentTaskDefinitions,
  reviewCurrentExperimentTask,
  startCurrentExperimentTask,
  stopCurrentExperimentTask,
  type ExperimentSession,
} from '@/lib/experiment-session';

type Props = {
  session: ExperimentSession;
  onChange: (session: ExperimentSession) => void;
  onComplete: (session: ExperimentSession) => void;
  onExport: () => void;
};

function formatElapsed(milliseconds: number): string {
  const seconds = Math.max(0, milliseconds) / 1000;
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${(seconds % 60).toFixed(1).padStart(4, '0')}`;
}

export function ExperimentRunner({ session, onChange, onComplete, onExport }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [completed, setCompleted] = useState(true);
  const [errors, setErrors] = useState('0');
  const [note, setNote] = useState('');
  const task = session.tasks[session.currentTaskIndex];
  const definition = experimentTaskDefinitions[session.currentTaskIndex];
  const running = task?.startedAt !== null && task?.finishedAt === null;
  const reviewing = task?.elapsedMs !== null && task?.completed === null;

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    setCompleted(true);
    setErrors('0');
    setNote('');
  }, [session.currentTaskIndex]);

  const elapsed = task?.elapsedMs ?? (task?.startedAt ? now - task.startedAt : 0);

  function saveReview() {
    const next = reviewCurrentExperimentTask(session, { completed, errors: Number(errors) || 0, note });
    if (next.status === 'completed') onComplete(next);
    else onChange(next);
  }

  return (
    <aside className={`experiment-runner ${collapsed ? 'collapsed' : ''}`} aria-label="Control del experimento">
      <header>
        <div><span>PRUEBA {session.scenarioId}</span><strong>{session.participantCode}</strong><small>{session.phase} · Tarea {session.currentTaskIndex + 1}/3</small></div>
        <div className="experiment-runner-time"><Clock3 /><b>{formatElapsed(elapsed)}</b></div>
        <button type="button" aria-label={collapsed ? 'Expandir control' : 'Contraer control'} onClick={() => setCollapsed((value) => !value)}>{collapsed ? <ChevronUp /> : <ChevronDown />}</button>
      </header>
      {!collapsed && <div className="experiment-runner-body">
        <div className="experiment-task-progress" aria-label="Progreso de la prueba">
          {session.tasks.map((item, index) => <i key={item.id} className={item.completed !== null ? 'done' : index === session.currentTaskIndex ? 'active' : ''} />)}
        </div>
        <div className="experiment-task-copy"><strong>{definition.title}</strong><p>{definition.instruction}</p></div>
        {!task.startedAt && <Button className="experiment-primary-action" onClick={() => onChange(startCurrentExperimentTask(session))}><Play data-icon="inline-start" /> Iniciar cronómetro</Button>}
        {running && <Button className="experiment-stop-action" onClick={() => onChange(stopCurrentExperimentTask(session))}><Square data-icon="inline-start" /> Finalizar tarea</Button>}
        {reviewing && <div className="experiment-task-review">
          <div className="experiment-review-row">
            <label><span>¿Completó la tarea?</span><select value={completed ? 'yes' : 'no'} onChange={(event) => setCompleted(event.target.value === 'yes')}><option value="yes">Sí</option><option value="no">No</option></select></label>
            <label><span>Errores</span><input type="number" min="0" step="1" value={errors} onChange={(event) => setErrors(event.target.value)} /></label>
          </div>
          <label><span>Observación breve</span><textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ej. necesitó una indicación" /></label>
          <Button className="experiment-primary-action" onClick={saveReview}><CheckCircle2 data-icon="inline-start" /> {session.currentTaskIndex === 2 ? 'Cerrar prueba' : 'Guardar y seguir'}</Button>
        </div>}
        <button type="button" className="experiment-export-link" onClick={onExport}><Download /> Exportar resultados acumulados</button>
      </div>}
    </aside>
  );
}
