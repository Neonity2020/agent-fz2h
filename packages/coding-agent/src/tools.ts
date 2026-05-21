import { readdir, readFile, writeFile } from 'node:fs/promises';
import { relative, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { z } from 'zod';
import type { ToolResult } from './types';

const commandAllowlist = [
  'bun test',
  'bun run typecheck',
  'bun run lint',
  'bun run build',
] as const;

function insideWorkspace(cwd: string, path: string) {
  const root = resolve(cwd);
  const fullPath = resolve(root, path);
  const rel = relative(root, fullPath);

  if (rel.startsWith('..') || rel === '..' || rel.includes('../') || resolve(rel) === rel) {
    throw new Error(`Path escapes workspace: ${path}`);
  }

  return fullPath;
}

async function runProcess(cwd: string, command: string): Promise<ToolResult> {
  return new Promise((resolveResult) => {
    const [bin, ...args] = command.split(' ');
    const child = spawn(bin, args, {
      cwd,
      env: process.env,
      shell: false,
    });

    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('error', (error) => {
      resolveResult({ ok: false, output: error.message });
    });
    child.on('close', (code) => {
      resolveResult({
        ok: code === 0,
        output: output.trim() || `Command exited with code ${code}`,
      });
    });
  });
}

async function runGit(cwd: string, args: string[]): Promise<ToolResult> {
  return new Promise((resolveResult) => {
    const child = spawn('git', args, {
      cwd,
      env: process.env,
      shell: false,
    });

    let output = '';
    child.stdout.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('error', (error) => {
      resolveResult({ ok: false, output: error.message });
    });
    child.on('close', (code) => {
      resolveResult({
        ok: code === 0,
        output: output.trim(),
      });
    });
  });
}

export const tools = {
  listFiles: {
    schema: z.object({ dir: z.string().default('.') }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { dir } = this.schema.parse(input);
      const files = await readdir(insideWorkspace(cwd, dir), {
        withFileTypes: true,
      });

      return {
        ok: true,
        output: files
          .map((file) => `${file.isDirectory() ? 'dir ' : 'file'} ${file.name}`)
          .sort()
          .join('\n'),
      };
    },
  },

  readFile: {
    schema: z.object({ path: z.string() }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { path } = this.schema.parse(input);
      const text = await readFile(insideWorkspace(cwd, path), 'utf8');
      return { ok: true, output: text };
    },
  },

  writeFile: {
    schema: z.object({ path: z.string(), content: z.string() }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { path, content } = this.schema.parse(input);
      await writeFile(insideWorkspace(cwd, path), content);
      return { ok: true, output: `Wrote ${path}` };
    },
  },

  replaceText: {
    schema: z.object({
      path: z.string(),
      oldText: z.string().min(1),
      newText: z.string(),
    }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { path, oldText, newText } = this.schema.parse(input);
      const fullPath = insideWorkspace(cwd, path);
      const text = await readFile(fullPath, 'utf8');
      const first = text.indexOf(oldText);

      if (first === -1) {
        return { ok: false, output: `Text not found in ${path}` };
      }

      if (text.indexOf(oldText, first + oldText.length) !== -1) {
        return { ok: false, output: `Text is not unique in ${path}` };
      }

      await writeFile(fullPath, text.replace(oldText, newText));
      return { ok: true, output: `Replaced text in ${path}` };
    },
  },

  runCommand: {
    schema: z.object({ command: z.enum(commandAllowlist) }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { command } = this.schema.parse(input);
      return runProcess(cwd, command);
    },
  },

  getChangedFiles: {
    schema: z.object({}),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      this.schema.parse(input);
      const result = await runGit(cwd, [
        'status',
        '--short',
        '--untracked-files=all',
        '--',
        '.',
      ]);
      if (!result.ok) return result;

      return {
        ok: true,
        output: result.output || 'No changed files in this workspace.',
      };
    },
  },

  readDiff: {
    schema: z.object({ path: z.string().default('.') }),
    async run(cwd: string, input: unknown): Promise<ToolResult> {
      const { path } = this.schema.parse(input);
      const scopedPath = relative(resolve(cwd), insideWorkspace(cwd, path)) || '.';
      const result = await runGit(cwd, ['diff', '--', scopedPath]);
      if (!result.ok) return result;

      return {
        ok: true,
        output: result.output || 'No tracked diff in this workspace.',
      };
    },
  },
};

export type ToolName = keyof typeof tools;
