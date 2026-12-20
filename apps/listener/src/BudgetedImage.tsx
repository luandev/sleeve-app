import React, { useEffect, useRef, useState } from "react";
import { Image, type ImageProps } from "react-native";
import { artworkBudget, type ArtworkSnapshot } from "./artwork-budget.mjs";

export function BudgetedImage({
  uri,
  consumer,
  essential = false,
  ...props
}: ImageProps & { uri?: string; consumer: string; essential?: boolean }) {
  const [visible, setVisible] = useState(true);
  const retained = useRef(false);
  useEffect(() => {
    if (!uri) return;
    retained.current = false;
    setVisible(true);
    const stop = artworkBudget.subscribe((snap: ArtworkSnapshot) => {
      if (essential) {
        setVisible(true);
        return;
      }
      if (retained.current)
        setVisible(snap.entries.some((entry) => entry.key === uri));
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
