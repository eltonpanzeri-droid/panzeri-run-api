// Gancho "Stop" do Claude Code (20/12/2026): antes de a IA poder dizer "terminei", compila (tsc --noEmit) cada app com arquivo alterado.
// Falha de compilacao => exit 2 (devolve o erro para a IA corrigir). Nao roda a suite de testes (leva ~8 min); isso continua manual.
// Seguro: so' le o git e roda o compilador; nao altera arquivo, nao toca em banco nem em rede.
const { execSync, spawnSync } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '..');
let changed = '';
try { changed = execSync('git status --porcelain', { cwd: root, encoding: 'utf8' }); } catch { process.exit(0); }
const files = changed.split('\n').map((l) => l.slice(3).trim().replace(/^"|"$/g, '')).filter(Boolean)
  .filter((f) => /\.(ts|tsx)$/.test(f) && !f.includes('.next-build'));
const apps = ['api', 'admin', 'mobile'].filter((app) => files.some((f) => f.startsWith(`apps/${app}/`)));
if (apps.length === 0) process.exit(0);
const failures = [];
for (const app of apps) {
  const r = spawnSync('pnpm', ['exec', 'tsc', '--noEmit', '-p', 'tsconfig.json'], { cwd: path.join(root, 'apps', app), encoding: 'utf8', shell: true });
  if (r.status !== 0) failures.push(`apps/${app}: ${(r.stdout || r.stderr || '').split('\n').slice(0, 15).join('\n')}`);
}
if (failures.length > 0) {
  console.error(`A compilacao falhou. Corrija antes de dizer que terminou:\n${failures.join('\n---\n')}`);
  process.exit(2);
}
process.exit(0);
