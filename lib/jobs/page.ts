import 'server-only';

/** Only public job pages on the Alumnx site, so a stored link can never point the server anywhere else. */
export const isJobPage = (url: string) => /^https:\/\/(?:www\.)?alumnx\.com\/jobs\/[A-Za-z0-9-]{1,64}$/.test(url);

const plain = (html: string) => html
  .replace(/<\/?(?:p|div|li|ul|ol|br|h[1-6])[^>]*>/gi, '\n').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
  .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** Reads the description from the page's JobPosting data. */
export function descriptionFrom(html: string): string | null {
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const data = JSON.parse(m[1]!) as { '@type'?: unknown; description?: unknown };
      if (data?.['@type'] === 'JobPosting' && typeof data.description === 'string') return plain(data.description).slice(0, 6000) || null;
    } catch { /* Not the block we need. */ }
  }
  return null;
}

/** The portal search gives a one-line summary. The job page has the full text. Null when it can't be read. */
export async function fullDescription(url: string): Promise<string | null> {
  if (!isJobPage(url)) return null;
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6_000), next: { revalidate: 3600 } });
    return res.ok ? descriptionFrom((await res.text()).slice(0, 500_000)) : null;
  } catch {
    return null;
  }
}
