export type AgentStep =
  | { type: 'thought'; text: string }
  | { type: 'plan'; items: string[] }
  | { type: 'tool-call'; tool: string; input: unknown }
  | { type: 'tool-result'; tool: string; ok: boolean; output: string }
  | { type: 'final'; text: string };

export type AgentContext = {
  cwd: string;
  request: string;
  maxSteps: number;
};

export type ToolResult = {
  ok: boolean;
  output: string;
};

export type AgentDecision =
  | { type: 'plan'; items: string[] }
  | { type: 'tool-call'; tool: string; input: unknown }
  | { type: 'final'; text: string };
