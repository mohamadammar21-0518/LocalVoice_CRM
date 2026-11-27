import { expect, it } from "vitest";
import { commonCrmIntent } from "./intentRules";
it("composes explicit lookup/note/reminder clauses without inventing values", () => {
  const intent = commonCrmIntent("Look up Priya Nair, add a note that Budget is RM 500, and remind me tomorrow to send the draft");
  expect(intent?.kind).toBe("propose");
  expect(intent?.actions.map(a => a.type)).toEqual(["lookup_contact", "add_note", "create_follow_up"]);
  expect(intent?.actions[1].note).toBe("Budget is RM 500");
  expect(intent?.actions[2]).toMatchObject({ contactName: "Priya Nair", taskTitle: "send the draft", dateExpression: "tomorrow" });
});
it("leaves ambiguous compound writes to the planner", () => {
  for (const prompt of [
    "Look up Priya Nair, add a note that she said no, unless approved, and remind me tomorrow to send the draft",
    "Look up Priya Nair, add a note that budget approved, and remind me tomorrow to send and delete the draft",
    "Look up Priya Nair, add a note that budget approved, and remind me someday to send the draft",
  ]) expect(commonCrmIntent(prompt)).toBeNull();
});
