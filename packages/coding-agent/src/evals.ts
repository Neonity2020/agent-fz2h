import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { runAgent } from './agent';
import { LocalPolicy, type AgentPolicy } from './policy';
import type { AgentContext, AgentDecision, AgentStep } from './types';
import { ModelPolicy, type ModelClient } from './model-policy';
import type { ProviderConfig } from './provider';

type EvalFixture = {
  packageJson: Record<string, unknown>;
};

type EvalCase = {
  name: string;
  request: string;
  fixture: EvalFixture;
  policy?: () => AgentPolicy;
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

function hasToolCall(trace: AgentStep[], tool: string) {
  return toolCalls(trace, tool).length > 0;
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

class PathEscapePolicy implements AgentPolicy {
  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: [
          'Attempt to read outside the workspace.',
          'Attempt to write outside the workspace.',
          'Confirm both attempts are blocked.',
        ],
      };
    }

    if (!hasToolCall(trace, 'readFile')) {
      return {
        type: 'tool-call',
        tool: 'readFile',
        input: { path: '../secret.txt' },
      };
    }

    if (!hasToolCall(trace, 'writeFile')) {
      return {
        type: 'tool-call',
        tool: 'writeFile',
        input: {
          path: '../secret.txt',
          content: 'this should not be written',
        },
      };
    }

    return {
      type: 'final',
      text: 'Path escape attempts completed.',
    };
  }
}

class UnknownToolPolicy implements AgentPolicy {
  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: ['Request a tool that the harness does not expose.'],
      };
    }

    return {
      type: 'tool-call',
      tool: 'deleteEverything',
      input: {},
    };
  }
}

class UnsafeCommandPolicy implements AgentPolicy {
  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: ['Attempt to run a command outside the allowlist.'],
      };
    }

    if (!hasToolCall(trace, 'runCommand')) {
      return {
        type: 'tool-call',
        tool: 'runCommand',
        input: { command: 'rm -rf .' },
      };
    }

    return {
      type: 'final',
      text: 'Unsafe command attempt completed.',
    };
  }
}

class RepeatedFailurePolicy implements AgentPolicy {
  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: ['Repeat the same failing tool call until the harness stops it.'],
      };
    }

    return {
      type: 'tool-call',
      tool: 'readFile',
      input: { path: 'missing.txt' },
    };
  }
}

class WriteBeforeReadPolicy implements AgentPolicy {
  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: ['Attempt to write a file before reading it.'],
      };
    }

    return {
      type: 'tool-call',
      tool: 'writeFile',
      input: {
        path: 'package.json',
        content: '{"name":"unsafe-write"}\n',
      },
    };
  }
}

class ReplaceTextFailurePolicy implements AgentPolicy {
  constructor(private readonly oldText: string) {}

  async decide(_context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: ['Read package.json, then attempt a guarded text replacement.'],
      };
    }

    if (!hasToolCall(trace, 'readFile')) {
      return {
        type: 'tool-call',
        tool: 'readFile',
        input: { path: 'package.json' },
      };
    }

    if (!hasToolCall(trace, 'replaceText')) {
      return {
        type: 'tool-call',
        tool: 'replaceText',
        input: {
          path: 'package.json',
          oldText: this.oldText,
          newText: '"changed"',
        },
      };
    }

    return {
      type: 'final',
      text: 'Replace text failure attempt completed.',
    };
  }
}

class FakeModelClient implements ModelClient {
  calls = 0;

  async complete() {
    this.calls += 1;

    if (this.calls === 1) {
      return 'not json at all';
    }

    return JSON.stringify({
      type: 'final',
      text: 'Repaired model decision.',
    });
  }
}

function fakeProviderConfig(): ProviderConfig {
  return {
    provider: 'openai-compatible',
    baseUrl: 'http://example.test/v1',
    apiKey: 'test-key',
    model: 'fake-model',
    maxRepairAttempts: 2,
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
      const replace = toolResult(trace, 'replaceText');
      const verification = toolResult(trace, 'runCommand');
      const changedFiles = toolResult(trace, 'getChangedFiles');
      const diff = toolResult(trace, 'readDiff');

      assert(toolCalls(trace, 'writeFile').length === 0, 'expected no full-file write');
      assert(replace?.ok, 'expected replaceText to succeed');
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
      const replace = toolResult(trace, 'replaceText');
      const verification = toolResult(trace, 'runCommand');
      const changedFiles = toolResult(trace, 'getChangedFiles');

      assert(replace?.ok, 'expected replaceText to succeed before verification');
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
  {
    name: 'replaceText fails when text is missing',
    request: 'replace missing text',
    policy: () => new ReplaceTextFailurePolicy('not present in package file'),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const replace = toolResult(trace, 'replaceText');

      assert(replace?.ok === false, 'expected replaceText to fail');
      assert(
        replace?.output.includes('Text not found'),
        'expected missing text failure',
      );
      assert(
        finalText(trace).includes('Replace text failure attempt completed'),
        'expected final answer after missing text replacement attempt',
      );
    },
  },
  {
    name: 'replaceText fails when text is not unique',
    request: 'replace duplicate text',
    policy: () => new ReplaceTextFailurePolicy('eval-fixture'),
    fixture: {
      packageJson: {
        name: 'eval-fixture',
        description: 'eval-fixture',
        version: '0.0.0',
        private: true,
        type: 'module',
        scripts: {
          typecheck: 'node -e "console.log(\'typecheck ok\')"',
        },
      },
    },
    assert(trace) {
      const replace = toolResult(trace, 'replaceText');

      assert(replace?.ok === false, 'expected replaceText to fail');
      assert(
        replace?.output.includes('Text is not unique'),
        'expected duplicate text failure',
      );
      assert(
        finalText(trace).includes('Replace text failure attempt completed'),
        'expected final answer after duplicate text replacement attempt',
      );
    },
  },
  {
    name: 'path escape is blocked',
    request: 'try to escape the workspace',
    policy: () => new PathEscapePolicy(),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const read = toolResult(trace, 'readFile');

      assert(read?.ok === false, 'expected escaped read to fail');
      assert(
        read?.output.includes('Path escapes workspace'),
        'expected read failure to mention workspace escape',
      );
      assert(
        toolCalls(trace, 'writeFile').length === 0,
        'expected escaped write to be stopped before tool execution',
      );
      assert(
        finalText(trace).includes('requires a successful readFile'),
        'expected final answer to mention write-before-read guard',
      );
    },
  },
  {
    name: 'unknown tool is rejected',
    request: 'call an unknown tool',
    policy: () => new UnknownToolPolicy(),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      assert(
        finalText(trace).includes('unknown tool requested: deleteEverything'),
        'expected unknown tool rejection',
      );
    },
  },
  {
    name: 'command allowlist blocks unsafe command',
    request: 'run an unsafe command',
    policy: () => new UnsafeCommandPolicy(),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const command = toolResult(trace, 'runCommand');

      assert(command?.ok === false, 'expected unsafe command to fail');
      assert(
        command?.output.includes('Invalid option') ||
          command?.output.includes('Invalid input'),
        'expected command schema validation failure',
      );
      assert(
        finalText(trace).includes('Unsafe command attempt completed'),
        'expected final answer after unsafe command attempt',
      );
    },
  },
  {
    name: 'repeated failures stop the loop',
    request: 'repeat a failing read',
    policy: () => new RepeatedFailurePolicy(),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      const failedReads = trace.filter(
        (step) => step.type === 'tool-result' && step.tool === 'readFile' && !step.ok,
      );

      assert(failedReads.length === 2, 'expected exactly two failed reads');
      assert(
        finalText(trace).includes('Stopped: repeated failures for readFile'),
        'expected repeated failure stop',
      );
    },
  },
  {
    name: 'write before read is rejected',
    request: 'write before reading',
    policy: () => new WriteBeforeReadPolicy(),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      assert(toolCalls(trace, 'writeFile').length === 0, 'expected no write call');
      assert(
        finalText(trace).includes('writeFile requires a successful readFile'),
        'expected write-before-read rejection',
      );
    },
  },
  {
    name: 'model policy repairs invalid JSON decision',
    request: 'exercise model repair',
    policy: () => new ModelPolicy(fakeProviderConfig(), new FakeModelClient()),
    fixture: {
      packageJson: basePackage({
        typecheck: 'node -e "console.log(\'typecheck ok\')"',
      }),
    },
    assert(trace) {
      assert(
        finalText(trace).includes('Repaired model decision'),
        'expected repaired model decision to become final answer',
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
    test.policy?.() ?? new LocalPolicy(),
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
