import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const procs = [
  { name: 'API', color: '\x1b[36m', args: ['run', 'dev', '--prefix', 'server'] },
  { name: 'WEB', color: '\x1b[33m', args: ['run', 'dev', '--prefix', 'client'] },
];

const children = procs.map(({ name, color, args }) => {
  const child = spawn(npmCmd, args, {
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: isWin,
  });

  const prefix = `${color}[${name}]\x1b[0m `;
  child.stdout.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length > 0) console.log(prefix + line);
    }
  });
  child.stderr.on('data', (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.length > 0) console.error(prefix + line);
    }
  });
  child.on('exit', (code) => {
    console.log(`${prefix}arrêté (code ${code ?? 0})`);
  });
  return child;
});

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
