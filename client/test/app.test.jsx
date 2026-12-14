import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import App from "../src/App.jsx";
import { WordLimit } from "../src/WordLimit.js";
import { countWords, docText } from "../src/wordCount.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("countWords", () => {
  it("counts words separated by any whitespace", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("  one two\nthree\tfour  ")).toBe(4);
  });
});

describe("WordLimit", () => {
  function makeEditor(limit) {
    return new Editor({ extensions: [StarterKit, WordLimit.configure({ limit })] });
  }

  it("blocks edits that go past the limit and allows deletes", () => {
    const editor = makeEditor(3);
    editor.commands.setContent("<p>one two three</p>");
    expect(countWords(docText(editor.state.doc))).toBe(3);

    editor.commands.insertContentAt(editor.state.doc.content.size - 1, " four");
    expect(countWords(docText(editor.state.doc))).toBe(3);

    editor.commands.clearContent();
    expect(countWords(docText(editor.state.doc))).toBe(0);
    editor.destroy();
  });
});

describe("App", () => {
  it("shows the page layout", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Your Essay Guide" })).toBeTruthy();
    expect(screen.getByLabelText("Essay Topic")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Give me a topic" })).toBeTruthy();
    expect(screen.getByTestId("word-counter").textContent).toBe("0 / 2,500 words");
    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
  });

  it("fills the topic field from the API", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ topic: "Is social media good for democracy?" }),
    });
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Give me a topic" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Essay Topic").value).toBe("Is social media good for democracy?"),
    );
  });

  it("shows an error when the API fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      json: async () => ({ error: "The server's Anthropic API key is missing or invalid." }),
    });
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Give me a topic" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/API key/);
  });
});
