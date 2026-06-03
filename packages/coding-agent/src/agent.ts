import { tools, type ToolName } from './tools';
import { systemPrompt } from './prompt';
import { LocalPolicy, type AgentPolicy } from './policy';
import { ModelPolicy } from './model-policy';
import type { AgentContext, AgentDecision, AgentStep, ToolResult } from './types';

async function callTool(
  trace: AgentStep[],
  cwd: string,
  tool: ToolName,
  input: unknown,
): Promise<ToolResult> {
  trace.push({ type: 'tool-call', tool, input });

  try {
    const result = await tools[tool].run(cwd, input as never);
    trace.push({ type: 'tool-result', tool, ok: result.ok, output: result.output });
    return result;
  } catch (error) {
    const result = {
      ok: false,
      output: error instanceof Error ? error.message : String(error),
    };
    trace.push({ type: 'tool-result', tool, ok: false, output: result.output });
    return result;
  }
}

function isToolName(value: string): value is ToolName {
  return value in tools;
}

function repeatedFailure(trace: AgentStep[], decision: AgentDecision) {
  if (decision.type !== 'tool-call') return false;

  const failures = trace.filter(
    (step) =>
      step.type === 'tool-result' &&
      step.tool === decision.tool &&
      step.ok === false,
  );

  return failures.length >= 2;
}

function pathFromInput(input: unknown) {
  if (
    typeof input === 'object' &&
    input !== null &&
    'path' in input &&
    typeof input.path === 'string'
  ) {
    return input.path;
  }

  return undefined;
}

function hasSuccessfulRead(trace: AgentStep[], path: string) {
  for (let index = 0; index < trace.length - 1; index += 1) {
    const call = trace[index];
    const result = trace[index + 1];

    if (
      call.type === 'tool-call' &&
      call.tool === 'readFile' &&
      pathFromInput(call.input) === path &&
      result?.type === 'tool-result' &&
      result.tool === 'readFile' &&
      result.ok
    ) {
      return true;
    }
  }

  return false;
}

function validateToolDecision(trace: AgentStep[], decision: AgentDecision) {
  if (decision.type !== 'tool-call') return undefined;

  if (decision.tool === 'writeFile' || decision.tool === 'replaceText') {
    const path = pathFromInput(decision.input);
    if (!path) {
      return `Stopped: ${decision.tool} requires a string path.`;
    }

    if (!hasSuccessfulRead(trace, path)) {
      return `Stopped: ${decision.tool} requires a successful readFile of ${path} first.`;
    }
  }

  return undefined;
}

export async function runAgent(
  context: AgentContext,
  policy: AgentPolicy = new LocalPolicy(),
): Promise<AgentStep[]> {
  const trace: AgentStep[] = [];

  trace.push({
    type: 'thought',
    text: `System prompt loaded: ${systemPrompt().trim().slice(0, 80)}...`,
  });

  trace.push({
    type: 'thought',
    text: `User request: ${context.request || '(no request provided)'}`,
  });

  while (trace.length < context.maxSteps) {
    const decision = await policy.decide(context, trace);

    if (decision.type === 'plan') {
      trace.push({ type: 'plan', items: decision.items });
      continue;
    }

    if (decision.type === 'final') {
      trace.push({ type: 'final', text: decision.text });
      return trace;
    }

    if (!isToolName(decision.tool)) {
      trace.push({
        type: 'final',
        text: `Stopped: unknown tool requested: ${decision.tool}`,
      });
      return trace;
    }

    if (repeatedFailure(trace, decision)) {
      trace.push({
        type: 'final',
        text: `Stopped: repeated failures for ${decision.tool}.`,
      });
      return trace;
    }

    const guard = validateToolDecision(trace, decision);
    if (guard) {
      trace.push({ type: 'final', text: guard });
      return trace;
    }

    await callTool(trace, context.cwd, decision.tool, decision.input);
  }

  trace.push({ type: 'final', text: 'Stopped: maxSteps reached.' });

  return trace;
}

export function createPolicy(): AgentPolicy {
  if (process.env.AGENT_POLICY === 'model') {
    return new ModelPolicy();
  }

  return new LocalPolicy();
}

if (import.meta.main) {
  const request = process.argv.slice(2).join(' ');
  const trace = await runAgent({
    cwd: process.cwd(),
    request,
    maxSteps: 20,
  }, createPolicy());

  console.log(JSON.stringify(trace, null, 2));
}
