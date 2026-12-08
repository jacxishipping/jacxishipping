import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const roots = ['src', 'mobile/src'];

function collectTestFiles(directory: string): string[] {
  const files: string[] = [];

  for (const entry of readdirSync(directory)) {
    const absolutePath = path.join(directory, entry);
    if (statSync(absolutePath).isDirectory()) {
      files.push(...collectTestFiles(absolutePath));
    } else if (/\.test\.ts$/.test(entry)) {
      files.push(absolutePath.replace(/\\/g, '/'));
    }
  }

  return files;
}

const testFiles = roots.flatMap((root) => collectTestFiles(root)).sort();
if (testFiles.length === 0) {
  console.error('No test files found');
  process.exit(1);
}

const tsxCli = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');
const result = spawnSync(process.execPath, [tsxCli, '--test', ...testFiles], {
  cwd: process.cwd(),
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
