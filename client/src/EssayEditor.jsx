import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { WordLimit } from "./WordLimit.js";
import { WORD_LIMIT, countWords, docText } from "./wordCount.js";

const TOOLBAR = [
  { label: "B", title: "Bold", run: (c) => c.toggleBold(), active: "bold", style: { fontWeight: 700 } },
  { label: "I", title: "Italic", run: (c) => c.toggleItalic(), active: "italic", style: { fontStyle: "italic" } },
  { label: "U", title: "Underline", run: (c) => c.toggleUnderline(), active: "underline", style: { textDecoration: "underline" } },
  { label: "S", title: "Strikethrough", run: (c) => c.toggleStrike(), active: "strike", style: { textDecoration: "line-through" } },
  { sep: true },
  { label: "H2", title: "Heading", run: (c) => c.toggleHeading({ level: 2 }), active: ["heading", { level: 2 }] },
  { label: "H3", title: "Subheading", run: (c) => c.toggleHeading({ level: 3 }), active: ["heading", { level: 3 }] },
  { label: "¶", title: "Paragraph", run: (c) => c.setParagraph(), active: "paragraph" },
  { sep: true },
  { label: "• List", title: "Bulleted list", run: (c) => c.toggleBulletList(), active: "bulletList" },
  { label: "1. List", title: "Numbered list", run: (c) => c.toggleOrderedList(), active: "orderedList" },
  { label: "❝", title: "Quote", run: (c) => c.toggleBlockquote(), active: "blockquote" },
  { sep: true },
  { label: "↶", title: "Undo", run: (c) => c.undo(), can: (c) => c.undo() },
  { label: "↷", title: "Redo", run: (c) => c.redo(), can: (c) => c.redo() },
];

export default function EssayEditor({
  limit = WORD_LIMIT,
  label = "Your Essay",
  ariaLabel = "Essay",
  id = "essay",
  className = "essay",
  hint,
  showLabel = true,
  onTextChange,
  children,
}) {
  const [blocked, setBlocked] = useState(false);
  const timer = useRef();

  const editor = useEditor({
    extensions: [
      StarterKit,
      WordLimit.configure({
        limit,
        onBlocked: () => {
          setBlocked(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setBlocked(false), 3000);
        },
      }),
    ],
    onUpdate: ({ editor: e }) => onTextChange?.(docText(e.state.doc)),
    editorProps: {
      attributes: {
        class: "editor-content",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": ariaLabel,
      },
    },
  });

  useEffect(() => () => clearTimeout(timer.current), []);

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            words: countWords(docText(e.state.doc)),
            active: TOOLBAR.map((t) =>
              t.active ? (Array.isArray(t.active) ? e.isActive(...t.active) : e.isActive(t.active)) : false,
            ),
            enabled: TOOLBAR.map((t) => (t.can ? t.can(e.can().chain().focus()) : true)),
          }
        : { words: 0, active: [], enabled: [] },
  });

  const words = state?.words ?? 0;
  const atLimit = words >= limit;
  const nearLimit = words >= limit * 0.9;

  return (
    <section className={className} aria-labelledby={`${id}-label`}>
      <label className={showLabel ? "field-label" : "visually-hidden"} id={`${id}-label`}>
        {label}
      </label>
      <div className={`editor ${atLimit ? "editor--full" : ""}`}>
        <div className="toolbar" role="toolbar" aria-label={`${label} formatting`}>
          {TOOLBAR.map((t, i) =>
            t.sep ? (
              <span key={i} className="toolbar-sep" />
            ) : (
              <button
                key={t.title}
                type="button"
                title={t.title}
                aria-label={t.title}
                aria-pressed={t.active ? !!state?.active[i] : undefined}
                className={state?.active[i] ? "is-active" : ""}
                disabled={!editor || state?.enabled[i] === false}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => t.run(editor.chain().focus()).run()}
                style={t.style}
              >
                {t.label}
              </button>
            ),
          )}
        </div>
        <EditorContent editor={editor} />
      </div>
      <div className="counter-row">
        <span className="limit-note" role="status" aria-live="polite">
          {blocked ? `You've reached the ${limit.toLocaleString()}-word limit.` : ""}
        </span>
        <span
          className={`word-counter ${atLimit ? "is-full" : nearLimit ? "is-near" : ""}`}
          data-testid={`${id}-word-counter`}
        >
          {words.toLocaleString()} / {limit.toLocaleString()} words
        </span>
      </div>
      {hint && <p className="editor-hint">{hint}</p>}
      {children}
    </section>
  );
}
