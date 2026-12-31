import { useCallback, useEffect, useMemo, useState } from 'react';
import { archiveDomain, getDomains, retryDomainBuild } from '@/services/domains';
import { logApiError } from '@/services/errors';
import { BUILD_FAILED, BUILDING, DomainResponse } from '@/types/domain';
import { usePollWhile } from './usePollWhile';

const POLL_MS = 3000;

/**
 * Tracks the user's areas while the server builds their plans in the background.
 * Polls only while something is still building; ARCHIVED areas are ignored.
 */
export function useDomainBuilds() {
  const [domains, setDomains] = useState<DomainResponse[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const all = await getDomains();
      setDomains(
        all
          .filter((d) => d.status !== 'ARCHIVED')
          // Creation order = build order, so the list reads top to bottom.
          .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')),
      );
      setLoadFailed(false);
    } catch (error) {
      logApiError('domain-builds', error);
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const building = useMemo(() => (domains ?? []).filter((d) => d.status === BUILDING), [domains]);
  const failed = useMemo(() => (domains ?? []).filter((d) => d.status === BUILD_FAILED), [domains]);

  // Keep polling after a failed load too, so a dropped connection recovers on its own.
  usePollWhile(domains === null || building.length > 0 || loadFailed, refresh, POLL_MS);

  const retry = useCallback(
    async (domainId: string) => {
      await retryDomainBuild(domainId);
      await refresh();
    },
    [refresh],
  );

  const skip = useCallback(
    async (domainId: string) => {
      await archiveDomain(domainId);
      await refresh();
    },
    [refresh],
  );

  return {
    domains,
    building,
    failed,
    /** Loaded, and nothing left building or failed. */
    allBuilt: domains !== null && building.length === 0 && failed.length === 0,
    loadFailed,
    retry,
    skip,
  };
}
