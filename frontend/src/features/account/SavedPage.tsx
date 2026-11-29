// Saved listings (U10-29, FR-LST-14): the member's private list of listings to come back to, newest first, a page at a time. It is the Account tab "Saved"; the
// server keeps the list (GET, PUT and DELETE /me/saved). A listing that has ended or been removed stays in it, marked "No longer available", with a Remove button;
// of one that is not public any more only that is shown. The seller never sees who saved a listing.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { formatMoney, toLocalDigits } from '../../lib/money.js';
import { useApi } from '../../shared/api';
import { AccountTabs } from '../../shared/AccountTabs';
import { errorText } from '../../shared/errors';
import { FormMessage } from '../../shared/form';
import { isApiError } from '../../shared/problems';
import { FRESHNESS } from '../../shared/query';
import { SAVED_KEY, type SavedItem, type SavedPageData } from '../../shared/saved';
import { Button } from '../../shared/ui';
import { SignInPrompt } from './AccountPage';
import { useAccountT } from './common';
import styles from './saved.module.css';

export function Component() {
  const { t, lang } = useAccountT();
  const api = useApi();
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);

  const saved = useInfiniteQuery({
    queryKey: SAVED_KEY,
    initialPageParam: '',
    queryFn: ({ pageParam, signal }) =>
      api.get(pageParam ? `/me/saved?cursor=${encodeURIComponent(pageParam)}` : '/me/saved', { signal }) as Promise<SavedPageData>,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: FRESHNESS.account,
    retry: false,
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.del(`/me/saved/${encodeURIComponent(id)}`),
    onMutate: () => setProblem(null),
    onError: (e) => setProblem(errorText(e, t, lang)),
    onSettled: (_d, _e, id) => {
      // the listing page of this item, if it is open or cached, must not keep showing it as saved
      queryClient.setQueryData(['listings', id], (old: unknown) => (old && typeof old === 'object' ? { ...old, saved: false } : old));
      return queryClient.invalidateQueries({ queryKey: SAVED_KEY });
    },
  });

  if (saved.isPending) return <p role="status">{t('shell.loading')}</p>;
  if (saved.isError && isApiError(saved.error, 401)) return <SignInPrompt next="/account/saved" />;
  const items = saved.data?.pages.flatMap((p) => p.items) ?? [];
  const first = saved.data?.pages[0];
  const n = (v: number) => toLocalDigits(String(v), lang);

  return (
    <div className={styles.page}>
      <AccountTabs t={t} />
      <h1>{t('saved.title')}</h1>
      {saved.isError && <FormMessage kind="error">{errorText(saved.error, t, lang)}</FormMessage>}
      {problem && <FormMessage kind="error">{problem}</FormMessage>}
      {first && <p className={styles.count}>{t('saved.count', { count: n(first.count), limit: n(first.limit) })}</p>}
      {saved.isSuccess && items.length === 0 && (
        <div className={styles.empty}>
          <p>{t('saved.empty')}</p>
          <p>
            <Link to="/search">{t('saved.browse')}</Link>
          </p>
        </div>
      )}
      <ul className={styles.grid}>
        {items.map((item) => (
          <Saved key={item.id} item={item} remove={() => remove.mutate(item.id)} busy={remove.isPending && remove.variables === item.id} />
        ))}
      </ul>
      {saved.hasNextPage && (
        <p className={styles.more}>
          <Button type="button" variant="secondary" disabled={saved.isFetchingNextPage} onClick={() => void saved.fetchNextPage()}>
            {t('saved.more')}
          </Button>
        </p>
      )}
    </div>
  );
}

function Saved({ item, remove, busy }: { item: SavedItem; remove: () => void; busy: boolean }) {
  const { t, lang } = useAccountT();
  const [broken, setBroken] = useState(false);
  const gone = item.title === null; // no longer public: nothing of it is shown
  const photo = item.thumbUrl && !broken && <img src={item.thumbUrl} alt="" width={400} height={400} loading="lazy" onError={() => setBroken(true)} />;
  const body = (
    <>
      <span className={styles.photo}>
        {photo}
        {!item.available && <span className={styles.badge}>{t('saved.unavailable')}</span>}
      </span>
      {item.price !== null && <span className={styles.price}>{formatMoney(item.price, lang)}</span>}
      <span className={styles.title}>{gone ? t('saved.gone') : item.title}</span>
      {item.district && <span className={styles.meta}>{item.district}</span>}
    </>
  );
  return (
    <li className={item.available ? styles.item : `${styles.item} ${styles.ended}`}>
      {gone ? (
        <div className={styles.link}>{body}</div>
      ) : (
        <Link to={`/listings/${encodeURIComponent(item.id)}`} className={styles.link}>
          {body}
        </Link>
      )}
      <Button
        type="button"
        variant="secondary"
        disabled={busy}
        onClick={remove}
        aria-label={gone ? t('saved.remove') : t('saved.remove_named', { title: item.title ?? '' })}
      >
        {t('saved.remove')}
      </Button>
    </li>
  );
}
