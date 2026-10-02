import { serializeBackup, parseBackup } from '../../lib/backup';
import { getExperimentScenario } from '../../lib/experiment-scenarios';
import { writeFileSync } from 'node:fs';
for (const scenario of ['A', 'B']) {
  const text=serializeBackup(getExperimentScenario(scenario as 'A' | 'B').data);
  if(parseBackup(text).machines.length!==12)throw Error('Escenario inválido');
  writeFileSync(`outputs/feria-20260923/Mantis_${scenario}.json`,text);
}
