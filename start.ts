import { type ChildProcess, fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
let child: ChildProcess;
function launch(): void {
  child = fork(fileURLToPath(new URL('./index.ts', import.meta.url)));
  child.on('exit', (code) => (code === 42 ? launch() : process.exit(code ?? 0)));
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => child.kill(signal));
launch();
