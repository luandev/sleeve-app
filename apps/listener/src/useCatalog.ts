import { useEffect, useState, useCallback } from "react";
import { Album, api } from "./api";
export function useCatalog() {
  const [sections, setSections] = useState<{ id: string; title: string }[]>([]),
    [section, setSection] = useState(""),
    [albums, setAlbums] = useState<Album[]>([]),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const changeSection = useCallback((id: string) => {
    setLoading(true);
    setError("");
    setAlbums([]);
    setTotal(0);
    setSection(id);
  }, []);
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
    let active = true;
    (async () => {
      let start = 0;
      const collected = new Map<string, Album>();
      try {
        while (active) {
          const page = await api<{ items: Album[]; total: number }>(
            `/api/albums?section=${section}&start=${start}`,
          );
          if (!active) return;
          for (const album of page.items) collected.set(album.id, album);
          setAlbums([...collected.values()]);
          setTotal(page.total);
          start += page.items.length;
          if (!page.items.length || start >= page.total) break;
        }
      } catch (e) {
        if (active) setError(String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [section]);
  return {
    sections,
    section,
    setSection: changeSection,
    albums,
    total,
    loading,
    error,
  };
}
