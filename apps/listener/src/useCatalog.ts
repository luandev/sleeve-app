import { useEffect, useState, useCallback, useRef } from "react";
import { Album, api } from "./api";
import { mergeAlbumPages } from "./catalog.mjs";
import { acceptGeneration, uniqueAlbums } from "./library-refresh.mjs";

type AlbumPage = {
  items: Album[];
  total: number;
  nextCursor?: string | null;
  restartRequired?: boolean;
  partial?: boolean;
  generation?: number;
};

type PageState = {
  albums: Album[];
  total: number;
  nextCursor: string | null;
};

const emptyPage = (): PageState => ({ albums: [], total: 0, nextCursor: null });

export function useCatalog(query = "") {
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]),
    [section, setSection] = useState(""),
    [browse, setBrowse] = useState<PageState>(emptyPage),
    [search, setSearch] = useState<PageState>(emptyPage),
    [loading, setLoading] = useState(false),
    [searchLoading, setSearchLoading] = useState(false),
    [error, setError] = useState(""),
    [generation, setGeneration] = useState(0);
  const request = useRef({ browse: 0, search: 0 });
  const lastGeneration = useRef({ browse: 0, search: 0 });
  const abort = useRef<{
    browse: AbortController | null;
    search: AbortController | null;
  }>({ browse: null, search: null });
  const searching = Boolean(query.trim());
  const changeSection = useCallback((id: string) => {
    setLoading(true);
    setError("");
    setBrowse(emptyPage());
    setSearch(emptyPage());
    setSection(id);
  }, []);
  const loadPage = useCallback(
    async (
      kind: "browse" | "search",
      q: string,
      cursor: string | null,
      replace: boolean,
      refresh = false,
    ) => {
      if (!section) return;
      abort.current[kind]?.abort();
      const controller = new AbortController();
      abort.current[kind] = controller;
      const token = ++request.current[kind];
      const setPage = kind === "browse" ? setBrowse : setSearch;
      const setKindLoading =
        kind === "browse" ? setLoading : setSearchLoading;
      await Promise.resolve();
      if (token !== request.current[kind] || controller.signal.aborted) return;
      setKindLoading(true);
      setError("");
      if (replace && !refresh) setPage(emptyPage());
      const read = async (next: string | null) => {
        const params = new URLSearchParams({ section, q });
        if (next) params.set("cursor", next);
        if (refresh && !next) params.set("refresh", "1");
        return api<AlbumPage>("/api/albums?" + params.toString(), {
          signal: controller.signal,
        });
      };
      try {
        let page = await read(cursor);
        if (token !== request.current[kind]) return;
        if (!acceptGeneration(lastGeneration.current[kind], page.generation)) return;
        let replacePage = replace;
        if (page.restartRequired || (cursor && !page.items.length && page.total === 0)) {
          page = await read(null);
          replacePage = true;
        }
        if (token !== request.current[kind]) return;
        if (!acceptGeneration(lastGeneration.current[kind], page.generation)) return;
        if (page.generation) {
          lastGeneration.current[kind] = page.generation;
          setGeneration(page.generation);
        }
        setPage((current) => ({
          albums: replacePage
            ? uniqueAlbums(page.items)
            : mergeAlbumPages(current.albums, page.items),
          total: page.total,
          nextCursor: page.nextCursor || null,
        }));
      } catch (e) {
        if (controller.signal.aborted || token !== request.current[kind]) return;
        if (String(e).includes("409") && cursor) {
          try {
            const page = await read(null);
            if (token !== request.current[kind]) return;
            if (!acceptGeneration(lastGeneration.current[kind], page.generation)) return;
            if (page.generation) {
              lastGeneration.current[kind] = page.generation;
              setGeneration(page.generation);
            }
            setPage({
              albums: uniqueAlbums(page.items),
              total: page.total,
              nextCursor: page.nextCursor || null,
            });
            return;
          } catch (restartError) {
            if (controller.signal.aborted || token !== request.current[kind])
              return;
            setError(String(restartError));
            return;
          }
        }
        setError(String(e));
      } finally {
        if (token === request.current[kind]) setKindLoading(false);
      }
    },
    [section],
  );
  const loadBrowse = useCallback(
    (cursor: string | null, replace: boolean, refresh = false) =>
      loadPage("browse", "", cursor, replace, refresh),
    [loadPage],
  );
  const loadSearch = useCallback(
    (cursor: string | null, replace: boolean, refresh = false) =>
      loadPage("search", query, cursor, replace, refresh),
    [loadPage, query],
  );
  const loadMore = useCallback(() => {
    const cursor = searching ? search.nextCursor : browse.nextCursor;
    const busy = searching ? searchLoading : loading;
    if (!cursor || busy) return;
    void loadPage(searching ? "search" : "browse", searching ? query : "", cursor, false);
  }, [
    loadPage,
    query,
    searching,
    search.nextCursor,
    browse.nextCursor,
    searchLoading,
    loading,
  ]);
  const refresh = useCallback(() => {
    void loadBrowse(null, true, true);
    if (searching) void loadSearch(null, true, true);
  }, [loadBrowse, loadSearch, searching]);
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
      void loadBrowse(null, true);
    }, 0);
    const pending = abort.current;
    return () => {
      clearTimeout(timer);
      pending.browse?.abort();
    };
  }, [section, loadBrowse]);
  useEffect(() => {
    if (!section) return;
    if (!searching) {
      const timer = setTimeout(() => {
        abort.current.search?.abort();
        setSearch(emptyPage());
        setSearchLoading(false);
      }, 0);
      return () => {
        clearTimeout(timer);
      };
    }
    const timer = setTimeout(() => {
      void loadSearch(null, true);
    }, 0);
    const pending = abort.current;
    return () => {
      clearTimeout(timer);
      pending.search?.abort();
    };
  }, [section, query, searching, loadSearch]);
  const active = searching ? search : browse;
  return {
    sections,
    section,
    setSection: changeSection,
    albums: active.albums,
    trailAlbums: browse.albums,
    total: active.total,
    loading: loading || (searching && searchLoading),
    error,
    nextCursor: active.nextCursor,
    hasMore: Boolean(active.nextCursor),
    loadMore,
    refresh,
    generation,
  };
}
