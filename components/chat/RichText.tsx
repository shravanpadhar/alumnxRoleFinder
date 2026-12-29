import Markdown from 'react-markdown';

/** Raw HTML is dropped, images are not loaded, and only web and mail links work. */
export function RichText({ children, className = 'prose' }: { children: string; className?: string }) {
  return (
    <div className={className}>
      <Markdown
        skipHtml
        disallowedElements={['img']}
        urlTransform={(url) => (/^(?:https?:|mailto:)/i.test(url) ? url : '')}
        components={{ a: ({ href, children: c }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer">{c}</a> : <>{c}</>) }}
      >
        {children}
      </Markdown>
    </div>
  );
}
