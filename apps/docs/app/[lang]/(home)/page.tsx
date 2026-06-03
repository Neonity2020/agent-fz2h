import Link from 'next/link';
import {
  ArrowRight,
  Braces,
  CheckCircle2,
  Gauge,
  GitBranch,
  Layers3,
  LockKeyhole,
  Radar,
  Route,
  Sparkles,
} from 'lucide-react';

const copy = {
  en: {
    eyebrow: 'Agent Harness Engineering',
    title: 'Build agents that can do real work, reliably.',
    subtitle:
      'A bilingual engineering handbook for designing the runtime, tools, context, permissions, evaluations, and operating loops around AI agents.',
    primaryCta: 'Start reading',
    secondaryCta: 'View architecture',
    proof: 'Practical patterns for agent runtimes, not another prompt collection.',
    visualTitle: 'Harness runtime',
    visualStatus: 'Controlled execution',
    visualItems: [
      ['Context packet', 'Ready'],
      ['Tool policy', 'Guarded'],
      ['Evaluation trace', 'Recording'],
    ],
    visualMetrics: [
      ['Tasks', '42'],
      ['Recoveries', '8'],
      ['Review gates', '5'],
    ],
    sections: {
      foundation: 'Foundation',
      loop: 'Operating loop',
      craft: 'Engineering craft',
    },
    features: [
      {
        title: 'Clear system boundaries',
        description:
          'Separate the model from the harness: runtime, tools, memory, policies, observability, and human control.',
        icon: Layers3,
      },
      {
        title: 'Safer tool execution',
        description:
          'Design tool schemas, permissions, sandboxing, retries, and recovery paths before agents touch real work.',
        icon: LockKeyhole,
      },
      {
        title: 'Evaluation-first iteration',
        description:
          'Turn traces, golden tasks, simulations, and review gates into a practical feedback loop for improvement.',
        icon: Gauge,
      },
    ],
    workflowTitle: 'From intention to verified action',
    workflowSubtitle:
      'The handbook follows the path an agent takes through context, planning, execution, review, and release discipline.',
    workflow: [
      ['Define', 'Set the task boundary, success criteria, and control points.'],
      ['Equip', 'Attach tools, memory, policies, and context contracts.'],
      ['Run', 'Observe decisions, handle failures, and keep a recoverable trace.'],
      ['Improve', 'Use evals and incidents to sharpen the harness over time.'],
    ],
    docsTitle: 'Read the handbook',
    docsDescription:
      'Start with the core Agent Harness definition, then build a local coding agent from zero to one.',
    docs: [
      ['What is an Agent Harness?', '/en/docs/agent-harness/what-is-agent-harness'],
      ['Coding Agent: Zero to One', '/en/docs/agent-harness/coding-agent-zero-to-one'],
    ],
  },
  cn: {
    eyebrow: 'Agent Harness Engineering',
    title: '构建真正可靠工作的智能体系统。',
    subtitle:
      '一本中英文对照工程手册，系统梳理 AI 智能体背后的运行时、工具、上下文、权限、评估和运行闭环。',
    primaryCta: '开始阅读',
    secondaryCta: '查看架构',
    proof: '关注智能体运行系统的工程实践，而不是又一组提示词技巧。',
    visualTitle: 'Harness 运行时',
    visualStatus: '受控执行中',
    visualItems: [
      ['上下文包', '就绪'],
      ['工具策略', '已保护'],
      ['评估轨迹', '记录中'],
    ],
    visualMetrics: [
      ['任务', '42'],
      ['恢复', '8'],
      ['审查门禁', '5'],
    ],
    sections: {
      foundation: '基础边界',
      loop: '运行闭环',
      craft: '工程实践',
    },
    features: [
      {
        title: '清晰的系统边界',
        description:
          '把模型和 Harness 分开看：运行时、工具、记忆、策略、可观测性和人类控制各自负责什么。',
        icon: Layers3,
      },
      {
        title: '更安全的工具执行',
        description:
          '在智能体接触真实任务之前，先设计工具 Schema、权限、沙箱、重试和失败恢复路径。',
        icon: LockKeyhole,
      },
      {
        title: '以评估驱动迭代',
        description:
          '把轨迹、黄金任务、仿真和审查门禁变成持续改进 Harness 的反馈回路。',
        icon: Gauge,
      },
    ],
    workflowTitle: '从意图到可验证行动',
    workflowSubtitle:
      '手册会沿着智能体完成任务的路径展开：上下文、计划、执行、审查，以及发布纪律。',
    workflow: [
      ['定义', '明确任务边界、成功标准和控制点。'],
      ['装备', '接入工具、记忆、策略和上下文契约。'],
      ['运行', '观察决策、处理失败，并保留可恢复的执行轨迹。'],
      ['改进', '用评估和事故复盘持续打磨 Harness。'],
    ],
    docsTitle: '阅读手册',
    docsDescription:
      '先从 Agent Harness 的核心定义开始，再从 0 到 1 构建一个本地 Coding Agent。',
    docs: [
      ['什么是 Agent Harness？', '/cn/docs/agent-harness/what-is-agent-harness'],
      ['从 0 到 1 构建 Coding Agent', '/cn/docs/agent-harness/coding-agent-zero-to-one'],
    ],
  },
};

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const content = lang === 'cn' ? copy.cn : copy.en;
  const docsHref = `/${lang}/docs`;
  const architectureHref = `${docsHref}/agent-harness`;

  return (
    <main className="min-h-screen overflow-hidden bg-fd-background text-fd-foreground">
      <section className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-7xl items-center gap-12 px-6 py-16 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:px-10">
        <div className="max-w-3xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border bg-fd-secondary/70 px-3 py-1.5 text-sm font-medium text-fd-secondary-foreground shadow-sm">
            <Sparkles className="size-4 text-fd-primary" aria-hidden="true" />
            {content.eyebrow}
          </div>

          <h1 className="max-w-4xl text-balance text-5xl font-semibold leading-[1.02] tracking-normal text-fd-foreground sm:text-6xl lg:text-7xl">
            {content.title}
          </h1>
          <p className="mt-7 max-w-2xl text-pretty text-lg leading-8 text-fd-muted-foreground sm:text-xl">
            {content.subtitle}
          </p>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link
              href={docsHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-fd-primary px-5 text-sm font-semibold text-fd-primary-foreground transition hover:bg-fd-primary/85 focus:outline-none focus:ring-2 focus:ring-fd-primary focus:ring-offset-2 focus:ring-offset-fd-background"
            >
              {content.primaryCta}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href={architectureHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border bg-fd-secondary/70 px-5 text-sm font-semibold text-fd-secondary-foreground transition hover:bg-fd-accent hover:text-fd-accent-foreground focus:outline-none focus:ring-2 focus:ring-fd-primary focus:ring-offset-2 focus:ring-offset-fd-background"
            >
              <Route className="size-4" aria-hidden="true" />
              {content.secondaryCta}
            </Link>
          </div>

          <p className="mt-6 flex max-w-xl items-start gap-2 text-sm leading-6 text-fd-muted-foreground">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-fd-primary"
              aria-hidden="true"
            />
            {content.proof}
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
          <div className="absolute -inset-6 rounded-[2rem] bg-fd-primary/10 blur-3xl" />
          <div className="relative overflow-hidden rounded-2xl border bg-fd-card text-fd-card-foreground shadow-2xl shadow-fd-primary/10">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-fd-card-foreground">
                  {content.visualTitle}
                </p>
                <p className="mt-1 text-xs text-fd-muted-foreground">
                  {content.visualStatus}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-fd-muted-foreground/35" />
                <span className="size-2.5 rounded-full bg-fd-primary/45" />
                <span className="size-2.5 rounded-full bg-fd-primary" />
              </div>
            </div>

            <div className="grid gap-0 md:grid-cols-[0.94fr_1.06fr]">
              <div className="border-b p-5 md:border-b-0 md:border-r">
                <div className="flex items-center gap-2 text-sm font-medium text-fd-card-foreground">
                  <Radar className="size-4 text-fd-primary" aria-hidden="true" />
                  Agent loop
                </div>
                <div className="mt-5 space-y-3">
                  {content.visualItems.map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-lg border bg-fd-secondary/60 px-3 py-3"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm text-fd-muted-foreground">
                          {label}
                        </span>
                        <span className="rounded-full bg-fd-primary/10 px-2 py-0.5 text-xs font-medium text-fd-primary">
                          {value}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5">
                <div className="grid grid-cols-3 gap-2">
                  {content.visualMetrics.map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-lg bg-fd-primary px-3 py-4 text-fd-primary-foreground"
                    >
                      <p className="text-2xl font-semibold">{value}</p>
                      <p className="mt-1 text-xs text-fd-primary-foreground/70">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-xl border bg-fd-secondary/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-fd-secondary-foreground">
                    <GitBranch className="size-4 text-fd-primary" aria-hidden="true" />
                    Trace review
                  </div>
                  <div className="mt-4 space-y-3">
                    {['plan', 'tool.call', 'observe', 'patch', 'verify'].map(
                      (item, index) => (
                        <div key={item} className="flex items-center gap-3">
                          <div className="flex size-6 items-center justify-center rounded-full bg-fd-card text-xs font-semibold text-fd-muted-foreground ring-1 ring-fd-border">
                            {index + 1}
                          </div>
                          <div className="h-2 flex-1 rounded-full bg-fd-secondary">
                            <div
                              className="h-2 rounded-full bg-fd-primary"
                              style={{ width: `${92 - index * 11}%` }}
                            />
                          </div>
                          <span className="w-16 text-right text-xs text-fd-muted-foreground">
                            {item}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-fd-secondary/30 py-16">
        <div className="mx-auto grid max-w-7xl gap-5 px-6 sm:px-8 lg:grid-cols-3 lg:px-10">
          {content.features.map((feature) => (
            <article
              key={feature.title}
              className="rounded-xl border bg-fd-card p-6 text-fd-card-foreground shadow-sm"
            >
              <feature.icon className="size-6 text-fd-primary" aria-hidden="true" />
              <h2 className="mt-5 text-lg font-semibold text-fd-card-foreground">
                {feature.title}
              </h2>
              <p className="mt-3 text-sm leading-6 text-fd-muted-foreground">
                {feature.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-12 px-6 py-20 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:px-10">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-fd-primary">
            <Braces className="size-4" aria-hidden="true" />
            {content.sections.loop}
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-normal text-fd-foreground sm:text-4xl">
            {content.workflowTitle}
          </h2>
          <p className="mt-4 text-base leading-7 text-fd-muted-foreground">
            {content.workflowSubtitle}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {content.workflow.map(([title, description], index) => (
            <div
              key={title}
              className="rounded-xl border bg-fd-card p-5 text-fd-card-foreground"
            >
              <div className="mb-5 flex size-9 items-center justify-center rounded-full bg-fd-primary text-sm font-semibold text-fd-primary-foreground">
                {index + 1}
              </div>
              <h3 className="text-base font-semibold text-fd-card-foreground">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-fd-muted-foreground">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-6 pb-20 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-7xl rounded-2xl border bg-fd-primary p-6 text-fd-primary-foreground sm:p-8 lg:flex lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-fd-primary-foreground/75">
              {content.sections.craft}
            </p>
            <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">
              {content.docsTitle}
            </h2>
            <p className="mt-3 text-sm leading-6 text-fd-primary-foreground/75">
              {content.docsDescription}
            </p>
          </div>
          <div className="mt-6 grid gap-3 lg:mt-0 lg:min-w-80">
            {content.docs.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="inline-flex min-h-12 items-center justify-between gap-4 rounded-md bg-fd-primary-foreground/10 px-4 text-sm font-semibold transition hover:bg-fd-primary-foreground/15"
              >
                {label}
                <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
