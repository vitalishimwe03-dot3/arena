// Markdown rendering: GFM tables/lists, syntax-highlighted code with copy
// button, and KaTeX math. Safe by construction (react-markdown, no raw HTML).
import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import 'highlight.js/styles/github-dark.css';
import 'katex/dist/katex.min.css';

function nodeText(children: React.ReactNode): string {
  if (children == null) return '';
  if (typeof children === 'string' || typeof children === 'number') return String(children);
  if (Array.isArray(children)) return children.map(nodeText).join('');
  if (React.isValidElement(children)) return nodeText((children.props as { children?: React.ReactNode }).children);
  return '';
}

function CodeBlock({ children }: { children?: React.ReactNode }) {
  const codeEl = React.Children.count(children) === 1 && React.isValidElement(children as React.ReactElement)
    ? (children as React.ReactElement)
    : null;
  const raw = nodeText(children);
  const className = codeEl ? String((codeEl.props as { className?: string }).className || '') : '';
  const langMatch = /language-([\w-]+)/.exec(className);
  const lang = langMatch ? langMatch[1] : 'code';
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(raw.replace(/\n$/, ''));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* clipboard unavailable */ }
  };

  return (
    <div className="code-block">
      <div className="code-block-head">
        <span>{lang}</span>
        <button type="button" onClick={copy} aria-label="Copy code">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

interface MarkdownProps {
  content: string;
  className?: string;
}

export function Markdown({ content, className = '' }: MarkdownProps) {
  const components = React.useMemo(() => ({
    pre: ({ children }: { children?: React.ReactNode }) => <CodeBlock>{children}</CodeBlock>,
    a: ({ href, children }: { href?: string; children?: React.ReactNode }) => {
      const url = href || '';
      const external = /^(https?:)?\/\//i.test(url) || url.startsWith('//');
      return (
        <a href={url} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {children}
        </a>
      );
    },
    img: ({ src, alt }: { src?: string; alt?: string }) => (
      <img src={src || ''} alt={alt || ''} loading="lazy" />
    ),
  }), []);
  return (
    <div className={`md ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
        components={components as never}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}