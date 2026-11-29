import { randomBytes, randomUUID } from 'crypto';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { loadConfig } from '../../src/kernel/config/config';
import { signAccessToken } from '../../src/modules/identity/security/access-token';
import { STAFF_COOKIES, USER_COOKIES } from '../../src/modules/identity/security/cookies';
import { csrfToken } from '../../src/modules/identity/security/csrf';
import { hashGrant, stepUpKey } from '../../src/modules/identity/security/step-up';
import { encryptField } from '../../src/modules/identity/crypto/field-crypto';
import { ARGON2_PARAMS } from '../../src/modules/identity/crypto/password';
import { hashRecoveryCode } from '../../src/modules/identity/crypto/totp';
import { requireEnv, useTestSecrets } from './env';
import { withFreshPhone } from './phones';

// Accounts and sessions for API tests, created as tb_app (the rows stay: tb_app may not delete users,
// so every value that must be unique is random). Tokens and CSRF values are made with the same keys the
// backend under test uses.
export class IdentityFixtures {
  private constructor(
    private readonly db: DataSource,
    private readonly redis: Redis,
  ) {}

  static async open(): Promise<IdentityFixtures> {
    useTestSecrets();
    const db = await new DataSource({ type: 'postgres', url: requireEnv('DATABASE_URL') }).initialize();
    return new IdentityFixtures(db, new Redis(requireEnv('REDIS_URL')));
  }

  async close(): Promise<void> {
    await this.db.destroy();
    this.redis.disconnect();
  }

  private get config() {
    return loadConfig(process.env);
  }

  async user(o: { kyc?: string; emailVerified?: boolean; status?: 'active' | 'suspended' | 'closed' } = {}): Promise<string> {
    const closed = o.status === 'closed';
    const [{ id }] = await withFreshPhone((local) =>
      this.db.query(
        `INSERT INTO identity.users (display_name, phone_e164, phone_verified_at, email, email_verified_at, password_hash,
                                   password_single_factor_ok, adult_confirmed_at, kyc_status, account_status, closed_at)
       VALUES ('Test user', $1, now(), $2, $3, '$argon2id$v=19$test', true, now(), $4, $5, $6) RETURNING id`,
        [
          `+88${local}`,
          `t-${randomUUID()}@tb.test`,
          o.emailVerified === false ? null : new Date(),
          o.kyc ?? 'verified',
          o.status ?? 'active',
          closed ? new Date() : null,
        ],
      ),
    );
    return id;
  }

  async staff(role: 'operator' | 'administrator', status: 'active' | 'pending_mfa' | 'disabled' = 'active'): Promise<string> {
    const id = randomUUID();
    await this.db.query(
      `INSERT INTO identity.staff_accounts (id, email, display_name, role, status, password_hash, created_by, disabled_at)
       VALUES ($1, $2, 'Test staff', $3, $4, '$argon2id$v=19$test', $1, $5)`,
      [id, `s-${id}@tb.test`, role, status, status === 'disabled' ? new Date() : null],
    );
    return id;
  }

  /** A staff member who can sign in: a real password and, unless pending_mfa, a confirmed TOTP factor. */
  async staffAccount(role: 'operator' | 'administrator', o: { status?: 'active' | 'pending_mfa'; email?: string; phone?: string } = {}) {
    const id = randomUUID();
    const password = `staff pw ${randomUUID()}`;
    const email = o.email ?? `s-${id}@tb.test`;
    const status = o.status ?? 'active';
    await this.db.query(
      `INSERT INTO identity.staff_accounts (id, email, display_name, role, status, password_hash, phone_e164, created_by)
       VALUES ($1, $2, 'Staff member', $3, $4, $5, $6, $1)`,
      [id, email, role, status, await argon2.hash(password, ARGON2_PARAMS), o.phone ?? null],
    );
    let totpSecret: string | undefined;
    if (status === 'active') {
      totpSecret = authenticator.generateSecret(20);
      const factorId = randomUUID();
      const blob = encryptField(this.config.keys.field, Buffer.from(totpSecret), { table: 'totp_factors', column: 'secret_enc', rowId: factorId });
      await this.db.query(
        `INSERT INTO identity.totp_factors (id, principal_type, staff_id, secret_enc, key_version, confirmed_at) VALUES ($1, 'staff', $2, $3, $4, now())`,
        [factorId, id, blob, this.config.keys.field.current],
      );
    }
    return { staffId: id, email, password, totpSecret };
  }

  /** A session; idleSeconds/absoluteSeconds may be negative for an expired one. */
  async session(
    principal: { userId: string } | { staffId: string },
    o: { idleSeconds?: number; absoluteSeconds?: number; ended?: boolean } = {},
  ): Promise<string> {
    const isUser = 'userId' in principal;
    const idle = o.idleSeconds ?? 1800;
    const absolute = Math.max(idle, o.absoluteSeconds ?? 86400);
    const [{ id }] = await this.db.query(
      `INSERT INTO identity.sessions (principal_type, user_id, staff_id, idle_expires_at, absolute_expires_at,
                                      ended_at, end_reason, last_seen_at)
       VALUES ($1, $2, $3, now() + make_interval(secs => $4), now() + make_interval(secs => $5), $6, $7, now() - interval '1 hour')
       RETURNING id`,
      [
        isUser ? 'user' : 'staff',
        isUser ? principal.userId : null,
        isUser ? null : principal.staffId,
        idle,
        absolute,
        o.ended ? new Date() : null,
        o.ended ? 'logout' : null,
      ],
    );
    return id;
  }

  /** A user who can sign in: a real Argon2id password, and optionally TOTP with recovery codes. */
  /** `emailTwoStep` is off unless a test asks for it, so the many tests that sign in with the password alone keep doing so (U10-25); the tests of the step turn it on. */
  async account(
    o: { password?: string; mfa?: boolean; status?: 'active' | 'suspended' | 'closed'; weakHash?: boolean; kyc?: string; emailTwoStep?: boolean } = {},
  ) {
    const password = o.password ?? `pw-${randomUUID()}`;
    const params = o.weakHash ? { ...ARGON2_PARAMS, memoryCost: 4096, timeCost: 1 } : ARGON2_PARAMS;
    const hash = await argon2.hash(password, params);
    const email = `a-${randomUUID()}@TB.test`;
    const closed = o.status === 'closed';
    let local = '';
    const [{ id }] = await withFreshPhone((drawn) => {
      local = drawn;
      return this.db.query(
        `INSERT INTO identity.users (display_name, phone_e164, phone_verified_at, email, email_verified_at, password_hash,
                                     password_single_factor_ok, mfa_enabled, adult_confirmed_at, kyc_status, account_status, closed_at, email_two_step)
         VALUES ('Signer', $1, now(), $2, now(), $3, true, $4, now(), $7, $5, $6, $8) RETURNING id`,
        [`+88${drawn}`, email, hash, o.mfa === true, o.status ?? 'active', closed ? new Date() : null, o.kyc ?? 'verified', o.emailTwoStep === true],
      );
    });
    const phone = `+88${local}`;
    let totpSecret: string | undefined;
    const recoveryCodes: string[] = [];
    if (o.mfa) {
      totpSecret = authenticator.generateSecret();
      const factorId = randomUUID();
      const blob = encryptField(this.config.keys.field, Buffer.from(totpSecret), { table: 'totp_factors', column: 'secret_enc', rowId: factorId });
      await this.db.query(
        `INSERT INTO identity.totp_factors (id, principal_type, user_id, secret_enc, key_version, confirmed_at)
         VALUES ($1, 'user', $2, $3, $4, now())`,
        [factorId, id, blob, this.config.keys.field.current],
      );
      for (let i = 0; i < 3; i++) {
        const code = randomBytes(6)
          .toString('hex')
          .toUpperCase()
          .replace(/(.{4})(.{4})(.{4})/, '$1-$2-$3');
        recoveryCodes.push(code);
        await this.db.query(`INSERT INTO identity.recovery_codes (totp_factor_id, code_hash) VALUES ($1, $2)`, [factorId, hashRecoveryCode(code)]);
      }
    }
    return { userId: id as string, password, phone, local, email, totpSecret, recoveryCodes };
  }

  query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.db.query(sql, params);
  }

  async lastSeen(sessionId: string): Promise<Date> {
    const [{ last_seen_at }] = await this.db.query('SELECT last_seen_at FROM identity.sessions WHERE id = $1', [sessionId]);
    return last_seen_at;
  }

  /** Request headers of a browser holding this session: cookies, Origin and the CSRF header. */
  headers(sessionId: string, sub: string, pt: 'user' | 'staff', o: { ttlSeconds?: number; csrf?: string } = {}): Record<string, string> {
    const cfg = this.config;
    const names = pt === 'staff' ? STAFF_COOKIES : USER_COOKIES;
    const at = signAccessToken(cfg.keys.jwt, { sub, sid: sessionId, pt }, o.ttlSeconds ?? 900, new Date());
    const csrf = csrfToken(cfg.secrets.csrfKey, sessionId);
    return {
      cookie: `${names.access}=${at}; ${names.csrf}=${csrf}`,
      origin: cfg.publicOrigin,
      'x-csrf-token': o.csrf ?? csrf,
    };
  }

  /** Lifts the 60-second gap between SMS sends to one number, so a test can ask for a second code. */
  async clearSendGap(phone: string): Promise<void> {
    const keys = await this.redis.keys(`otp:gap:*:${phone}`);
    if (keys.length) await this.redis.del(...keys);
  }

  /** Stores a step-up grant as StepUpService will (U1-05) and returns the grant for X-Step-Up. */
  async stepUpGrant(sessionId: string, action: string): Promise<string> {
    const grant = randomBytes(32).toString('base64url');
    await this.redis.set(stepUpKey(sessionId, action), hashGrant(grant), 'EX', 300);
    return grant;
  }
}
