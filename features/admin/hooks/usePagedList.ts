"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface PagedPage<T> {
  items: T[];
  totalCount: number;
  nextCursor: string | null;
}

export interface PagedListState<T> {
  items: T[];
  isLoading: boolean;
  error: string | null;
  totalCount: number;
  nextCursor: string | null;
  page: number;
  hasPrev: boolean;
  hasNext: boolean;
  goNext: () => void;
  goPrev: () => void;
  refetch: () => void;
}

/**
 * Cursor-based pagination helper for `{ items, totalCount, nextCursor }` envelopes.
 * Callers must memoize `fetchPage` with `useCallback` so filter/search changes
 * reset the cursor stack.
 */
export function usePagedList<T>({
  enabled = true,
  fetchPage,
}: {
  enabled?: boolean;
  fetchPage: (cursor: string | undefined) => Promise<PagedPage<T>>;
}): PagedListState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const [currentCursor, setCurrentCursor] = useState<string | undefined>(undefined);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const requestIdRef = useRef(0);

  // Reset pagination whenever the query (filters/search) changes.
  useEffect(() => {
    setCursorStack([]);
    setCurrentCursor(undefined);
  }, [fetchPage]);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);

    fetchPage(currentCursor)
      .then((res) => {
        if (!active || reqId !== requestIdRef.current) return;
        setItems(res.items);
        setTotalCount(res.totalCount);
        setNextCursor(res.nextCursor);
      })
      .catch((err: unknown) => {
        if (!active || reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : "Failed to load data from server.");
        setItems([]);
        setTotalCount(0);
        setNextCursor(null);
      })
      .finally(() => {
        if (!active || reqId !== requestIdRef.current) return;
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [enabled, fetchPage, currentCursor, refreshTrigger]);

  const goNext = useCallback(() => {
    if (!nextCursor) return;
    setCursorStack((prev) => [...prev, currentCursor || ""]);
    setCurrentCursor(nextCursor);
  }, [nextCursor, currentCursor]);

  const goPrev = useCallback(() => {
    if (cursorStack.length === 0) return;
    const stack = [...cursorStack];
    const prev = stack.pop();
    setCursorStack(stack);
    setCurrentCursor(prev || undefined);
  }, [cursorStack]);

  return {
    items,
    isLoading,
    error,
    totalCount,
    nextCursor,
    page: cursorStack.length + 1,
    hasPrev: cursorStack.length > 0,
    hasNext: Boolean(nextCursor),
    goNext,
    goPrev,
    refetch: () => setRefreshTrigger((n) => n + 1),
  };
}
