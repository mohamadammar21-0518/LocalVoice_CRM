import { afterEach, expect, it, vi } from "vitest";
import { guardDemoProcedure } from "./_core/demo";
import { connectionStatus, remoteProvider, remoteSettings } from "./crm/providers";
import { hubspotRequest, isHubSpotConfigured } from "./hubspot";
afterEach(() => vi.unstubAllEnvs());
it("blocks external procedures and provider calls even when credentials exist", async () => {
  vi.stubEnv("DEMO_MODE", "true");
  vi.stubEnv("HUBSPOT_ACCESS_TOKEN", "synthetic-token");
  for (const path of ["salesforce.status", "hubspot.status", "integrations.syncContact", "studio.deployTwenty"]) {
    expect(() => guardDemoProcedure(path)).toThrow("disabled");
  }
  expect(() => guardDemoProcedure("contacts.list")).not.toThrow();
  expect(connectionStatus({} as never).map(c => c.id)).toEqual(["local"]);
  expect(() => remoteSettings({} as never)).toThrow("disabled");
  expect(() => remoteProvider({} as never, {} as never)).toThrow("disabled");
  expect(isHubSpotConfigured()).toBe(false);
  await expect(hubspotRequest("/contacts")).rejects.toThrow("disabled");
});
