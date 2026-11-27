import { TRPCError } from "@trpc/server";

// Runtime configuration, shared by HTTP, tRPC and internal provider callers.
export const demoMode = () => process.env.DEMO_MODE === "true";
export function requireExternalIntegrations() {
  if (demoMode()) throw new TRPCError({ code: "FORBIDDEN", message: "External integrations are disabled in this local CRM demo." });
}
export function guardDemoProcedure(path: string) {
  if (/^(salesforce|hubspot|integrations)\./.test(path) || /^studio\.(previewTwenty|deployTwenty)$/.test(path)) requireExternalIntegrations();
}
