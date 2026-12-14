import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { useEssayCritique, CritiqueButton, CritiquePanel } from "../src/EssayCritique.jsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CRITIQUE = {
  summary: "Analyze your evidence.",
  score: 72,
  citationStyle: "APA",
  criteria: [
    { id: "thesis", label: "Thesis & Prompt Alignment", weight: 25, score: 8, applicable: true, feedback: "Clear thesis.", suggestion: "" },
    { id: "evidence", label: "Evidence & Analysis", weight: 25, score: 5, applicable: true, feedback: "Quotes dropped in.", suggestion: "Explain each quote." },
    { id: "organization", label: "Organization & Cohesion", weight: 20, score: 7, applicable: true, feedback: "OK.", suggestion: "" },
    { id: "counterargument", label: "Counterargument & Depth", weight: 10, score: 0, applicable: false, feedback: "Not needed here.", suggestion: "" },
    { id: "clarity", label: "Clarity, Style & Mechanics", weight: 10, score: 9, applicable: true, feedback: "Clean prose.", suggestion: "" },
    { id: "citations", label: "Citations & Unsourced Claims", weight: 10, score: 3, applicable: true, feedback: "No sources.", suggestion: "Cite the 2020 figure." },
  ],
};

function Harness(props) {
  const state = useEssayCritique(props);
  return (
    <>
      <CritiqueButton state={state} />
      <CritiquePanel state={state} />
    </>
  );
}

describe("Essay critique", () => {
  it("is disabled until there is an essay", () => {
    render(<Harness essay="  " />);
    expect(screen.getByRole("button", { name: "Critique My Essay" }).disabled).toBe(true);
  });

  it("sends the essay, context and citation style, then shows the rubric", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, json: async () => CRITIQUE });
    render(<Harness topic=" Is X good? " guidance="Defend it." outline="Thesis: yes" essay="My essay." />);
    fireEvent.change(screen.getByLabelText(/Citation style/), { target: { value: "APA" } });
    fireEvent.click(screen.getByRole("button", { name: "Critique My Essay" }));

    const region = await screen.findByRole("region", { name: "Essay critique" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/essay-critique");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      topic: "Is X good?",
      guidance: "Defend it.",
      outline: "Thesis: yes",
      essay: "My essay.",
      citationStyle: "APA",
    });
    expect(screen.getByTestId("essay-score").textContent).toBe("72");
    expect(region.textContent).toMatch(/Analyze your evidence/);
    expect(screen.getByText("5 / 10")).toBeTruthy();
    expect(screen.getByText("N/A")).toBeTruthy();
    expect(screen.getByText("Cite the 2020 figure.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByRole("region", { name: "Essay critique" })).toBeNull();
  });

  it("shows the server's error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({ error: "Key is invalid." }) });
    render(<Harness essay="x" />);
    fireEvent.click(screen.getByRole("button", { name: "Critique My Essay" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Key is invalid.");
  });
});

describe("App essay critique", () => {
  it("puts Critique My Essay under the essay and the feedback beside it", async () => {
    const { default: App } = await import("../src/App.jsx");
    const { container } = render(<App />);
    const button = screen.getByRole("button", { name: "Critique My Essay" });
    expect(button.closest(".essay")).toBeTruthy();
    expect(button.disabled).toBe(true);
    const side = container.querySelector("aside.essay-side");
    expect(side.previousElementSibling.classList.contains("essay")).toBe(true);
  });
});
