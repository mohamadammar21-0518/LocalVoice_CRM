import { describe, expect, it } from "vitest";
import cases from "../evaluation/crm-command-cases.json";
import { commonCrmIntent } from "./intentRules";

describe("five-command deterministic coverage", () => {
  it.each(cases)("$id: $prompt", sample => {
    const result = commonCrmIntent(sample.prompt);
    expect(result?.kind).toBe(sample.expectedKind);
    expect(result?.contactQuery).toBe(sample.contactName);
    if (sample.expectedAction) expect(result?.actions.map(a => a.type)).toEqual([sample.expectedAction]);
    if (sample.category === "note") expect(result?.actions[0].note).toBe("the demo budget is approved");
    if (sample.category === "follow_up") expect(result?.actions[0]).toMatchObject({ dateExpression: "tomorrow", taskTitle: "send the demo proposal" });
    if (sample.category === "tasks") expect(result?.taskFilter).toBe("open");
  });
  it.each(["Don't add a note for Maya Chen that approved", "Create a follow-up for Maya Chen sometime to call", "Find Maya Chen and delete her contact"])("does not fast-path ambiguous or negated requests: %s", prompt => {
    expect(commonCrmIntent(prompt)).toBeNull();
  });
});
