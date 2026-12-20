import React, { useEffect, useRef, useState } from "react";
import { Image, type ImageProps } from "react-native";
import { artworkBudget, type ArtworkSnapshot } from "./artwork-budget.mjs";

export function BudgetedImage({
  uri,
  consumer,
  essential = false,
  ...props
}: ImageProps & { uri?: string; consumer: string; essential?: boolean }) {
  const [evictedUri, setEvictedUri] = useState<string>();
  const retained = useRef(false);
  const visible = essential || evictedUri !== uri;
  useEffect(() => {
    if (!uri) return;
    retained.current = false;
    const stop = artworkBudget.subscribe((snap: ArtworkSnapshot) => {
      if (essential) return;
      if (!retained.current) return;
      setEvictedUri(
        snap.entries.some((entry) => entry.key === uri) ? undefined : uri,
      );
    });
    return () => {
      stop();
      artworkBudget.release(uri, consumer);
    };
  }, [uri, consumer, essential]);
  if (!uri) return null;
  return (
    <Image
      {...props}
      source={visible ? { uri } : undefined}
      onLoad={(event) => {
        const source = event.nativeEvent.source;
        if (source?.width && source?.height) {
          retained.current = true;
          artworkBudget.retain(uri, {
            width: source.width,
            height: source.height,
            consumer,
            essential,
          });
        }
        props.onLoad?.(event);
      }}
    />
  );
}
