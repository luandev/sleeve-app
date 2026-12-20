import React, {useEffect, useState} from "react";
import {Linking, Text, View} from "react-native";
import {Action} from "./design";
import {ui} from "./controls";
import {api, Album, Track} from "./api";
import {Credit, creditHeading, listeningNotes, recordNotes} from "./record-notes.mjs";
import {EditionCorrection} from "./EditionCorrection";
import {CardStatus} from "./CardStatus";

export function RecordNotes({album,tracks}:{album:Album;tracks:Track[]}) {
  const [open,setOpen] = useState(false);
  const [hidden,setHidden] = useState(false);
  const [credits,setCredits] = useState<Credit[]>([]);
  const [message,setMessage] = useState("");
  function resetCredits() {
    setCredits([]);
    setMessage("Checking credits…");
  }
  useEffect(()=>{
    if (!open || hidden) return;
    let active=true;
    recordNotes(album,api).then(rows=>{
      if (!active) return;
      setCredits(rows);
      setMessage(rows.length ? "Suggested album credits · Edition unconfirmed" : "No verified credits yet.");
    }).catch(()=>{if(active)setMessage("Credits unavailable right now.")});
    return ()=>{active=false};
  },[open,hidden,album]);
  return <View style={{gap:8}}>
    <Action label={open?"Close sleeve":"Open sleeve"} selected={open} onPress={()=>{resetCredits();setOpen(!open)}}/>
    {open && <View style={ui.panel}>
      <Text style={ui.heading}>In your library</Text>
      {listeningNotes(tracks).map(line=><Text key={line} style={ui.note}>{line}</Text>)}
      <CardStatus albumId={album.id} />
      <EditionCorrection album={album} tracks={tracks} />
      {!hidden && <Text accessibilityLiveRegion="polite" style={ui.note}>{message}</Text>}
      {!hidden && credits.map((c,i)=><View key={i}>
        <Text style={ui.note}>{creditHeading(c.label)}</Text>
        <Text style={ui.heading}>{c.value}</Text>
        {c.links.map(link=><Action key={link.url} label={link.title+" ↗"} onPress={()=>void Linking.openURL(link.url).catch(()=>setMessage("Could not open source."))}/>)}
      </View>)}
      {(hidden || credits.length>0) && <Action label={hidden?"Show suggested credits":"Wrong match? Hide credits"} onPress={()=>{resetCredits();setHidden(!hidden)}}/>}
    </View>}
  </View>;
}
