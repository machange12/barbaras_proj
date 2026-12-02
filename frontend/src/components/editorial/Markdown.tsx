import { isValidElement, useId, useMemo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import type { MarginalNote } from '../../content/types';

/* --- marginalia ------------------------------------------------------------ */

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) {
    return textOf((node.props as { children?: ReactNode }).children);
  }
  return '';
}

/** One superscript mark and the note it opens. Always in the DOM so
 *  `aria-controls` always resolves; visibility is the `hidden` attribute. */
function Marginal({ number, note }: { number: number; note: string }) {
  const [open, setOpen] = useState(false);
  const uid = useId();
  const noteId = `margin-note-${uid}`;

  return (
    <span className="marginalia">
      <button
        aria-controls={noteId}
        aria-expanded={open}
        aria-label={`Margin note ${number}`}
        className="marginalia__mark"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        {number}
      </button>
      <span className="marginalia__note" hidden={!open} id={noteId}>
        {note}
      </span>
    </span>
  );
}

type BlockTag = 'p' | 'li';

/** A paragraph/list-item renderer that appends the notes anchored in it. */
function blockWithNotes(tag: BlockTag, notes: readonly MarginalNote[]) {
  const Block = tag;
  return function BlockWithNotes({ children }: { children?: ReactNode }) {
    const plain = textOf(children);
    const hits = notes
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => entry.anchor !== '' && plain.includes(entry.anchor));

    if (hits.length === 0) return <Block>{children}</Block>;

    return (
      <Block>
        {children}
        {hits.map(({ entry, index }) => (
          <Marginal key={`${entry.anchor}:${index}`} note={entry.note} number={index + 1} />
        ))}
      </Block>
    );
  };
}

const baseComponents: Components = {
  a: ({ href, children }) => {
    const external = href?.startsWith('http');

    return (
      <a
        href={href}
        {...(external ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
      >
        {children}
      </a>
    );
  },
  img: ({ src, alt }) => <img alt={alt ?? ''} loading="lazy" src={src} />,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

/**
 * The body renderer. `marginalia` is optional: with none, the component set
 * is the plain one and nothing about the rendering changes. The component set
 * is memoised on the notes themselves so the reading view's scroll-driven
 * re-renders never rebuild the markdown tree (which would close open notes).
 */
export function Markdown({
  children,
  marginalia,
}: {
  children: string;
  marginalia?: readonly MarginalNote[];
}) {
  const components = useMemo<Components>(() => {
    if (!marginalia || marginalia.length === 0) return baseComponents;
    return {
      ...baseComponents,
      p: blockWithNotes('p', marginalia),
      li: blockWithNotes('li', marginalia),
    };
  }, [marginalia]);

  return (
    <ReactMarkdown components={components} remarkPlugins={[remarkGfm]}>
      {children}
    </ReactMarkdown>
  );
}
