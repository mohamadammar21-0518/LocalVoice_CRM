import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir, writeFile, readFile, rm, access } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import mysql from "mysql2/promise";

// The supplied account must create/drop disposable databases. Never uses app data.
assert.equal(process.env.BACKUP_DRILL_DISPOSABLE, "true", "Explicit disposable database permission required");
assert.ok(process.env.BACKUP_DRILL_ADMIN_URL, "BACKUP_DRILL_ADMIN_URL required");
const adminUrl = new URL(process.env.BACKUP_DRILL_ADMIN_URL);
const admin = await mysql.createConnection(adminUrl.toString());
const suffix = randomBytes(6).toString("hex");
const sourceName = `lv_drill_source_${suffix}`, targetName = `lv_drill_target_${suffix}`;
const root = await mkdtemp(path.join(tmpdir(), "localvoice-drill-"));
const audio = path.join(root, "audio"), restored = path.join(root, "restored"), backup = path.join(root, "backup");
const url = name => { const value = new URL(adminUrl); value.pathname = `/${name}`; return value.toString(); };
const env = { ...process.env, DATABASE_URL: url(sourceName), RESTORE_DATABASE_URL: url(targetName), LOCAL_STORAGE_PATH: audio, AUDIO_RETENTION_DAYS: "30", BACKUP_ENCRYPTION_KEY: randomBytes(32).toString("base64") };
function run(script, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ["--import", "tsx", script, ...args], { env, stdio: "inherit", windowsHide: true });
    child.on("error", reject);
    child.on("exit", code => code === 0 ? resolve() : reject(new Error(`${script} failed (${code})`)));
  });
}
try {
  await admin.query(`CREATE DATABASE ${sourceName}`);
  await admin.query(`CREATE DATABASE ${targetName}`);
  await run("scripts/migrate.ts", ["--apply"]);
  await mkdir(audio);
  const filename = "1-recordings_restore-fixture.wav";
  const bytes = Buffer.from("RIFF-disposable-backup-fixture-WAVE");
  await writeFile(path.join(audio, filename), bytes);
  const source = await mysql.createConnection(url(sourceName));
  try {
    await source.query("INSERT INTO users (id,openId,name,role) VALUES (1,'restore-fixture','Restore Fixture','user')");
    await source.query("INSERT INTO contacts (userId,firstName,lastName) VALUES (1,'Restore','Fixture')");
    await source.query("INSERT INTO recordings (userId,filename,mimeType,storageKey,storageUrl,sizeBytes) VALUES (1,?,'audio/wav',?,'fixture',?)", [filename, filename, bytes.length]);
  } finally { await source.end(); }
  await run("scripts/backup.ts", ["backup", backup, "--quiesced"]);
  await run("scripts/backup.ts", ["verify", backup]);
  await run("scripts/backup.ts", ["restore", backup, restored, "--confirm-empty-target"]);
  const target = await mysql.createConnection(url(targetName));
  try {
    const [rows] = await target.query("SELECT firstName,lastName FROM contacts WHERE userId=1");
    assert.deepEqual(rows.map(r => [r.firstName,r.lastName]), [["Restore","Fixture"]]);
    assert.deepEqual(await readFile(path.join(restored, filename)), bytes);
  } finally { await target.end(); }
  const retentionSource = await mysql.createConnection(url(sourceName));
  try {
    await retentionSource.query("UPDATE recordings SET createdAt = DATE_SUB(NOW(), INTERVAL 40 DAY)");
    await run("scripts/retention.ts", ["--apply"]);
    const [rows] = await retentionSource.query("SELECT id FROM recordings");
    assert.equal(rows.length, 0);
    await assert.rejects(access(path.join(audio, filename)), { code: "ENOENT" });
    assert.deepEqual(await readFile(path.join(restored, filename)), bytes, "Retention must not affect the separate restored copy");
  } finally { await retentionSource.end(); }
  console.log("PASS: migrated disposable database, encrypted backup, authentication, restore, CRM row, recording bytes and retention cleanup");
} finally {
  await admin.query(`DROP DATABASE IF EXISTS ${sourceName}`);
  await admin.query(`DROP DATABASE IF EXISTS ${targetName}`);
  await admin.end();
  await rm(root, { recursive: true, force: true });
}
