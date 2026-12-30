import type { StoredMessage } from '@/lib/types';

/** Parts such as 3.1-a and 3.1-b show as one chip for section 3.1. */
export function groupSources(sources: StoredMessage['sources']) {
  const out = new Map<string, { id: string; title: string; parts: string[] }>();
  for (const s of sources) {
    const id = s.id.split('-')[0]!;
    const group = out.get(id) ?? { id, title: s.title, parts: [] };
    group.parts.push(s.id);
    out.set(id, group);
  }
  return [...out.values()];
}

export function SourceChips({ message, onOpen }: { message: Pick<StoredMessage, 'sources' | 'status'>; onOpen: (section: string) => void }) {
  if (message.status === 'not_in_kb') return <p className="not-found">Not found in the Knowledge Base</p>;
  if (!message.sources.length) return null;
  return (
    <div className="sources">
      {groupSources(message.sources).map((s) => (
        <button key={s.id} type="button" className="source" onClick={() => onOpen(s.id)}><span><b>Knowledge Base</b>{s.id} {s.title}</span></button>
      ))}
    </div>
  );
}
