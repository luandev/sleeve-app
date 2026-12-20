import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  Pressable,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import { Album, api, artwork } from "./api";
import { reconcileRefresh } from "./library-refresh.mjs";
import { BudgetedImage } from "./BudgetedImage";
import { useCatalog } from "./useCatalog";
import { usePreferences } from "./Preferences";
import { usePlayer } from "./Player";
import {ArtistCard} from "./ArtistCard";
import type {ArtistGroup} from "./catalog.mjs";
import { filterAlbums, facets,groupAlbumsByArtist } from "./catalog.mjs";
import { Select, ui } from "./controls";
import { tokens, Action } from "./design";
type LibraryItem={key:string;group?:ArtistGroup;album?:Album};
export type LibraryFilters={
  expandedArtist?:string;
  filtersOpen:boolean;
  view:string;
  query:string;
  genre:string;
  mood:string;
  decade:string;
  sort:string;
  smart:string;
};
export const defaultLibraryFilters:LibraryFilters={
  filtersOpen:false,
  view:"artists",
  query:"",
  genre:"",
  mood:"",
  decade:"",
  sort:"artist",
  smart:"",
};
export function Library({
  catalog,
  onChoose,
  filters,
  onFilters,
  readOffset,
  onOffset,
}: {
  catalog: ReturnType<typeof useCatalog>;
  onChoose: (a: Album) => void;
  filters?: LibraryFilters;
  onFilters?: (next: LibraryFilters) => void;
  readOffset?: () => number;
  onOffset?: (value: number) => void;
}) {
  const listRef = useRef<FlatList<LibraryItem>>(null);
  const [initialOffset] = useState(() => readOffset?.() ?? 0);
  const restore = useRef(initialOffset);
  const [localFilters,setLocalFilters]=useState(defaultLibraryFilters);
  const current=filters??localFilters;
  const update=(patch:Partial<LibraryFilters>)=>{
    const changesResults = Object.keys(patch).some(key => key !== "expandedArtist" && key !== "filtersOpen");
    if (changesResults) {
      restore.current = 0;
      onOffset?.(0);
      listRef.current?.scrollToOffset({offset:0,animated:false});
    }
    const next={...current,...(changesResults ? {expandedArtist:undefined} : {}),...patch};
    if(onFilters)onFilters(next);
    else setLocalFilters(next);
  };
  const {filtersOpen,view,query,genre,mood,decade,sort,smart}=current;
  const { width } = useWindowDimensions();
  const columns = width < 520 ? 2 : width < 900 ? 3 : width < 1400 ? 4 : 6;
  const { data } = usePreferences();
  const p = usePlayer();
  const currentAlbum = p.current?.album;
  const loadedCurrent = Boolean(
    currentAlbum &&
      (currentAlbum.id.startsWith("local:") ||
        catalog.trailAlbums.some((album) => album.id === currentAlbum.id)),
  );
  const [unavailableId, setUnavailableId] = useState<string | null>(null);
  useEffect(() => {
    if (!currentAlbum || catalog.error || loadedCurrent) return;
    let active = true;
    const timer = setTimeout(() => {
      api("/api/albums/" + currentAlbum.id + "/tracks")
        .then(() => {
          if (active) setUnavailableId(null);
        })
        .catch(() => {
          if (active) setUnavailableId(currentAlbum.id);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    catalog.trailAlbums,
    catalog.generation,
    catalog.error,
    currentAlbum,
    loadedCurrent,
  ]);
  const missing =
    currentAlbum && !catalog.error && !loadedCurrent && unavailableId === currentAlbum.id
      ? reconcileRefresh({
          query,
          selectedId: currentAlbum.id,
          playingId: currentAlbum.id,
          playbackIntent: p.status.playing ? "playing" : "paused",
          previousAlbums: [currentAlbum],
          incomingAlbums: catalog.trailAlbums,
          currentGeneration: catalog.generation,
          pageGeneration: catalog.generation,
        })
      : null;
  const shown = useMemo(
    () =>
      filterAlbums(
        catalog.albums,
        { query, genre, mood, decade, sort, smart },
        currentAlbum,
        data.history,
      ),
    [
      catalog.albums,
      query,
      genre,
      mood,
      decade,
      sort,
      smart,
      currentAlbum,
      data.history,
    ],
  );
  const groups=useMemo(()=>groupAlbumsByArtist(shown),[shown]);
  const items=useMemo<LibraryItem[]>(()=>view==='artists'?groups.map(group=>({key:'artist:'+group.key,group})):shown.map(album=>({key:'album:'+album.id,album})),[groups,shown,view]);
  const list = (key: "genres" | "moods") => [
    { label: key==='moods'&&!facets(catalog.albums,key).length?'No mood tags in this library':"All " + key, value: "" },
    ...facets(catalog.albums, key).map((value) => ({ label: value, value })),
  ];
  const decades = [
    ...new Set(
      catalog.albums
        .filter((a) => a.year)
        .map((a) => Math.floor(a.year! / 10) * 10),
    ),
  ].sort((a, b) => b - a);
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        ref={listRef}
        scrollEventThrottle={32}
        onScroll={event=>{
          // React Native Web delivers a trailing scroll after the modal
          // detaches. The detached element reports zero for every dimension.
          if (!restore.current && event.nativeEvent.layoutMeasurement.height > 0)
            onOffset?.(Math.max(0,event.nativeEvent.contentOffset.y));
        }}
        onContentSizeChange={(_,height)=>{
          if (!restore.current || !items.length || height <= restore.current) return;
          listRef.current?.scrollToOffset({offset:restore.current,animated:false});
          restore.current = 0;
        }}
        key={view+columns}
        numColumns={columns}
        data={items}
        keyExtractor={(item) => item.key}
        initialNumToRender={columns * 3}
        maxToRenderPerBatch={columns * 3}
        windowSize={5}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ padding: 16, gap: 16 }}>
            <TextInput
              accessibilityLabel="Search your music"
              value={query}
              onChangeText={(query)=>update({query})}
              placeholder="Album, artist, genre or mood"
              placeholderTextColor={tokens.color.muted}
              style={s.search}
            />
            {width<700&&<Action label={filtersOpen?'Hide filters':'Filters'+([genre,mood,decade,smart].filter(Boolean).length?' · '+[genre,mood,decade,smart].filter(Boolean).length:'')} onPress={()=>update({filtersOpen:!filtersOpen})}/>}
            <View style={s.filters}>
              <View style={s.filter}><Select label="Library view" value={view} onChange={(view)=>update({view})} items={[{label:'Artist cards',value:'artists'},{label:'All albums',value:'albums'}]}/></View>
              <View style={[s.filter,width<700&&catalog.sections.length===1&&{display:'none'}]}>
                <Select
                  label="Music library"
                  value={catalog.section}
                  items={catalog.sections.map((x) => ({
                    label: x.title,
                    value: x.id,
                  }))}
                  onChange={value=>{update({expandedArtist:undefined,query:""});catalog.setSection(value);}}
                />
              </View>
              <View style={s.filter}>
                <Select
                  label="Sort albums"
                  value={sort}
                  onChange={(sort)=>update({sort})}
                  items={[
                    ["artist", "Artist"],
                    ["title", "Album title"],
                    ["genre", "Genre"],
                    ["mood", "Mood"],
                    ["newest", "Release · newest first"],
                    ["oldest", "Release · oldest first"],
                  ].map(([value, label]) => ({ label, value }))}
                />
              </View>
              <View style={[s.filter,width<700&&!filtersOpen&&{display:'none'}]}>
                <Select
                  label="Genre"
                  value={genre}
                  onChange={(genre)=>update({genre})}
                  items={list("genres")}
                />
              </View>
              <View style={[s.filter,width<700&&!filtersOpen&&{display:'none'}]}>
                <Select
                  label="Mood"
                  value={mood}
                  onChange={(mood)=>update({mood})}
                  items={list("moods")}
                />
              </View>
              <View style={[s.filter,width<700&&!filtersOpen&&{display:'none'}]}>
                <Select
                  label="Release decade"
                  value={decade}
                  onChange={(decade)=>update({decade})}
                  items={[
                    { label: "All decades", value: "" },
                    ...decades.map((d) => ({
                      label: d + "s",
                      value: String(d),
                    })),
                    { label: "Unknown release date", value: "unknown" },
                  ]}
                />
              </View>
              <View style={[s.filter,width<700&&!filtersOpen&&{display:'none'}]}>
                <Select
                  label="Smart filter"
                  value={smart}
                  onChange={(smart)=>update({smart})}
                  items={[
                    ["", "All records"],
                    ["unplayed", "Not played in this room"],
                    ["similar", "Genres like this record"],
                    ["tempo", "Nearby known BPM"],
                    ["artwork", "With album artwork"],
                  ].map(([value, label]) => ({ label, value }))}
                />
              </View>
            </View>
            <View style={ui.spread}>
              <Text style={ui.note}>
                {view==='artists'?groups.length+' artists · ':''}{shown.length} matches · {catalog.albums.length}/{catalog.total}{" "}
                records{catalog.loading ? " · loading library…" : ""}
              </Text>
              <Action
                label="Refresh library"
                onPress={() => catalog.refresh()}
              />
              <Action
                label="Clear filters"
                onPress={() => update({query:"",genre:"",mood:"",decade:"",smart:""})}
              />
            </View>
            {!!catalog.error && (
              <Text accessibilityRole="alert" style={ui.note}>
                {catalog.error}
              </Text>
            )}
            {missing?.missing && currentAlbum && (
              <Text accessibilityRole="alert" style={ui.note}>
                {currentAlbum.title} by {currentAlbum.artist} is no longer in this library. The query stays. Focus moves to {missing.focusFallback || "the remaining records"}. Playback continues on this record.
              </Text>
            )}
            {smart === "tempo" && (
              <Text style={ui.note}>
                Only recorded BPM metadata is matched; missing tempos are not
                estimated.
              </Text>
            )}
          </View>
        }
        onEndReached={() => {
          if (catalog.hasMore && !catalog.loading) catalog.loadMore();
        }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          catalog.hasMore ? (
            <Action
              label={catalog.loading ? "Loading more records…" : "Load more records"}
              onPress={() => catalog.loadMore()}
            />
          ) : undefined
        }
        ListEmptyComponent={
          <Text style={[ui.note, { padding: 24 }]}>
            {catalog.loading
              ? "Gathering your records…"
              : "No records match these filters. Try clearing one."}
          </Text>
        }
        renderItem={({item})=>{
          if(item.group)return <View style={{flex:1,maxWidth:`${100/columns}%`,alignSelf:'flex-start'}}>
            <ArtistCard group={item.group} onChoose={onChoose} compact={width<700}
              expanded={current.expandedArtist===item.group.key}
              onExpand={open=>update({expandedArtist:open ? item.group?.key : undefined})}/>
          </View>;
          const album=item.album!;
          return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Listen to ${album.title} by ${album.artist}`}
            onPress={() => onChoose(album)}
            style={({ pressed }) => [
              s.tile,
              { maxWidth: `${100 / columns}%`, opacity: pressed ? 0.75 : 1 },
            ]}
          >
            {artwork(album) ? (
              <BudgetedImage uri={artwork(album)} consumer="grid" style={s.art} />
            ) : (
              <View style={[s.art, s.placeholder]}>
                <Text style={ui.heading}>S</Text>
              </View>
            )}
            <Text numberOfLines={2} style={s.title}>
              {album.title}
            </Text>
            <Text numberOfLines={1} style={ui.note}>
              {album.artist}
            </Text>
            <Text numberOfLines={1} style={ui.note}>
              {album.year || "Year unknown"}
              {album.genres?.length ? " · " + album.genres[0] : ""}
            </Text>
          </Pressable>
          );
        }}
      />
    </View>
  );
}
const s = StyleSheet.create({
  search: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: "#52665b",
    borderRadius: 16,
    padding: 16,
    fontSize: 17,
    color: tokens.color.ink,
  },
  filters: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  filter: { flexGrow: 1, flexBasis: 210 },
  tile: {
    flex: 1,
    padding: 12,
    backgroundColor: tokens.color.panel,
    borderRadius: 16,
    gap: 8,
  },
  art: { width: "100%", aspectRatio: 1, borderRadius: 8 },
  placeholder: {
    backgroundColor: "#344b40",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 23,
    color: tokens.color.ink,
  },
});
