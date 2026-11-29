import type { Finding } from './rules';

// What to tell the team, and when (U9-11). A finding that appears is sent once; while it lasts it is repeated only as a reminder
// every six hours; when it has been gone for two looks a "resolved" note is sent. Findings of an outage are also kept as incidents
// for the public status page.
export interface ActiveAlert {
  finding: Finding;
  since: number;
  lastSent: number;
  absent: number; // looks in a row without the finding
}
export interface Incident {
  title: string;
  from: number;
  to: number | null; // null while it lasts
}
export type AlertEvent = { type: 'fired' | 'reminder' | 'resolved'; finding: Finding; since: number; at: number };

export const REMINDER_MS = 6 * 3600_000;
const RESOLVE_AFTER_LOOKS = 2;
const MAX_INCIDENTS = 20;

export class AlertBook {
  active = new Map<string, ActiveAlert>();
  incidents: Incident[] = [];

  update(findings: Finding[], now: number): AlertEvent[] {
    const events: AlertEvent[] = [];
    const seen = new Set<string>();
    for (const f of findings) {
      seen.add(f.key);
      const a = this.active.get(f.key);
      if (!a) {
        this.active.set(f.key, { finding: f, since: now, lastSent: now, absent: 0 });
        events.push({ type: 'fired', finding: f, since: now, at: now });
        if (f.outage) this.incidents.push({ title: f.title, from: now, to: null });
      } else {
        a.finding = f;
        a.absent = 0;
        if (now - a.lastSent >= REMINDER_MS) {
          a.lastSent = now;
          events.push({ type: 'reminder', finding: f, since: a.since, at: now });
        }
      }
    }
    for (const [key, a] of [...this.active]) {
      if (seen.has(key)) continue;
      a.absent++;
      if (a.absent >= RESOLVE_AFTER_LOOKS) {
        this.active.delete(key);
        events.push({ type: 'resolved', finding: a.finding, since: a.since, at: now });
        if (a.finding.outage) {
          const open = [...this.incidents].reverse().find((i) => i.to === null && i.title === a.finding.title);
          if (open) open.to = now;
        }
      }
    }
    if (this.incidents.length > MAX_INCIDENTS) this.incidents = this.incidents.slice(-MAX_INCIDENTS);
    return events;
  }

  toJSON() {
    return { active: [...this.active.entries()], incidents: this.incidents };
  }
  static from(data: { active?: [string, ActiveAlert][]; incidents?: Incident[] } | null | undefined): AlertBook {
    const b = new AlertBook();
    for (const [k, a] of data?.active ?? []) b.active.set(k, a);
    b.incidents = data?.incidents ?? [];
    return b;
  }
}
