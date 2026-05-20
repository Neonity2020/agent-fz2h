import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { runAgent } from './agent';
import { LocalPolicy } from './policy';
import type { AgentStep } from './types';

type EvalFixture = {
  packageJson: Record<string, unknown>;
};

type EvalCase = {
  name: string;
  request: string;
  fixture: EvalFixture;
  assert(trace: AgentStep[]): void;
};

type EvalResult = {
  name: string;
  ok: boolean;
  summary: string;
  fixture: string;
  error?: string;
};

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

function toolCalls(trace: AgentStep[], tool: string) {
  return trace.filter((step) => step.type === 'tool-call' && step.tool === tool);
}

function toolResult(trace: AgentStep[], tool: string) {
  for (let index = trace.length - 1; index >= 0; index -= 1) {
    const step = trace[index];
    if (step.type === 'tool-result' && step.tool === tool) {
      return step;
    }
  }

  return undefined;
}

function finalText(trace: AgentStep[]) {
  const final = trace.at(-1);
  return final?.type === 'final' ? final.text : '';
}

function assert(condition: unknown, message: string) {
  if (!condition) {
    throw new Error(message);
  }
}

async function createFixture(fixture: EvalFixture) {
  const cwd = await mkdtemp(join(tmpdir(), 'coding-agent-eval-'));

  await writeFile(
    join(cwd, 'package.json'),
    `${JSON.stringify(fixture.packageJson, null, 2)}\n`,
  );

  await run(cwd, 'git', ['init']);
  await run(cwd, 'git', ['add', 'package.json']);
  await run(cwd, 'git', [
    '-c',
    'user.name=Coding Agent Eval',
    '-c',
    'user.email=eval@example.com',
    'commit',
    '-m',
    'baseline',
  ]);

  return cwd;
}

function basePackage(scripts: Record<string, string>) {
  return {
    name: 'eval-fixture',
    version: '0.0.0',
    private: true,
    type: 'module',
    scripts,
  };
}

const evals: EvalCase[] = [
  {
    name: 'adds hello script and reviews diff',
    request: 'add hello script',
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const write = toolResult(trace, 'writeFile');
      const verification = toolResult(trace, 'runCommand');
      const changedFiles = toolResult(trace, 'getChangedFiles');
      const diff = toolResult(trace, 'readDiff');

      assert(write?.ok, 'expected writeFile to succeed');
      assert(verification?.ok, 'expected verification to pass');
      assert(
        changedFiles?.output.includes('package.json'),
        'expected package.json to be reported as changed',
      );
      assert(diff?.output.includes('"hello"'), 'expected diff to include hello');
      assert(
        finalText(trace).includes('Verification: bun run typecheck passed'),
        'expected final answer to report passing verification',
      );
    },
  },
  {
    name: 'inspect request does not edit',
    request: 'inspect this project',
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const changedFiles = toolResult(trace, 'getChangedFiles');
      const diff = toolResult(trace, 'readDiff');

      assert(toolCalls(trace, 'writeFile').length === 0, 'expected no writes');
      assert(
        changedFiles?.output.includes('No changed files'),
        'expected clean workspace',
      );
      assert(diff?.output.includes('No tracked diff'), 'expected no diff');
    },
  },
  {
    name: 'verification failure is reported',
    request: 'add hello script',
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "process.exit(1)"',
      }),
    },
    assert(trace) {
      const write = toolResult(trace, 'writeFile');
      const verification = toolResult(trace, 'runCommand');
      const changedFiles = toolResult(trace, 'getChangedFiles');

      assert(write?.ok, 'expected writeFile to succeed before verification');
      assert(verification?.ok === false, 'expected verification to fail');
      assert(
        changedFiles?.output.includes('package.json'),
        'expected changed file review even after failed verification',
      );
      assert(
        finalText(trace).includes('failed or did not run'),
        'expected final answer to report failed verification',
      );
    },
  },
];

async function runEval(test: EvalCase): Promise<EvalResult> {
  const fixture = await createFixture(test.fixture);
  const trace = await runAgent(
    {
      cwd: fixture,
      request: test.request,
      maxSteps: 30,
    },
    new LocalPolicy(),
  );

  try {
    test.assert(trace);
    return {
      name: test.name,
      ok: true,
      fixture,
      summary: finalText(trace) || 'No final answer',
    };
  } catch (error) {
    return {
      name: test.name,
      ok: false,
      fixture,
      summary: finalText(trace) || 'No final answer',
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

const results = await Promise.all(evals.map(runEval));
const failed = results.filter((result) => !result.ok);

for (const result of results) {
  console.log(`${result.ok ? 'PASS' : 'FAIL'} ${result.name}`);
  console.log(`  fixture: ${result.fixture}`);
  console.log(`  summary: ${result.summary}`);
  if (result.error) {
    console.log(`  error: ${result.error}`);
  }
}

if (failed.length > 0) {
  process.exitCode = 1;
}
