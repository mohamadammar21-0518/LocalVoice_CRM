import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import TranscriptCorrection from "./TranscriptCorrection";
import VoicePlaybook from "./VoicePlaybook";

afterEach(cleanup);
it("previews a correction and applies only after explicit action", () => {
  const apply = vi.fn();
  render(<TranscriptCorrection text="Add a note for Maria about the quote" disabled={false} onApply={apply} />);
  fireEvent.change(screen.getByLabelText("Exact words to replace"), { target: { value: "Maria" } });
  fireEvent.change(screen.getByLabelText("Correct wording"), { target: { value: "Maya" } });
  expect(apply).not.toHaveBeenCalled();
  expect(screen.getByLabelText("Corrected transcript preview").textContent).toContain("for Maya");
  fireEvent.click(screen.getByRole("button", { name: "Apply correction", hidden: true }));
  expect(apply).toHaveBeenCalledWith("Add a note for Maya about the quote");
});
it("refuses ambiguous replacements and disables editing during processing", () => {
  const { rerender } = render(<TranscriptCorrection text="Maya called Maya" disabled={false} onApply={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Exact words to replace"), { target: { value: "Maya" } });
  expect(screen.getByRole("button", { name: "Apply correction", hidden: true })).toBeDisabled();
  rerender(<TranscriptCorrection text="Maya called Maya" disabled onApply={vi.fn()} />);
  expect(screen.getByLabelText("Exact words to replace")).toBeDisabled();
});
it("builds a note request without submitting a CRM operation", () => {
  const use = vi.fn();
  render(<VoicePlaybook disabled={false} hasDraft={false} onUse={use} />);
  fireEvent.click(screen.getByRole("button", { name: /After the conversation/, hidden: true }));
  fireEvent.change(screen.getByLabelText("Who is this about?"), { target: { value: "Maya Chen" } });
  fireEvent.change(screen.getByLabelText("What should you remember?"), { target: { value: "Budget is approved" } });
  expect(use).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Use this request", hidden: true }));
  expect(use).toHaveBeenCalledWith("Add a note for Maya Chen: Budget is approved");
});
