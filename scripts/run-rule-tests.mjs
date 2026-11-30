import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { collectProjectLogs, logsDirectory } from './logs.mjs';

// Keep emulator output in a log, including expected permission-denied test cases.
// Unset inherited DEBUG so Firebase CLI doesn't dump the editor environment.
const environment = { ...process.env };
delete environment.DEBUG;
const child = spawn(
  process.execPath,
  [
    'node_modules/firebase-tools/lib/bin/firebase.js',
    'emulators:exec',
    '--project',
    'demo-venility',
    '--only',
    'firestore',
    'vitest run tests/rules',
  ],
  { env: environment, stdio: ['ignore', 'pipe', 'pipe'] },
);
let output = '';
child.stdout.on('data', (data) => { output += data; });
child.stderr.on('data', (data) => { output += data; });
child.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
child.on('close', (code) => {
  collectProjectLogs();
  writeFileSync(join(logsDirectory, 'rules-test-output.log'), output);
  console.log(output.split(/\r?\n/).slice(-35).join('\n'));
  process.exitCode = code ?? 1;
});
