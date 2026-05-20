# Agent Harness Engineering

This repository is a small monorepo for the Agent Harness Engineering handbook
and the tutorial coding-agent implementation.

## Workspaces

| Workspace | Path | Purpose |
| --- | --- | --- |
| Docs app | `apps/docs` | Next.js + Fumadocs handbook and landing page |
| Coding Agent | `packages/coding-agent` | Local TypeScript/Bun agent harness from the tutorial |

The root package only coordinates workspace scripts and shared install state.

## Install

```bash
bun install
```

## Develop

Run the documentation site:

```bash
bun run dev
```

Open http://localhost:3000 with your browser to see the result.

Run the coding-agent CLI:

```bash
bun run agent "inspect this project"
```

## Check

Run all repo checks:

```bash
bun run check
```

Or run them individually:

```bash
bun run docs:typecheck
bun run agent:typecheck
bun run agent:eval
```

## Docs App

In the project, you can see:

- `apps/docs/lib/source.ts`: Code for content source adapter, [`loader()`](https://fumadocs.dev/docs/headless/source-api) provides the interface to access your content.
- `apps/docs/lib/layout.shared.tsx`: Shared options for layouts, optional but preferred to keep.

| Route                     | Description                                            |
| ------------------------- | ------------------------------------------------------ |
| `apps/docs/app/[lang]/(home)`       | The localized landing page route group.                |
| `apps/docs/app/[lang]/docs`         | The localized documentation layout and pages.          |
| `apps/docs/app/api/search/route.ts` | The Route Handler for search.                          |

### Fumadocs MDX

A `apps/docs/source.config.ts` config file has been included, you can customise different options like frontmatter schema.

Read the [Introduction](https://fumadocs.dev/docs/mdx) for further details.

## Coding Agent

The `packages/coding-agent` workspace contains:

- a typed agent trace
- workspace-scoped tools
- local and model policy adapters
- verification and diff-review tools
- an eval suite for edit/verify/review/final loops

Run its evals from the root with:

```bash
bun run agent:eval
```
