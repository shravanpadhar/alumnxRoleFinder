import type { Job } from '../types';
import { NO_COMPANY } from './rank';

type Raw = Record<string, unknown>;

/** First matching field, ignoring case, spaces and underscores. */
function pick(raw: Raw, names: string[]): unknown {
  const flat = new Map(Object.entries(raw).map(([k, v]) => [k.toLowerCase().replace(/[^a-z]/g, ''), v]));
  for (const n of names) {
    const v = flat.get(n);
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}

function text(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ');
  if (v && typeof v === 'object') return text(pick(v as Raw, ['name', 'title', 'label', 'value', 'city']));
  return '';
}

const plain = (s: string) =>
  s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v.map(text) : typeof v === 'string' ? v.split(/[,;|]/) : []).map((s) => s.trim()).filter((s) => s && s.length <= 40);

const URL_FIELDS = ['applyurl', 'url', 'link', 'joburl', 'applylink', 'applicationurl', 'joblink', 'href', 'portalurl', 'apply'];

export function httpUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? v.trim() : null;
  } catch {
    return null;
  }
}

/** "Hyderabad, India | India" becomes "Hyderabad, India". */
function place(raw: Raw): string | null {
  const parts = plain(text(pick(raw, ['location', 'joblocation', 'locations', 'city', 'place']))).split('|').map((s) => s.trim()).filter(Boolean);
  const kept = parts.filter((p, i) => !parts.some((o, k) => k !== i && o.includes(p) && (o !== p || k < i))).join(' / ');
  const remote = /remote/i.test(text(pick(raw, ['mode', 'workmode']))) && !/remote/i.test(kept);
  return remote ? `${kept} (remote)`.trim() : kept || null;
}

function toJob(raw: Raw, foundBy: 'resume' | 'keyword'): Job | null {
  const url = URL_FIELDS.map((f) => httpUrl(pick(raw, [f]))).find(Boolean);
  const title = plain(text(pick(raw, ['title', 'jobtitle', 'role', 'position', 'name'])));
  if (!url || !title) return null;
  const date = text(pick(raw, ['postedat', 'posteddate', 'dateposted', 'posted', 'publishedat', 'createdat', 'date']));
  const experience = text(pick(raw, ['experience', 'experiencerequired']));
  const mode = text(pick(raw, ['mode', 'workmode']));
  return {
    url, title,
    company: plain(text(pick(raw, ['company', 'companyname', 'employer', 'organization', 'organisation']))) || NO_COMPANY,
    location: place(raw),
    tags: [...new Set(list(pick(raw, ['tags', 'skills', 'requiredskills', 'keywords', 'techstack', 'technologies'])))].slice(0, 20),
    description: [
      plain(text(pick(raw, ['description', 'jobdescription', 'summary', 'details', 'snippet', 'body']))),
      experience && `Experience: ${experience}`, mode && `Work mode: ${mode}`,
    ].filter(Boolean).join('\n').slice(0, 6000),
    postedAt: date && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null,
    foundBy: [foundBy],
  };
}

/** Finds the list of job objects wherever the response nests it. */
function findList(v: unknown, depth = 0): Raw[] {
  if (depth > 5 || v === null || typeof v !== 'object') return [];
  if (Array.isArray(v)) {
    const objects = v.filter((x): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x));
    if (objects.some((o) => URL_FIELDS.some((f) => httpUrl(pick(o, [f]))))) return objects;
    return objects.flatMap((o) => findList(o, depth + 1));
  }
  return Object.values(v).flatMap((x) => findList(x, depth + 1));
}

/** Reads text replies made of "Label: value" parts, on their own lines or split by "|", with one link per job. */
function fromText(body: string): Raw[] {
  const jobs: Raw[] = [];
  let current: Raw = {};
  let heading = '';
  for (const line of body.split('\n')) {
    const bare = line.replace(/^[\s>*-]+/, '').replace(/\*\*/g, '').trim();
    const head = line.match(/^\s*(?:#{1,6}\s+|\d+[.)]\s+)(.+)$/);
    if (head) {
      if (Object.keys(current).length) jobs.push({ title: heading, ...current });
      current = {};
      const at = head[1]!.match(/^\*\*(.+?)\*\*\s+at\s+(.+)$/);
      if (at) current.company = at[2]!.trim();
      heading = (at?.[1] ?? head[1]!).replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
    }
    const md = line.match(/\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
    if (md) { current.url ??= md[1]; continue; }
    const fields = bare.split(/\s*\|\s*(?=[A-Za-z ]{2,24}:\s)/).map((s) => s.match(/^([A-Za-z ]{2,24}):\s+(.+)$/));
    if (fields[0]) for (const f of fields) { if (f) current[f[1]!] ??= f[2]; }
    else if (/^https?:\/\/\S+$/.test(bare)) current.url ??= bare;
  }
  if (Object.keys(current).length) jobs.push({ title: heading, ...current });
  return jobs;
}

/** Converts a portal response into jobs. Anything without a title and an http(s) link is dropped. */
export function normalizeJobs(response: unknown, foundBy: 'resume' | 'keyword'): Job[] {
  const raw = typeof response === 'string' ? fromText(response) : findList(response);
  return raw.map((r) => toJob(r, foundBy)).filter((j): j is Job => j !== null);
}
