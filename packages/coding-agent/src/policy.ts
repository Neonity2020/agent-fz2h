import { z } from 'zod';
import type { AgentContext, AgentDecision, AgentStep } from './types';

const packageJsonSchema = z.object({
  scripts: z.record(z.string(), z.string()).optional(),
});

export type AgentPolicy = {
  decide(context: AgentContext, trace: AgentStep[]): Promise<AgentDecision>;
};

function hasToolCall(trace: AgentStep[], tool: string) {
  return trace.some((step) => step.type === 'tool-call' && step.tool === tool);
}

function latestToolResult(trace: AgentStep[], tool: string) {
  for (let index = trace.length - 1; index >= 0; index -= 1) {
    const step = trace[index];
    if (step.type === 'tool-result' && step.tool === tool) {
      return step;
    }
  }

  return undefined;
}

function chooseVerification(packageJson: string | undefined) {
  if (!packageJson) return undefined;

  try {
    const parsed = packageJsonSchema.parse(JSON.parse(packageJson));
    const scripts = parsed.scripts ?? {};

    if ('test' in scripts) return 'bun test';
    if ('typecheck' in scripts) return 'bun run typecheck';
    if ('lint' in scripts) return 'bun run lint';
    if ('build' in scripts) return 'bun run build';
  } catch {
    return undefined;
  }

  return undefined;
}

function isHelloScriptTask(request: string) {
  return request.toLowerCase().includes('hello script');
}

function helloScriptReplacement(packageJson: string) {
  const parsed = JSON.parse(packageJson) as {
    scripts?: Record<string, string>;
    [key: string]: unknown;
  };

  packageJsonSchema.parse(parsed);
  const scripts = parsed.scripts ?? {};
  const entries = Object.entries(scripts);

  if (entries.length === 0) {
    return {
      oldText: '  "scripts": {}',
      newText:
        '  "scripts": {\n    "hello": "node -e \\"console.log(\'hello from coding-agent\')\\""\n  }',
    };
  }

  const [lastName, lastValue] = entries[entries.length - 1];
  const oldText = `    "${lastName}": ${JSON.stringify(lastValue)}`;

  return {
    oldText,
    newText: `${oldText},\n    "hello": "node -e \\"console.log('hello from coding-agent')\\""`,
  };
}

export class LocalPolicy implements AgentPolicy {
  async decide(context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    if (!trace.some((step) => step.type === 'plan')) {
      return {
        type: 'plan',
        items: [
          'Inspect the workspace root.',
          'Read package.json if it exists.',
          isHelloScriptTask(context.request)
            ? 'Add a small hello script to package.json.'
            : 'Decide whether a small edit is needed.',
          'Select the safest available verification command.',
          'Review changed files and diff before the final answer.',
        ],
      };
    }

    if (!hasToolCall(trace, 'listFiles')) {
      return { type: 'tool-call', tool: 'listFiles', input: { dir: '.' } };
    }

    if (!hasToolCall(trace, 'readFile')) {
      return {
        type: 'tool-call',
        tool: 'readFile',
        input: { path: 'package.json' },
      };
    }

    const packageResult = latestToolResult(trace, 'readFile');
    const verification =
      packageResult?.ok && packageResult.output
        ? chooseVerification(packageResult.output)
        : undefined;

    if (
      isHelloScriptTask(context.request) &&
      packageResult?.ok &&
      packageResult.output &&
      !hasToolCall(trace, 'writeFile') &&
      !hasToolCall(trace, 'replaceText')
    ) {
      const replacement = helloScriptReplacement(packageResult.output);

      return {
        type: 'tool-call',
        tool: 'replaceText',
        input: {
          path: 'package.json',
          oldText: replacement.oldText,
          newText: replacement.newText,
        },
      };
    }

    if (verification && !hasToolCall(trace, 'runCommand')) {
      return {
        type: 'tool-call',
        tool: 'runCommand',
        input: { command: verification },
      };
    }

    if (!hasToolCall(trace, 'getChangedFiles')) {
      return { type: 'tool-call', tool: 'getChangedFiles', input: {} };
    }

    if (!hasToolCall(trace, 'readDiff')) {
      return { type: 'tool-call', tool: 'readDiff', input: { path: '.' } };
    }

    const verificationResult = latestToolResult(trace, 'runCommand');
    const changedFiles = latestToolResult(trace, 'getChangedFiles');
    const diff = latestToolResult(trace, 'readDiff');
    return {
      type: 'final',
      text: [
        'Coding-agent policy loop completed.',
        `Request: ${context.request || '(no request provided)'}.`,
        verification
          ? `Verification: ${verification} ${
              verificationResult?.ok ? 'passed' : 'failed or did not run'
            }.`
          : 'Verification: no matching script found.',
        `Changed files: ${changedFiles?.output ?? 'not reviewed'}.`,
        `Diff review: ${diff?.output ? 'captured' : 'not available'}.`,
        'Next step: connect a model policy that returns the same AgentDecision shape.',
      ].join(' '),
    };
  }
}
