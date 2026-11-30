import { collectProjectLogs } from './logs.mjs';

const moved = collectProjectLogs();
console.log(`Collected ${moved.length} log file(s) into logs/.`);
