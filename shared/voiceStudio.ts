import { z } from "zod";
import { crmKey } from "./crm";

export const voiceStudioTargetSchema = z.object({
  workspaceId: z.string().uuid(), object: crmKey, recordId: z.string().min(1).max(100).optional(),
});
export type VoiceStudioTarget = z.infer<typeof voiceStudioTargetSchema>;
