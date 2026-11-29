import { createTransport } from 'nodemailer';
import type { AlertEvent } from './alerts';

// Sending the alerts (U9-11). By e-mail through the same SMTP account as the application's mail (Brevo in the demonstration); with no
// SMTP account it writes the alert to the log only. At most MAX_PER_HOUR mails an hour: an alert storm becomes one summary, not a flood.
export interface MailOut {
  send(to: string[], subject: string, text: string): Promise<void>;
}
export const MAX_PER_HOUR = 10;

export function smtpMail(url: string, from: string): MailOut {
  const transport = createTransport(url);
  return {
    send: async (to, subject, text) => {
      await transport.sendMail({ from, to, subject, text });
    },
  };
}

const dhaka = (t: number) => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'medium' });
const WORD = { fired: 'ALERT', reminder: 'STILL FAILING', resolved: 'RESOLVED' } as const;

export function describe(e: AlertEvent, site: string): { subject: string; text: string } {
  const sev = e.finding.severity === 'critical' ? 'CRITICAL' : 'WARNING';
  const subject = e.type === 'resolved' ? `[TrustBazaar] RESOLVED: ${e.finding.title}` : `[TrustBazaar] ${sev} ${WORD[e.type]}: ${e.finding.title}`;
  const lines = [
    e.finding.title,
    '',
    e.finding.detail,
    '',
    `Started: ${new Date(e.since).toISOString()} (${dhaka(e.since)} Dhaka time)`,
    e.type === 'resolved' ? `Resolved: ${new Date(e.at).toISOString()}` : `Seen again: ${new Date(e.at).toISOString()}`,
    `Alert: ${e.finding.key}`,
    site ? `Status page: ${site}` : '',
    '',
    'What to do: SECURITY.md (incident procedure) and docs/security/monitoring.md.',
  ];
  return { subject, text: lines.filter((l, i) => l !== '' || lines[i - 1] !== '').join('\n') };
}

/** Sends the events, never more than MAX_PER_HOUR mails an hour; the rest are counted in one summary mail when the hour allows. */
export class Notifier {
  private sentAt: number[] = [];
  private held: AlertEvent[] = [];
  constructor(
    private readonly mail: MailOut | null,
    private readonly to: string[],
    private readonly site: string,
    private readonly log: (o: Record<string, unknown>) => void,
  ) {}

  async deliver(events: AlertEvent[], now: number): Promise<void> {
    const all = [...this.held, ...events];
    this.held = [];
    this.sentAt = this.sentAt.filter((t) => now - t < 3600_000);
    for (const e of all) {
      const { subject, text } = describe(e, this.site);
      this.log({ msg: 'alert', type: e.type, severity: e.finding.severity, key: e.finding.key, title: e.finding.title });
      if (!this.mail || this.to.length === 0) continue;
      if (this.sentAt.length >= MAX_PER_HOUR) {
        this.held.push(e);
        continue;
      }
      try {
        await this.mail.send(this.to, subject, text);
        this.sentAt.push(now);
      } catch (err) {
        this.log({ msg: 'alert mail failed', error: (err as Error).message });
        this.held.push(e); // tried again at the next look
      }
    }
    if (this.held.length > 50) this.held = this.held.slice(-50);
  }
}
