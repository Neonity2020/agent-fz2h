import { z } from 'zod';
import { systemPrompt } from './prompt';
import type { AgentContext, AgentDecision, AgentStep } from './types';
import type { AgentPolicy } from './policy';

const decisionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('plan'),
    items: z.array(z.string()).min(1),
  }),
  z.object({
    type: z.literal('tool-call'),
    tool: z.string(),
    input: z.unknown(),
  }),
  z.object({
    type: z.literal('final'),
    text: z.string(),
  }),
]);

type ChatMessage = {
  role: 'system' | 'user';
  content: string;
};

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

function requiredEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return fenced?.[1]?.trim() ?? trimmed;
}

function toolContract() {
  return `
Available tools:
- listFiles: { "dir": string }
- readFile: { "path": string }
- writeFile: { "path": string, "content": string }
- runCommand: { "command": "bun test" | "bun run typecheck" | "bun run lint" | "bun run build" }
- getChangedFiles: {}
- readDiff: { "path": string }

Return only one JSON object with one of these shapes:
- { "type": "plan", "items": ["..."] }
- { "type": "tool-call", "tool": "listFiles", "input": { "dir": "." } }
- { "type": "final", "text": "..." }
`;
}

export class ModelPolicy implements AgentPolicy {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;

  constructor() {
    this.baseUrl = process.env.MODEL_BASE_URL ?? 'https://api.openai.com/v1';
    this.apiKey = requiredEnv('MODEL_API_KEY');
    this.model = process.env.MODEL_NAME ?? 'gpt-4.1-mini';
  }

  async decide(context: AgentContext, trace: AgentStep[]): Promise<AgentDecision> {
    const messages: ChatMessage[] = [
      {
        role: 'system',
        content: `${systemPrompt()}\n${toolContract()}`,
      },
      {
        role: 'user',
        content: JSON.stringify(
          {
            request: context.request,
            maxSteps: context.maxSteps,
            trace,
          },
          null,
          2,
        ),
      },
    ];

    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0,
      }),
    });

    if (!response.ok) {
      throw new Error(`Model request failed: ${response.status} ${await response.text()}`);
    }

    const json = (await response.json()) as ChatCompletionResponse;
    const content = json.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Model response did not include message content');
    }

    return decisionSchema.parse(JSON.parse(extractJson(content)));
  }
}
