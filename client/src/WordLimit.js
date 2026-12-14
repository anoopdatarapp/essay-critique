import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { countWords, docText } from "./wordCount.js";

/**
 * Blocks any edit that would push the document past `limit` words.
 * Edits that keep or reduce the count (deleting, fixing typos) always go through.
 */
export const WordLimit = Extension.create({
  name: "wordLimit",

  addOptions() {
    return { limit: 2500, onBlocked: () => {} };
  },

  addProseMirrorPlugins() {
    const { limit, onBlocked } = this.options;
    return [
      new Plugin({
        key: new PluginKey("wordLimit"),
        filterTransaction: (tr, state) => {
          if (!tr.docChanged) return true;
          const next = countWords(docText(tr.doc));
          if (next <= limit) return true;
          const current = countWords(docText(state.doc));
          if (next <= current) return true;
          onBlocked();
          return false;
        },
      }),
    ];
  },
});
