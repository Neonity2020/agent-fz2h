import { createOpenAI } from '@ai-sdk/openai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { convertToModelMessages, stepCountIs, streamText, tool, type UIMessage } from 'ai';
import { z } from 'zod';
import { source } from '@/lib/source';

export type ChatUIMessage = UIMessage<
  never,
  {
    client: {
      location: string;
    };
  }
>;

interface SearchDoc {
  url: string;
  title: string;
  description: string;
  content: string;
}

const searchServer = createSearchServer();

async function createSearchServer() {
  const pages: SearchDoc[] = [];
  const docs = await Promise.all(
    source.getPages().map(async (page) => {
      if (!('getText' in page.data)) return null;
      return {
        title: page.data.title,
        description: page.data.description,
        url: page.url,
        content: await page.data.getText('processed'),
      } as SearchDoc;
    }),
  );

  for (const doc of docs) {
    if (doc) pages.push(doc);
  }

  return {
    search(query: string, limit: number) {
      const terms = query.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
      const scored: Array<{ doc: SearchDoc; score: number }> = [];

      for (const page of pages) {
        const title = page.title.toLowerCase();
        const desc = (page.description ?? '').toLowerCase();
        const content = page.content.toLowerCase();

        let score = 0;
        for (const term of terms) {
          if (title.includes(term)) score += 10;
          else if (desc.includes(term)) score += 5;
          else if (content.includes(term)) score += 1;
        }

        if (score > 0) scored.push({ doc: page, score });
      }

      scored.sort((a, b) => b.score - a.score);
      return scored.slice(0, limit).map((s) => s.doc);
    },
  };
}

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

const deepseek = createOpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: 'https://api.deepseek.com',
  fetch: async (url, init) => {
    if (init?.body && typeof init.body === 'string') {
      const body = JSON.parse(init.body);
      body.thinking = { type: 'disabled' };
      init = { ...init, body: JSON.stringify(body) };
    }
    return globalThis.fetch(url, init);
  },
});

function getChatModel() {
  const provider = process.env.CHAT_MODEL_PROVIDER ?? 'deepseek';
  if (provider === 'deepseek') {
    return deepseek.chat(process.env.DEEPSEEK_MODEL ?? 'deepseek-v4-flash');
  }
  return openrouter.chat(process.env.OPENROUTER_MODEL ?? 'deepseek/deepseek-v4-flash:free');
}

/** System prompt, you can update it to provide more specific information */
const systemPrompt = [
  'You are an AI assistant for a documentation site.',
  'Use the `search` tool to retrieve relevant docs context before answering when needed.',
  'When searching, use concise keyword-based queries (e.g. "agent harness" not "What is an agent harness?").',
  'If the first search returns too few results, try a broader or different query before answering.',
  'The `search` tool returns raw JSON results from documentation. Use those results to ground your answer and cite sources as markdown links using the document `url` field when available.',
  'If you cannot find the answer in search results, say you do not know and suggest a better search query.',
].join('\n');

export async function POST(req: Request, ctx: RouteContext<"/api/chat">) {
  const reqJson = await req.json();

  const result = streamText({
    model: getChatModel(),
    stopWhen: stepCountIs(5),
    tools: {
      search: searchTool,
    },
    messages: [
      { role: 'system', content: systemPrompt },
      ...(await convertToModelMessages<ChatUIMessage>(reqJson.messages ?? [], {
        convertDataPart(part) {
          if (part.type === 'data-client')
            return {
              type: 'text',
              text: `[Client Context: ${JSON.stringify(part.data)}]`,
            };
        },
      })),
    ],
    toolChoice: 'auto',
  });

  return result.toUIMessageStreamResponse();
}

export type SearchTool = typeof searchTool;

const searchTool = tool({
  description: 'Search the docs content and return raw JSON results.',
  inputSchema: z.object({
    query: z.string(),
    limit: z.number().int().min(1).max(100).default(10),
  }),
  async execute({ query, limit }) {
    const search = await searchServer;
    return search.search(query, limit);
  },
});