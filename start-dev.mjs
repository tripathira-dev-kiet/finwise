import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isWindows = process.platform === 'win32';

function startService(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    shell: isWindows,
    stdio: ['inherit', 'pipe', 'pipe'],
  });

  const prefix = `[${name}]`;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.log(`${prefix} ${line}`);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line) console.error(`${prefix} ${line}`);
    }
  });
  child.on('exit', (code) => {
    console.log(`${prefix} exited with code ${code ?? 0}`);
  });

  return child;
}

const backend = startService('backend', 'node', ['server.js'], path.join(__dirname, 'backend'));
const frontend = startService('frontend', 'npm', ['run', 'dev'], path.join(__dirname, 'finwiseai'));

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
