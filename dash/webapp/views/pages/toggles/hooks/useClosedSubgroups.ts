import { useEffect, useState } from 'react';

const STORAGE_KEY = 'toggles-dashboard-closed-subgroups';

const readClosed = (): string[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(stored)
      ? stored.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
};

const writeClosed = (ids: string[]) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Storage can be full or blocked; the subgroup still opens or closes for now
  }
};

/**
 * Which subgroups are open. Closed ones are saved in this browser, so a new
 * subgroup starts open. Every subgroup shows while searching, and opening or
 * closing one then only lasts for that search. `reveal` opens one for a link
 * to a flag in it. Neither changes what's saved.
 */
export const useClosedSubgroups = (searchQuery: string) => {
  const [closed, setClosed] = useState<string[]>([]);
  const [revealed, setRevealed] = useState<string[]>([]);

  // Closed during the current search, which only lasts until the search changes
  const [closedInSearch, setClosedInSearch] = useState({
    query: '',
    ids: [] as string[],
  });

  // Read after the first render: the page is exported as static HTML, which
  // can't know what's in this browser's storage
  useEffect(() => {
    setClosed(readClosed());
  }, []);

  const isSearching = searchQuery !== '';
  const searchClosedIds =
    closedInSearch.query === searchQuery ? closedInSearch.ids : [];

  const isOpen = (id: string) =>
    isSearching
      ? !searchClosedIds.includes(id)
      : !closed.includes(id) || revealed.includes(id);

  const toggle = (id: string) => {
    const wasOpen = isOpen(id);
    if (isSearching) {
      setClosedInSearch({
        query: searchQuery,
        ids: wasOpen
          ? [...searchClosedIds, id]
          : searchClosedIds.filter(c => c !== id),
      });
      return;
    }
    const nextClosed = wasOpen
      ? [...closed.filter(c => c !== id), id]
      : closed.filter(c => c !== id);
    setClosed(nextClosed);
    writeClosed(nextClosed);
    setRevealed(prev => prev.filter(r => r !== id));
  };

  const reveal = (id: string) =>
    setRevealed(prev => (prev.includes(id) ? prev : [...prev, id]));

  return { isOpen, toggle, reveal };
};
