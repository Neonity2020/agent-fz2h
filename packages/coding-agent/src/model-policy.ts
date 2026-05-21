import { z } from 'zod';
import { systemPrompt } from './prompt';
import type { AgentContext, AgentDecision, AgentStep } from './types';
import type { AgentPolicy } from './policy';
import { providerConfigFromEnv, type ProviderConfig } from './provider';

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
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ChatCompletionResponse = {
  choices?: Array<{
    message?: {
      content?: string;
    };
  }>;
};

export type ModelClient = {
  complete(messages: ChatMessage[]): Promise<string>;
};

function extractJson(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fenced?.[1]) return fenced[1].trim();

  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start !== -1 && end > start) {
    return trimmed.slice(start, end + 1);
  }

  return trimmed;
}

function toolContract() {
  return `
Available tools:
- listFiles: { "dir": string }
- readFile: { "path": string }
- writeFile: { "path": string, "content": string }
- replaceText: { "path": string, "oldText": string, "newText": string }
- runCommand: { "command": "bun test" | "bun run typecheck" | "bun run lint" | "bun run build" }
- getChangedFiles: {}
- readDiff: { "path": string }

Return only one JSON object with one of these shapes:
- { "type": "plan", "items": ["..."] }
- { "type": "tool-call", "tool": "listFiles", "input": { "dir": "." } }
- { "type": "final", "text": "..." }

Rules for decisions:
- Return exactly one decision per response.
- Do not include Markdown or prose outside the JSON object.
- Use only the listed tool names.
- Use replaceText for small edits after reading the file.
- Call getChangedFiles and readDiff before final when changes may exist.
`;
}

export class ModelPolicy implements AgentPolicy {
  private readonly config: ProviderConfig;
  private readonly client?: ModelClient;

  constructor(config: ProviderConfig = providerConfigFromEnv(), client?: ModelClient) {
    this.config = config;
    this.client = client;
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

    return this.requestDecision(messages);
  }

  private async requestDecision(messages: ChatMessage[]): Promise<AgentDecision> {
    let lastError = '';
    let lastContent = '';

    for (let attempt = 0; attempt <= this.config.maxRepairAttempts; attempt += 1) {
      const content = await this.complete(messages);
      lastContent = content;

      try {
        return decisionSchema.parse(JSON.parse(extractJson(content)));
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        messages = [
          ...messages,
          {
            role: 'assistant',
            content,
          },
          {
            role: 'user',
            content: [
              'Your previous response was not a valid AgentDecision JSON object.',
              `Validation error: ${lastError}`,
              'Return only one corrected JSON object. No Markdown. No prose.',
            ].join('\n'),
          },
        ];
      }
    }

    return {
      type: 'final',
      text: [
        'Stopped: model returned invalid decision.',
        lastError ? `Last validation error: ${lastError}` : '',
        lastContent ? `Last content: ${lastContent.slice(0, 500)}` : '',
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  private async complete(messages: ChatMessage[]) {
    if (this.client) {
      return this.client.complete(messages);
    }

    const response = await fetch(`${this.config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.config.model,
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

    return content;
  }
}
