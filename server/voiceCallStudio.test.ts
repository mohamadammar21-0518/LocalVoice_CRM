import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
const f = vi.hoisted(() => ({ get: vi.fn(), records: vi.fn(), draft: vi.fn(), confirm: vi.fn(), reject: vi.fn(), llm: vi.fn() }));
vi.mock("./crm/router", () => ({ studioRouter: { createCaller: () => f } }));
vi.mock("./_core/llm", () => ({ invokeLLM: f.llm }));
import { prepareStudioCall } from "./voiceCallStudio";
const target = { workspaceId: "00000000-0000-4000-8000-000000000001", object: "contacts" };
const context = { user: { id: 7 } } as TrpcContext;
const signal = () => new AbortController().signal;
function plan(operation: string, search: string | null = null) { f.llm.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ operation, search, values: operation === "delete" || operation === "read" ? {} : { name: "Maya" }, question: null }) } }] }); }
beforeEach(() => {
  vi.clearAllMocks();
  f.get.mockResolvedValue({ provider: "local", blueprint: { objects: [{ key: "contacts", label: "Contact", plural: "Contacts", fields: [{ key: "name", label: "Name", type: "text" }] }] } });
  f.records.mockResolvedValue({ records: [{ id: "record-1", values: { name: "Maya" } }], truncated: false });
  f.draft.mockResolvedValue({ id: "proposal-1" });
  f.confirm.mockResolvedValue({}); f.reject.mockResolvedValue({});
});
describe("template voice actions", () => {
  it("prepares creation without writing until confirmation executes", async () => {
    plan("create"); const result = await prepareStudioCall(context, "add contact Maya", target, signal());
    expect(f.draft).toHaveBeenCalledWith({ workspaceId: target.workspaceId, action: { operation: "create", object: "contacts", values: { name: "Maya" } } });
    expect(f.confirm).not.toHaveBeenCalled(); await result.change!.execute();
    expect(f.confirm).toHaveBeenCalledWith({ workspaceId: target.workspaceId, proposalId: "proposal-1" });
  });
  it("resolves named edits to a stored record ID", async () => {
    plan("update", "Maya"); await prepareStudioCall(context, "change Maya name", target, signal());
    expect(f.draft.mock.calls[0][0].action.recordId).toBe("record-1");
  });
  it("marks deletion for special confirmation", async () => {
    plan("delete", "Maya"); const result = await prepareStudioCall(context, "delete Maya", target, signal());
    expect(result.change!.delete).toBe(true); expect(f.confirm).not.toHaveBeenCalled();
    await result.change!.execute(); expect(f.confirm.mock.calls[0][0].deleteText).toBe("DELETE");
  });
  it("refuses missing, ambiguous or truncated edit targets", async () => {
    plan("update"); expect((await prepareStudioCall(context, "change name", target, signal())).change).toBeUndefined();
    plan("update", "Maya");
    f.records.mockResolvedValue({ records: [{ id: "a", values: {} }, { id: "b", values: {} }], truncated: false });
    expect((await prepareStudioCall(context, "change Maya", target, signal())).change).toBeUndefined();
    f.records.mockResolvedValue({ records: [{ id: "a", values: {} }], truncated: true });
    expect((await prepareStudioCall(context, "change Maya", target, signal())).change).toBeUndefined();
    expect(f.draft).not.toHaveBeenCalled();
  });
  it("does not turn reads or bulk requests into drafts", async () => {
    plan("read"); await prepareStudioCall(context, "show contacts", target, signal());
    plan("delete", "Maya"); await prepareStudioCall(context, "delete every contact", target, signal());
    expect(f.draft).not.toHaveBeenCalled();
  });
  it("propagates denied access and blocks remote workspace bypass", async () => {
    f.get.mockRejectedValueOnce(new Error("denied"));
    await expect(prepareStudioCall(context, "create", target, signal())).rejects.toThrow("denied");
    f.get.mockResolvedValueOnce({ provider: "hubspot" });
    await expect(prepareStudioCall(context, "create", target, signal())).rejects.toThrow("local Studio");
    expect(f.llm).not.toHaveBeenCalled();
  });
});
