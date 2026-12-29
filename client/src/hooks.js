import { useCallback, useEffect, useState } from 'react';
import { api, queryString } from './api.js';

/** Loads a path, ignoring answers that arrive after the path has changed. Old data stays visible meanwhile. */
export function useFetch(path) {
  const [state, setState] = useState({ path: null, data: null, error: null, loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, loading: true }));
    api.get(path).then(
      (data) => current && setState({ path, data, error: null, loading: false }),
      (error) => current && setState({ path, data: null, error, loading: false }),
    );
    return () => { current = false; };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // The path check covers the first render after a change, before the effect has run.
  return { ...state, loading: state.loading || state.path !== path, reload };
}

export function useDebounced(value, delay = 250) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

export const PAGE_SIZE = 20;

/** A searchable, filterable, paginated list. Changing the search or a filter returns to page 1. */
export function useList(path, initialFilters = {}) {
  const [search, setSearchText] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const settled = useDebounced(search.trim());
  const result = useFetch(path + queryString({ search: settled, ...filters, page, limit: PAGE_SIZE }));

  // Removing the last row of the last page would otherwise leave an empty page.
  const pages = Math.max(1, Math.ceil((result.data?.total ?? 0) / PAGE_SIZE));
  useEffect(() => {
    if (!result.loading && result.data && page > pages) setPage(pages);
  }, [result.loading, result.data, page, pages]);

  return {
    ...result,
    rows: result.data?.rows ?? [],
    total: result.data?.total ?? 0,
    page, pages, setPage, search, filters,
    setSearch: (text) => { setSearchText(text); setPage(1); },
    setFilter: (name, value) => { setFilters((f) => ({ ...f, [name]: value })); setPage(1); },
  };
}
