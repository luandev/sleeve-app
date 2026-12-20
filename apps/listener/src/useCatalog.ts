import { useEffect, useState, useCallback, useRef } from "react";
import { Album, api } from "./api";
import { mergeAlbumPages } from "./catalog.mjs";

type AlbumPage = {
  items: Album[];
  total: number;
  nextCursor?: string | null;
  restartRequired?: boolean;
  partial?: boolean;
};

export function useCatalog(query = "") {
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]),
    [section, setSection] = useState(""),
    [albums, setAlbums] = useState<Album[]>([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [nextCursor, setNextCursor] = useState<string | null>(null);
  const request = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const changeSection = useCallback((id: string) => {
    setLoading(true);
    setError("");
    setAlbums([]);
    setTotal(0);
    setNextCursor(null);
    setSection(id);
  }, []);
  const loadPage = useCallback(
    async (cursor: string | null, replace: boolean) => {
      if (!section) return;
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      const token = ++request.current;
      await Promise.resolve();
      if (token !== request.current || controller.signal.aborted) return;
      setLoading(true);
      setError("");
      if (replace) {
        setAlbums([]);
        setTotal(0);
        setNextCursor(null);
      }
      const read = async (next: string | null) => {
        const params = new URLSearchParams({ section, q: query });
        if (next) params.set("cursor", next);
        return api<AlbumPage>("/api/albums?" + params.toString(), {
          signal: controller.signal,
        });
      };
      try {
        let page = await read(cursor);
        if (token !== request.current) return;
        if (page.restartRequired || (cursor && !page.items.length && page.total === 0)) {
          page = await read(null);
          replace = true;
        }
        if (token !== request.current) return;
        setAlbums((current) =>
          replace ? page.items : mergeAlbumPages(current, page.items),
        );
        setTotal(page.total);
        setNextCursor(page.nextCursor || null);
      } catch (e) {
        if (controller.signal.aborted || token !== request.current) return;
        if (String(e).includes("409") && cursor) {
          try {
            const page = await read(null);
            if (token !== request.current) return;
            setAlbums(page.items);
            setTotal(page.total);
            setNextCursor(page.nextCursor || null);
            return;
          } catch (restartError) {
            if (controller.signal.aborted || token !== request.current) return;
            setError(String(restartError));
            return;
          }
        }
        setError(String(e));
      } finally {
        if (token === request.current) setLoading(false);
      }
    },
    [section, query],
  );
  const loadMore = useCallback(() => {
    if (!nextCursor || loading) return;
    void loadPage(nextCursor, false);
  }, [loadPage, nextCursor, loading]);
  useEffect(() => {
    let active = true;
    api<{ id: string; title: string }[]>("/api/sections")
      .then((s) => {
        if (active) {
          setSections(s);
          changeSection(s[0]?.id || "");
          if (!s.length) setError("No music library found.");
        }
      })
      .catch((e) => {
        if (active) setError(String(e));
      });
    return () => {
      active = false;
    };
  }, [changeSection]);
  useEffect(() => {
    if (!section) return;
    const timer = setTimeout(() => {
      void loadPage(null, true);
    }, 0);
    return () => {
      clearTimeout(timer);
      abort.current?.abort();
    };
  }, [section, query, loadPage]);
  return {
    sections,
    section,
    setSection: changeSection,
    albums,
    total,
    loading,
    error,
    nextCursor,
    hasMore: Boolean(nextCursor),
    loadMore,
  };
}
