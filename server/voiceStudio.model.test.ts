import { expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
const api = vi.hoisted(() => ({ get: vi.fn(), records: vi.fn(), draft: vi.fn(), confirm: vi.fn(), reject: vi.fn() }));
vi.mock("./crm/router", () => ({ studioRouter: { createCaller: () => api } }));
import { prepareStudioCall } from "./voiceCallStudio";
import { suggestVoiceWording } from "./voiceWording";

it.skipIf(process.env.EVALUATE_VOICE_MODEL !== "true")("real local model interprets imperfect wording without executing writes", async () => {
  const ctx = { user: { id: 1 } } as TrpcContext;
  const target = { workspaceId: "00000000-0000-4000-8000-000000000001", object: "people" };
  api.get.mockResolvedValue({ provider: "local", blueprint: { objects: [{ key: "people", label: "Person", plural: "People", fields: [{ key: "name", label: "Name", type: "text", required: true }, { key: "company", label: "Company", type: "text" }] }] } });
  api.records.mockResolvedValue({ records: [{ id: "fixture-record", values: { name: "Nova Test", company: "Example Labs" } }], truncated: false });
  api.draft.mockResolvedValue({ id: "fixture-proposal" });
  for (const [text, operation] of [["please add person name Nova Test company Example Labs", "create"], ["Nova Test company change to New Labs please", "update"], ["delete person Nova Test", "delete"]]) {
    const result = await prepareStudioCall(ctx, text, target, new AbortController().signal);
    expect(result.change, text).toBeDefined();
    expect(api.draft.mock.lastCall?.[0].action.operation, text).toBe(operation);
  }
  expect(api.confirm).not.toHaveBeenCalled();
  const wording = await suggestVoiceWording("please add note customer say budget not approved 500 ringgit");
  expect(wording.suggestion).toMatch(/500/);
  expect(wording.suggestion).toMatch(/not/);
}, 180_000);
