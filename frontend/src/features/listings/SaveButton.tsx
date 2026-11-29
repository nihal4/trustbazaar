// "Save for later" on a listing (U10-29, FR-LST-14): a toggle that keeps its mark on the server, so it is there on the next visit and on another phone. It changes at once
// and goes back if the server refuses, saying why; a guest who presses it is sent to sign in and comes back to this listing. Browser storage is not used (SEC-SES-03).
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../../shared/api';
import { errorText } from '../../shared/errors';
import { FormMessage } from '../../shared/form';
import type { Lang } from '../../shared/language/lang';
import { useMe } from '../../shared/me';
import { isApiError } from '../../shared/problems';
import { SAVED_KEY } from '../../shared/saved';
import type { T } from './listingShared';
import { listingKey, type ListingView } from './model';
import styles from './listings.module.css';

export function SaveButton({ id, saved, t, lang }: { id: string; saved: boolean; t: T; lang: Lang }) {
  const api = useApi();
  const me = useMe();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const [problem, setProblem] = useState<string | null>(null);
  const mark = (value: boolean) => queryClient.setQueryData<ListingView>(listingKey(id), (old) => (old ? { ...old, saved: value } : old));

  const change = useMutation({
    mutationFn: (to: boolean) => (to ? api.put(`/me/saved/${encodeURIComponent(id)}`, undefined) : api.del(`/me/saved/${encodeURIComponent(id)}`)),
    onMutate: (to) => {
      setProblem(null);
      mark(to); // at once; put back below if the server refuses
    },
    onError: (error, to) => {
      mark(!to);
      if (isApiError(error, 401)) return void navigate(`/signin?next=${encodeURIComponent(pathname)}`);
      setProblem(isApiError(error, 409) && error.type.endsWith('/saved-limit') ? t('listing.save_full') : errorText(error, t, lang));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: SAVED_KEY }),
  });

  const toggle = () => {
    if (me.isError) return void navigate(`/signin?next=${encodeURIComponent(pathname)}`); // a known guest: sign in, then back here (while the account is still being read the server decides: a 401 does the same)
    change.mutate(!saved);
  };
  return (
    <>
      <button type="button" className={saved ? `${styles.saveButton} ${styles.saved}` : styles.saveButton} aria-pressed={saved} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path d="M6 4 H18 V21 L12 16.5 L6 21 Z" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        {saved ? t('listing.saved') : t('listing.save')}
      </button>
      {problem && (
        <div className={styles.saveProblem}>
          <FormMessage kind="error">{problem}</FormMessage>
        </div>
      )}
    </>
  );
}
