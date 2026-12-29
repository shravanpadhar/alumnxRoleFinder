const STEPS: { title: string; text: string; branches?: { title: string; text: string }[] }[] = [
  { title: 'Your message', text: 'Limits are checked, and emails and phone numbers are removed.' },
  {
    title: 'Router', text: 'Works out what you want and rewrites it as a standalone question.',
    branches: [
      { title: 'Program or career question', text: 'Reads the Knowledge Base and writes an answer.' },
      { title: 'Resume or job search', text: 'Reads the resume in memory, searches Alumnx Jobs through MCP, then filters, scores and explains.' },
      { title: 'Question about shown jobs', text: 'Uses your saved profile and the last job list.' },
    ],
  },
  { title: 'Fact check', text: 'Compares numbers, dates, links and sources. One rewrite, then an honest "can\'t confirm".' },
  { title: 'Reply', text: 'Shows sources, or jobs with reasons and portal links. Saves tokens and cost for each step.' },
  { title: 'Dashboard', text: 'Shows question types, feedback, AI-evaluated sentiment, tokens and cost.' },
];

/** The same flow as the diagram in docs/architecture.md, as real text. */
export function Architecture() {
  return (
    <ol className="mt-4 list-none p-0">
      {STEPS.map((s, i) => (
        <li key={s.title} className="relative !mt-0 grid max-w-none grid-cols-[28px_minmax(0,1fr)] gap-3 pb-5">
          {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[13px] top-7 w-0.5 bg-line" />}
          <span aria-hidden="true" className="num grid size-7 place-items-center rounded-full text-sm font-bold" style={{ background: 'var(--brand)', color: 'var(--on-brand)' }}>{i + 1}</span>
          <div>
            <h3 className="section-title pt-0.5">{s.title}</h3>
            <p className="small">{s.text}</p>
            {s.branches && <div className="mt-3 grid gap-4 border-t border-line pt-3 sm:grid-cols-3">{s.branches.map((b) => <div key={b.title}><p className="small font-semibold">{b.title}</p><p className="small muted">{b.text}</p></div>)}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
