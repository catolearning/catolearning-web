'use client';

import { useEditor, useEditorState, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useFieldId } from '@/shared/ui/FormField/fieldId';
import cx from '@/shared/lib/cx';
import styles from './RichTextEditor.module.css';

interface RichTextEditorProps {
  /** HTML. The server sanitizes it on save. */
  value: string;
  onChange: (html: string) => void;
  required?: boolean;
}

type Tool = { label: string; title: string; isActive?: (e: Editor) => boolean; run: (e: Editor) => void };

const TOOLS: Tool[] = [
  { label: 'B', title: 'Bold', isActive: (e) => e.isActive('bold'), run: (e) => e.chain().focus().toggleBold().run() },
  { label: 'I', title: 'Italic', isActive: (e) => e.isActive('italic'), run: (e) => e.chain().focus().toggleItalic().run() },
  { label: 'H2', title: 'Heading', isActive: (e) => e.isActive('heading', { level: 2 }), run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { label: 'H3', title: 'Subheading', isActive: (e) => e.isActive('heading', { level: 3 }), run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { label: '• List', title: 'Bulleted list', isActive: (e) => e.isActive('bulletList'), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: '1. List', title: 'Numbered list', isActive: (e) => e.isActive('orderedList'), run: (e) => e.chain().focus().toggleOrderedList().run() },
  {
    label: 'Link',
    title: 'Link (select text first; leave empty to remove)',
    isActive: (e) => e.isActive('link'),
    run: (e) => {
      const url = window.prompt('Link address', e.getAttributes('link').href ?? 'https://');
      if (url === null) return;
      if (url.trim() === '' || url === 'https://') e.chain().focus().extendMarkRange('link').unsetLink().run();
      else e.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run();
    },
  },
  { label: 'Undo', title: 'Undo', run: (e) => e.chain().focus().undo().run() },
  { label: 'Redo', title: 'Redo', run: (e) => e.chain().focus().redo().run() },
];

// Formatting editor for course descriptions. Admins never see HTML; it
// still produces the same HTML the old textarea took, so saved descriptions
// load unchanged.
export default function RichTextEditor({ value, onChange, required = false }: RichTextEditorProps) {
  const id = useFieldId();
  const editor = useEditor({
    extensions: [StarterKit.configure({ link: { openOnClick: false, protocols: ['http', 'https', 'mailto'] } })],
    content: value,
    // Rendering on the server would mismatch on hydration.
    immediatelyRender: false,
    editorProps: { attributes: { class: styles.content, ...(id ? { id } : {}), 'aria-multiline': 'true', role: 'textbox' } },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? '' : editor.getHTML()),
  });
  // Re-render the toolbar when the selection or formatting changes.
  const active = useEditorState({ editor, selector: ({ editor }) => (editor ? TOOLS.map((t) => t.isActive?.(editor) ?? false) : []) });

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar} role="toolbar" aria-label="Formatting">
        {TOOLS.map((tool, i) => (
          <button
            type="button"
            key={tool.title}
            title={tool.title}
            aria-label={tool.title}
            aria-pressed={tool.isActive ? Boolean(active?.[i]) : undefined}
            disabled={!editor}
            // Keep focus (and the selection) in the text: a focused button
            // would swallow the next Enter as another click.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor && tool.run(editor)}
            className={cx(styles.tool, active?.[i] && styles.active)}
          >
            {tool.label}
          </button>
        ))}
      </div>
      <EditorContent editor={editor} />
      {/* Contenteditable can't be `required`; this hidden twin lets the
          browser's form validation stop an empty description. */}
      {required && <input tabIndex={-1} aria-hidden required value={value} onChange={() => {}} className={styles.validator} />}
    </div>
  );
}
