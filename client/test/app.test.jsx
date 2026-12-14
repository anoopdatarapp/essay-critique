import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import App from "../src/App.jsx";
import { WordLimit } from "../src/WordLimit.js";
import { countWords, docText, NOTES_WORD_LIMIT } from "../src/wordCount.js";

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

  it("caps notes at 1,000 words", () => {
    const editor = makeEditor(NOTES_WORD_LIMIT);
    editor.commands.setContent(`<p>${Array(1000).fill("w").join(" ")}</p>`);
    expect(countWords(docText(editor.state.doc))).toBe(1000);
    editor.commands.insertContentAt(editor.state.doc.content.size - 1, " extra");
    expect(countWords(docText(editor.state.doc))).toBe(1000);
    editor.destroy();
  });
});

describe("App", () => {
  it("shows the page layout", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Your Essay Guide" })).toBeTruthy();
    expect(screen.getByLabelText("Essay Topic")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Give me a topic" })).toBeTruthy();
    expect(screen.getByTestId("essay-word-counter").textContent).toBe("0 / 2,500 words");
    expect(screen.getByRole("toolbar", { name: "Your Essay formatting" })).toBeTruthy();
  });

  it("shows the outline and notes editor above the essay with a 1,000-word limit", () => {
    const { container } = render(<App />);
    expect(screen.getByRole("textbox", { name: "Outline and notes" })).toBeTruthy();
    expect(screen.getByRole("toolbar", { name: "Outline & Notes formatting" })).toBeTruthy();
    expect(screen.getByTestId("notes-word-counter").textContent).toBe("0 / 1,000 words");
    const outlineRow = container.querySelector(".outline-row");
    const essayRow = container.querySelector(".essay-row");
    // Outline section comes before the essay in the page.
    expect(outlineRow.compareDocumentPosition(essayRow) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(outlineRow.children[0].className).toBe("notes");
    expect(outlineRow.children[1].classList.contains("outline-side")).toBe(true);
    expect(essayRow.children[0].className).toBe("essay");
    expect(essayRow.children[1].getAttribute("aria-label")).toBe("Essay feedback");
  });

  it("collapses and expands the outline section without losing it", () => {
    render(<App />);
    const toggle = screen.getByRole("button", { name: /Outline & Notes/ });
    const body = document.getElementById("outline-body");
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(body.hidden).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(body.hidden).toBe(true);
    // Still mounted, so whatever was typed is kept.
    expect(body.querySelector(".notes")).toBeTruthy();

    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(body.hidden).toBe(false);
  });

  const TOPICS = [
    { angle: "foundational", label: "Foundational / Core", question: "Q1?", guidance: "Defend a reading of X." },
    { angle: "contemporary", label: "Contemporary / Applied", question: "Q2?", guidance: "Use a case study." },
    { angle: "interdisciplinary", label: "Interdisciplinary / Counter-intuitive", question: "Q3?", guidance: "Bring in economics." },
  ];

  it("shows three topics and fills the topic box with the one picked", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ topics: TOPICS }),
    });
    render(<App />);
    fireEvent.change(screen.getByLabelText("Essay Topic"), { target: { value: "democracy" } });
    fireEvent.click(screen.getByRole("button", { name: "Give me a topic" }));

    const choices = await screen.findAllByRole("button", { name: /^Use topic:/ });
    expect(choices).toHaveLength(3);
    expect(screen.getByText("Contemporary / Applied")).toBeTruthy();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ subject: "democracy" });

    fireEvent.click(screen.getByRole("button", { name: "Use topic: Q2?" }));
    expect(screen.getByLabelText("Essay Topic").value).toBe("Q2?");
    expect(screen.getByTestId("topic-guidance").textContent).toMatch(/Use a case study/);
    expect(screen.queryByRole("region", { name: "Suggested topics" })).toBeNull();
  });

  it("can close the suggestions without picking one", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, json: async () => ({ topics: TOPICS }) });
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Give me a topic" }));
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(screen.queryByRole("region", { name: "Suggested topics" })).toBeNull();
    expect(screen.getByLabelText("Essay Topic").value).toBe("");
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
