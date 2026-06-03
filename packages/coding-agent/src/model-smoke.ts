import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { runAgent } from './agent';
import { ModelPolicy } from './model-policy';
import { providerConfigFromEnv } from './provider';

async function run(cwd: string, command: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { cwd, shell: false });
    let output = '';

    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(' ')} failed:\n${output}`));
      }
    });
  });
}

const fixture = await mkdtemp(join(tmpdir(), 'coding-agent-model-smoke-'));

await writeFile(
  join(fixture, 'package.json'),
  `${JSON.stringify(
    {
      name: 'model-smoke-fixture',
      version: '0.0.0',
      private: true,
      type: 'module',
      scripts: {
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      },
    },
    null,
    2,
  )}\n`,
);

await run(fixture, 'git', ['init']);
await run(fixture, 'git', ['add', 'package.json']);
await run(fixture, 'git', [
  '-c',
  'user.name=Coding Agent Model Smoke',
  '-c',
  'user.email=smoke@example.com',
  'commit',
  '-m',
  'baseline',
]);

const config = providerConfigFromEnv();
const trace = await runAgent(
  {
    cwd: fixture,
    request: 'inspect this project without editing files',
    maxSteps: 12,
  },
  new ModelPolicy(config),
);

const final = trace.at(-1);
if (final?.type !== 'final') {
  throw new Error('Model smoke did not finish with a final answer');
}

console.log(
  JSON.stringify(
    {
      provider: config.provider,
      baseUrl: config.baseUrl,
      model: config.model,
      fixture,
      final: final.text,
      steps: trace.length,
      trace,
    },
    null,
    2,
  ),
);
