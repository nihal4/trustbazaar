// Prints, as shell `export` lines, the environment of the backend service of the Compose system (its secrets and keys), so the seed makes sessions that the
// system accepts: `eval "$(docker compose ... config --format json | node loadtest/env.mjs)"`. DATABASE_URL and REDIS_URL are left out: the host reaches them on other addresses.
import { readFileSync } from 'node:fs';
const config = JSON.parse(readFileSync(0, 'utf8'));
const env = config.services.backend.environment ?? {};
const quote = (v) => `'${String(v).replace(/'/g, `'\\''`)}'`;
for (const [k, v] of Object.entries(env)) {
  if (k === 'DATABASE_URL' || k === 'REDIS_URL' || v === null || v === '') continue;
  console.log(`export ${k}=${quote(v)}`);
}
