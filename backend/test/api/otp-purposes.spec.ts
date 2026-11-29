import { randomUUID } from 'crypto';
import { loadConfig } from '../../src/kernel/config/config';
import { NOTIFICATIONS, ForwardedNotifications } from '../../src/modules/identity/adapters/notifications';
import { startApp, TestApp } from '../support/app';
import { Browser } from '../support/browser';
import { IdentityFixtures } from '../support/identity';

// U1-14: the sends of one-time codes are limited per number (CP-05: 5 an hour, 15 a day), and counted for each purpose on its own, so that a
// tester who asks for a step-up code several times is not locked out of a password reset to the same number (a tester was, for 34 minutes).
describe('one-time code sends are counted for each purpose', () => {
  let t: TestApp;
  let fx: IdentityFixtures;
  let origin: string;
  let notes: ForwardedNotifications;

  beforeAll(async () => {
    t = await startApp();
    fx = await IdentityFixtures.open();
    origin = loadConfig(process.env).publicOrigin;
    notes = t.app.get<ForwardedNotifications>(NOTIFICATIONS);
  });
  afterAll(async () => {
    await fx?.close();
    await t?.close();
  });

  const sms = (to: string, template: string) => notes.sent.filter((m) => m.channel === 'sms' && m.to === to && m.template === template);

  it('SEC-AUTH-09 five step-up codes an hour go to a number, the sixth is refused, and a password reset to the same number is still sent', async () => {
    const a = await fx.account({ password: `pw ${randomUUID()}` });
    const b = new Browser(t, origin);
    expect((await b.post('/auth/signin', { login: a.phone, password: a.password })).status).toBe(204);

    for (let i = 0; i < 5; i++) {
      await fx.clearSendGap(a.phone); // the 60-second gap between two sends has its own test
      expect((await b.post('/auth/step-up/start', { action: 'account.close' })).status).toBe(200);
    }
    expect(sms(a.phone, 'otp_step_up')).toHaveLength(5);
    await fx.clearSendGap(a.phone);
    const sixth = await b.post('/auth/step-up/start', { action: 'account.close' });
    expect(sixth.status).toBe(429);
    expect(Number(sixth.headers.get('retry-after'))).toBeGreaterThan(0);

    // the same number, another purpose: its own allowance
    expect((await new Browser(t, origin).post('/auth/password/forgot', { login: a.local })).status).toBe(202);
    expect(sms(a.phone, 'otp_password_reset')).toHaveLength(1);

    // and the step-up allowance is still used up
    await fx.clearSendGap(a.phone);
    expect((await b.post('/auth/step-up/start', { action: 'account.close' })).status).toBe(429);
  });

  it('SEC-AUTH-09 within one purpose the 60-second gap between two sends still holds', async () => {
    const a = await fx.account({ password: `pw ${randomUUID()}` });
    const b = new Browser(t, origin);
    expect((await b.post('/auth/signin', { login: a.phone, password: a.password })).status).toBe(204);
    expect((await b.post('/auth/step-up/start', { action: 'account.close' })).status).toBe(200);
    const early = await b.post('/auth/step-up/start', { action: 'account.close' });
    expect(early.status).toBe(429);
    expect(Number(early.headers.get('retry-after'))).toBeLessThanOrEqual(60);
  });
});
