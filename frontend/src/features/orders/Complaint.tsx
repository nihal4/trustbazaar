// The buyer's complaint, shown to the seller beside the dispute chat, read-only (U9-12): its description and its files. A defence needs the allegation. The buyer and the seller
// still never write to each other (U10-23); the buyer is not shown the seller's side.
import { toLocalDigits } from '../../lib/money.js';
import type { T } from '../../shared/language/catalogue';
import type { Lang } from '../../shared/language/lang';
import type { DisputeView } from './Disputes';
import styles from './orders.module.css';

const VIDEO = /^video\//;

export function Complaint({ d, t, lang, live }: { d: DisputeView; t: T; lang: Lang; live: boolean }) {
  if (!d.description) return null;
  const files = d.evidence.filter((e) => e.party === 'buyer'); // only the seller is sent these
  return (
    <section className={styles.dcComplaint} aria-labelledby="dc-complaint">
      <h2 id="dc-complaint">{t('dispute.complaint_title')}</h2>
      <p>{d.description}</p>
      {files.length > 0 && (
        <ul>
          {files.map((f, i) => {
            const n = toLocalDigits(String(i + 1), lang);
            return (
              <li key={f.id}>
                {f.link ? (
                  <a href={f.link.url} target="_blank" rel="noopener noreferrer">
                    {t(VIDEO.test(f.mime) ? 'dispute.complaint_video' : 'dispute.complaint_photo', { n })}
                  </a>
                ) : (
                  <span>{t('dispute.complaint_removed', { n })}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {live && <p className={styles.hint}>{t('dispute.complaint_hint')}</p>}
    </section>
  );
}
