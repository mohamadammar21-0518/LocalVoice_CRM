import { statfs } from 'node:fs/promises';
import os from 'node:os';
import { resolve } from 'node:path';

export async function checkBuildCapacity(path = resolve(import.meta.dirname, '..')) {
  const disk = await statfs(path);
  const freeDiskGiB = disk.bavail * disk.bsize / 1024 ** 3;
  const freeMemoryGiB = os.freemem() / 1024 ** 3;
  const failures = [];
  if (freeDiskGiB < 5) failures.push('Free at least 5 GiB on the workspace drive before local builds; allow additional space for Docker images.');
  if (freeMemoryGiB < 1) failures.push('Free at least 1 GiB RAM before building; close unused applications.');
  return { passed: failures.length === 0, freeDiskGiB: +freeDiskGiB.toFixed(2), freeMemoryGiB: +freeMemoryGiB.toFixed(2), failures };
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const result = await checkBuildCapacity();
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.passed ? 0 : 1;
}
