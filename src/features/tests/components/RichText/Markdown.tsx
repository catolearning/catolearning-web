'use client';

import 'katex/dist/katex.min.css';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

const REMARK = [remarkGfm, remarkMath, remarkBreaks];
// Bad LaTeX shows in red instead of breaking the whole question.
const REHYPE: Parameters<typeof ReactMarkdown>[0]['rehypePlugins'] = [[rehypeKatex, { throwOnError: false, strict: 'ignore' }]];

// Raw HTML in the text is not rendered (react-markdown's default), so
// imported content can't inject markup. Wide tables scroll on their own.
export default function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={REMARK}
      rehypePlugins={REHYPE}
      components={{ table: (props) => <div data-table-scroll><table {...props} /></div> }}
    >
      {text}
    </ReactMarkdown>
  );
}
