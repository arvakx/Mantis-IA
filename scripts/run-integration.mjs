// Corre todas las pruebas de integración, una tras otra, contra el servidor local.
//   npm run dev -- --port 5185      (en otra terminal, con las migraciones aplicadas y SIN .dev.vars de correo)
//   npm run test:integration
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const tests = [
  'product-api', 'plan-versions', 'duties-and-assets', 'notifications', 'indicators', 'account-recovery', 'plans-and-sheet', 'evidence-size', 'calibration', 'reports', 'reliability', 'calendar-labels',
];
const url = process.env.MANTIS_TEST_URL || 'http://localhost:5185';
let failed = 0;
for (const name of tests) {
  const started = performance.now();
  const run = spawnSync(process.execPath, [path.join(import.meta.dirname, '..', 'tests', `${name}.integration.mjs`)], { env: { ...process.env, MANTIS_TEST_URL: url }, encoding: 'utf8' });
  const lines = (run.stdout ?? '').trim().split('\n');
  const ok = run.status === 0;
  if (!ok) failed++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${name.padEnd(20)} ${((performance.now() - started) / 1000).toFixed(1)} s  ${ok ? lines.at(-1) : (run.stderr ?? '').split('\n').slice(0, 6).join(' | ')}`);
}
console.log(failed ? `\n${failed} prueba(s) de integración fallaron.` : `\nLas ${tests.length} pruebas de integración pasaron.`);
process.exit(failed ? 1 : 0);
