'use client';

import dynamic from 'next/dynamic';
import cx from '@/shared/lib/cx';
import styles from './RichText.module.css';

// Markdown and KaTeX are heavy, so they load only for text that uses them;
// plain-text questions render exactly as before.
const Markdown = dynamic(() => import('./Markdown'), { loading: () => <span className={styles.pending} /> });

/** `$…$` maths, a `| table |` line or **bold** switch the text to Markdown. */
export const hasMarkup = (text: string) => /\$|^\s*\|.*\|\s*$|\*\*/m.test(text);

interface RichTextProps {
  text: string;
  /** Inline content (an option) renders in a span; blocks in a div. */
  inline?: boolean;
  className?: string;
}

// Question text, options and explanations. Admins and the AI import write
// Markdown tables and LaTeX; anything else stays plain text with its line breaks.
export default function RichText({ text, inline = false, className }: RichTextProps) {
  const Tag = inline ? 'span' : 'div';
  if (!hasMarkup(text)) return <Tag className={cx(styles.plain, className)}>{text}</Tag>;
  return (
    <Tag className={cx(styles.rich, inline && styles.inline, className)}>
      <Markdown text={text} />
    </Tag>
  );
}
