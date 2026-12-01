import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
const require = createRequire(import.meta.url);
const children = [
  spawn(process.execPath, ['server/index.js'], { stdio: 'inherit' }),
  spawn(process.execPath, [path.join(path.dirname(require.resolve('vite/package.json')), 'bin/vite.js'), '--config', 'vite.config.js'], { stdio: 'inherit' }),
];
let ending = false;
function stop(code = 0) { if (ending) return; ending = true; children.forEach(c => c.kill()); setTimeout(() => process.exit(code), 600).unref(); }
children.forEach(c => c.on('exit', code => stop(code || 0)));
process.on('SIGINT', () => stop()); process.on('SIGTERM', () => stop());
