# Coding Agent

A small, local coding-agent harness built from the tutorial in this repository.

This version separates the harness loop from the decision policy. The default
`LocalPolicy` is deterministic, but it returns the same decision shape that a
model tool-calling policy should return:

- a typed trace
- workspace-scoped file tools
- guarded `replaceText` edits for small diffs
- an inspect-first plan
- verification command discovery
- a policy-driven tool loop
- changed-file and diff review
- a concise final engineering summary

## Run

```bash
bun run agent "inspect this project"
```

By default this uses `LocalPolicy`, a deterministic stand-in for model
tool-calling.

To use Gemini through Google's OpenAI-compatible endpoint, create a `.env` file
at the repo root:

```bash
cp .env.example .env
```

Then fill:

```bash
MODEL_PROVIDER=gemini
GEMINI_API_KEY=...
MODEL_NAME=gemini-3-flash-preview
```

Run a smoke test:

```bash
bun run agent:model:smoke
```

Run the agent:

```bash
bun run agent:model "inspect this project"
```

For a generic OpenAI-compatible chat completions endpoint:

```bash
AGENT_POLICY=model \
MODEL_PROVIDER=openai-compatible \
MODEL_API_KEY=... \
MODEL_NAME=gpt-4.1-mini \
bun run agent "inspect this project"
```

Optional:

```bash
MODEL_BASE_URL=https://api.openai.com/v1
MODEL_REPAIR_ATTEMPTS=2
```

From the monorepo root, use:

```bash
MODEL_API_KEY=... bun run agent:model "inspect this project"
```

## Model Smoke

Run a provider smoke test against a temporary Git fixture:

```bash
MODEL_API_KEY=... bun run model:smoke
```

From the monorepo root:

```bash
MODEL_API_KEY=... bun run agent:model:smoke
```

The model policy retries invalid decision JSON by feeding the validation error
and previous output back to the model. If the response still cannot be repaired,
the policy returns a final stop message instead of executing an unsafe action.

## Check

```bash
bun run typecheck
```

## Golden Task

Run the eval suite against temporary Git fixtures:

```bash
bun run eval
```

`bun run golden` is kept as an alias.

The current evals check that the agent can:

- add a `hello` script, verify, review changed files, read the diff, and finish
- inspect a project without editing it
- report verification failure while still reviewing changed files
- block path escapes, unknown tools, unsafe commands, repeated failures, and writes before reads
- reject text replacement when the target text is missing or not unique

## Next

Replace `LocalPolicy` with a model policy that returns `AgentDecision` values:

- `{ type: "plan", items: string[] }`
- `{ type: "tool-call", tool: string, input: unknown }`
- `{ type: "final", text: string }`

Keep the same tool schemas, trace recording, step limit, repeated-failure guard,
and command allowlist.

Before the final answer, the harness should call:

- `getChangedFiles` to inspect workspace changes
- `readDiff` to inspect tracked diffs
