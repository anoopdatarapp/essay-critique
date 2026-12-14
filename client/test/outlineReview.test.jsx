import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import OutlineReview from "../src/OutlineReview.jsx";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const FEEDBACK = {
  summary: "Fix the thesis first.",
  criteria: [
    { id: "thesis", label: "Thesis & Prompt Alignment", rating: "developing", feedback: "Too broad.", suggestion: "Narrow it." },
    { id: "body", label: "Body Paragraph Logic", rating: "strong", feedback: "Clear order.", suggestion: "" },
    { id: "evidence", label: "Evidence & Analysis", rating: "missing", feedback: "No evidence.", suggestion: "Add a source per point." },
    { id: "completeness", label: "Completeness", rating: "developing", feedback: "No hook.", suggestion: "Open with a case." },
  ],
};

describe("OutlineReview", () => {
  it("is disabled until there is an outline", () => {
    render(<OutlineReview topic="T" outline="  " />);
    expect(screen.getByRole("button", { name: "What Do You Think?" }).disabled).toBe(true);
  });

  it("sends the topic and outline and shows feedback for each area", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, json: async () => FEEDBACK });
    render(<OutlineReview topic=" Is X good? " guidance="Defend it." outline="Thesis: yes" />);
    fireEvent.click(screen.getByRole("button", { name: "What Do You Think?" }));

    const region = await screen.findByRole("region", { name: "Outline feedback" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/outline-feedback");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ topic: "Is X good?", guidance: "Defend it.", outline: "Thesis: yes" });
    expect(region.textContent).toMatch(/Fix the thesis first/);
    expect(screen.getByText("Evidence & Analysis")).toBeTruthy();
    expect(screen.getByText("Missing")).toBeTruthy();
    expect(screen.getByText("Add a source per point.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Hide" }));
    expect(screen.queryByRole("region", { name: "Outline feedback" })).toBeNull();
  });

  it("shows the server's error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false, json: async () => ({ error: "Key is invalid." }) });
    render(<OutlineReview outline="x" />);
    fireEvent.click(screen.getByRole("button", { name: "What Do You Think?" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Key is invalid.");
  });
});

describe("App outline review", () => {
  it("puts the What Do You Think? button in the panel to the right of the Outline & Notes editor", async () => {
    const { default: App } = await import("../src/App.jsx");
    render(<App />);
    const button = screen.getByRole("button", { name: "What Do You Think?" });
    const panel = button.closest(".outline-side");
    expect(panel).toBeTruthy();
    expect(panel.previousElementSibling.className).toBe("notes");
    expect(button.disabled).toBe(true);
  });
});
