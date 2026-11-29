import { execFileSync, spawnSync } from 'child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, statSync, writeFileSync, utimesSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

// SEC-DAT-06 (should): backups are encrypted, and access to them is restricted and logged. The helpers of scripts/backup/lib.sh
// (the part of backup.sh and restore.sh that touches the data) run here with openssl only; the whole backup and restore of the
// running system is the rehearsal, scripts/backup/restore_rehearsal.sh (docs/security/restore-rehearsal.md).
const ROOT = join(__dirname, '..', '..', '..');
const LIB = join(ROOT, 'scripts/backup/lib.sh');

const sh = (dir: string, script: string, env: Record<string, string> = {}) =>
  spawnSync('sh', ['-c', `set -eu; . ${LIB}; ${script}`], {
    env: { ...process.env, BACKUP_DIR: join(dir, 'bk'), BACKUP_KEY_FILE: join(dir, 'key'), ...env },
    encoding: 'utf8',
  });

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'tb-bk-'));
  writeFileSync(join(dir, 'key'), 'k3y-material-for-the-test-only-0123456789abcdefghij\n', { mode: 0o600 });
  writeFileSync(join(dir, 'plain'), 'PGDMP personal data: Rahim Ahmed 01700000001 buyer@trustbazaar.test\n'.repeat(50));
  return dir;
}

describe('SEC-DAT-06 backups are encrypted, restricted and logged', () => {
  it('SEC-DAT-06 an encrypted backup holds no plaintext and decrypts back to the original', () => {
    const d = setup();
    const r = sh(d, 'tb_need_dir; tb_encrypt "$0/plain" "$BACKUP_DIR/b.enc"; tb_decrypt "$BACKUP_DIR/b.enc" "$0/out"'.replace(/\$0/g, d));
    expect(r.status).toBe(0);
    const enc = readFileSync(join(d, 'bk/b.enc'));
    expect(enc.includes('PGDMP')).toBe(false);
    expect(enc.includes('Rahim')).toBe(false);
    expect(readFileSync(join(d, 'out'), 'utf8')).toBe(readFileSync(join(d, 'plain'), 'utf8'));
    expect(existsSync(join(d, 'bk/b.enc.mac'))).toBe(true);
  });

  it('SEC-DAT-06 a changed backup is refused before it is decrypted', () => {
    const d = setup();
    sh(d, `tb_need_dir; tb_encrypt "${d}/plain" "$BACKUP_DIR/b.enc"`);
    const f = join(d, 'bk/b.enc');
    const bytes = readFileSync(f);
    bytes[bytes.length - 20] ^= 0x01;
    writeFileSync(f, bytes);
    const r = sh(d, `tb_decrypt "$BACKUP_DIR/b.enc" "${d}/out"`);
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/integrity check/);
    expect(existsSync(join(d, 'out'))).toBe(false);
  });

  it('SEC-DAT-06 a backup cannot be opened with another key', () => {
    const d = setup();
    sh(d, `tb_need_dir; tb_encrypt "${d}/plain" "$BACKUP_DIR/b.enc"`);
    writeFileSync(join(d, 'other'), 'a-different-key-0123456789abcdefghijklmnopqrstuvwxyz\n', { mode: 0o600 });
    const r = sh(d, `tb_decrypt "$BACKUP_DIR/b.enc" "${d}/out"`, { BACKUP_KEY_FILE: join(d, 'other') });
    expect(r.status).not.toBe(0);
    expect(existsSync(join(d, 'out'))).toBe(false);
  });

  it('SEC-DAT-06 access is restricted: the folder is mode 700, new files are private, and a key readable by others is refused', () => {
    const d = setup();
    sh(d, `tb_need_dir; tb_encrypt "${d}/plain" "$BACKUP_DIR/b.enc"`);
    expect(statSync(join(d, 'bk')).mode & 0o077).toBe(0);
    expect(statSync(join(d, 'bk/b.enc')).mode & 0o077).toBe(0);
    expect(statSync(join(d, 'bk/b.enc.mac')).mode & 0o077).toBe(0);
    chmodSync(join(d, 'key'), 0o644);
    const r = sh(d, 'tb_need_key');
    expect(r.status).not.toBe(0);
    expect(r.stderr).toMatch(/readable by others/);
  });

  it('SEC-DAT-06 every action is logged with the time, the user and the file, and never the key or the content', () => {
    const d = setup();
    sh(d, `tb_need_dir; tb_log backup tb-20261129T000000Z.db.enc; tb_log restore-database tb-20261129T000000Z.db.enc`);
    const log = readFileSync(join(d, 'bk/backup.log'), 'utf8').trim().split('\n');
    expect(log).toHaveLength(2);
    expect(log[0]).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ \S+ backup tb-20261129T000000Z\.db\.enc$/);
    expect(log.join('\n')).not.toContain('k3y-material');
    expect(statSync(join(d, 'bk/backup.log')).mode & 0o077).toBeLessThanOrEqual(0o044); // appended by the owner; the folder itself is 700
  });

  it('SEC-DAT-06 old backups are pruned to the last 14 days and the Sunday copies of the last 8 weeks (DV-64)', () => {
    const d = setup();
    const days = (n: number) => new Date(Date.now() - n * 86400_000);
    const stamp = (dt: Date) =>
      dt
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d+Z$/, 'Z');
    sh(d, 'tb_need_dir');
    const made: Record<string, number> = {};
    for (let n = 0; n < 70; n++) {
      const dt = days(n);
      const f = join(d, `bk/tb-${stamp(dt)}.db.enc`);
      writeFileSync(f, 'x');
      made[f] = n;
    }
    const r = sh(d, 'tb_prune');
    expect(r.status).toBe(0);
    const kept = readdirSync(join(d, 'bk')).filter((x) => x.endsWith('.db.enc'));
    const ages = kept.map((x) => made[join(d, 'bk', x)]);
    expect(ages.filter((a) => a < 14)).toHaveLength(14);
    expect(ages.filter((a) => a >= 14).every((a) => a < 56 && days(a).getUTCDay() === 0)).toBe(true);
    expect(ages.filter((a) => a >= 14).length).toBeGreaterThanOrEqual(5);
    expect(ages.some((a) => a >= 56)).toBe(false);
    utimesSync(join(d, 'bk'), new Date(), new Date());
  });

  it('SEC-DAT-06 the backup and restore scripts take the folder and the key from the environment and keep both out of git', () => {
    const backup = readFileSync(join(ROOT, 'scripts/backup/backup.sh'), 'utf8');
    const restore = readFileSync(join(ROOT, 'scripts/backup/restore.sh'), 'utf8');
    expect(backup).toMatch(/tb_need_key/);
    expect(backup).toMatch(/tb_encrypt "\$tmp\/db"/);
    expect(backup).toMatch(/tb_encrypt "\$tmp\/files"/);
    expect(restore).toMatch(/tb_decrypt/);
    expect(restore).toMatch(/--replace/); // a restore never overwrites accounts by accident
    const ignore = readFileSync(join(ROOT, '.gitignore'), 'utf8');
    expect(ignore).toMatch(/^backups\/$/m);
    expect(ignore).toMatch(/^\*\.backup\.key$/m);
    expect(execFileSync('sh', ['-n', LIB]).toString()).toBe('');
  });
});
