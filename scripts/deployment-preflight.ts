import "dotenv/config";
import { ENV, validateEnvironment } from "../server/_core/env";
import { validateProductionConfig } from "./production-config.mjs";

const failures: string[] = [];
if (process.argv.includes("--compose")) failures.push(...validateProductionConfig(process.env));
try { validateEnvironment(); } catch (error) { failures.push(error instanceof Error ? error.message : "Invalid application environment"); }
try {
  const origin = new URL(ENV.appOrigin);
  if (origin.protocol !== "https:" || ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname)) failures.push("Public deployment requires a chosen HTTPS domain");
} catch { failures.push("APP_ORIGIN must be a valid public HTTPS origin"); }
for (const name of ["JWT_SECRET", "LOCAL_ADMIN_PASSWORD", "VOICE_SERVICE_TOKEN"] as const) {
  const value = process.env[name] ?? "";
  if (!value || /^(replace|change|example|test|ci-only|review-only)/i.test(value)) failures.push(`${name} must be provisioned with a non-placeholder secret`);
}
for (const name of ["BACKUP_ENCRYPTION_KEY", "SALESFORCE_TOKEN_ENCRYPTION_KEY", "HUBSPOT_TOKEN_ENCRYPTION_KEY"]) {
  const value = process.env[name] ?? "";
  const required = name === "BACKUP_ENCRYPTION_KEY" || (name.startsWith("SALESFORCE") ? !!process.env.SALESFORCE_CLIENT_ID : !!process.env.HUBSPOT_CLIENT_ID);
  if (required && (Buffer.from(value, "base64").length !== 32 || Buffer.from(value, "base64").toString("base64") !== value)) failures.push(`${name} must be a canonical base64 32-byte key`);
}
if ((process.env.VOICE_SERVICE_TOKEN?.length ?? 0) < 32) failures.push("VOICE_SERVICE_TOKEN must contain at least 32 random characters");
console.log(JSON.stringify({ passed: !failures.length, failures, scope: "Configuration only; does not certify TLS trust, backups, monitoring, capacity or external integration acceptance" }, null, 2));
if (failures.length) process.exitCode = 1;
