export const WORD_LIMIT = 2500;
export const NOTES_WORD_LIMIT = 1000;

/** Count words in plain text: runs of non-whitespace characters. */
export function countWords(text) {
  const matches = text.match(/\S+/g);
  return matches ? matches.length : 0;
}

/** Plain text of a ProseMirror doc, with blocks separated so words don't merge. */
export function docText(doc) {
  return doc.textBetween(0, doc.content.size, " ", " ");
}
