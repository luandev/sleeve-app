import React,{useState} from 'react';
import {View,Text,Pressable,ScrollView,StyleSheet,Platform} from 'react-native';
import {Album,artwork} from './api';
import {BudgetedImage} from './BudgetedImage';
import type {ArtistGroup} from './catalog.mjs';
import {tokens,Reveal} from './design';
import {ui} from './controls';

export function ArtistCard({group,onChoose,compact=false}:{group:ArtistGroup;onChoose:(album:Album)=>void;compact?:boolean}){
 const [hovered,setHovered]=useState(false),[pinned,setPinned]=useState(false),[focused,setFocused]=useState(false);
 const expanded=hovered||pinned||focused;
 const collapse=()=>{setPinned(false);setHovered(false);setFocused(false);};
 const covers=group.albums.filter(album=>album.thumb).slice(0,3);
 return <View style={[s.card,expanded&&s.expanded]} onPointerEnter={()=>setHovered(true)} onPointerLeave={()=>setHovered(false)} onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{
  if(Platform.OS==='web'){const focusEvent=event as unknown as {relatedTarget:Node|null;currentTarget:HTMLElement};if(focusEvent.relatedTarget&&focusEvent.currentTarget.contains(focusEvent.relatedTarget))return;}
  setFocused(false);
 }}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Explore ${group.artist}, ${group.albums.length} albums`} accessibilityHint="Expand the card to choose an album. This does not start playback." accessibilityState={{expanded}} onPress={()=>{if(pinned)collapse();else setPinned(true);}} style={({pressed})=>[s.header,{opacity:pressed?.8:1}]}>
   <View style={s.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {covers.slice().reverse().map((album,reverseIndex)=>{const index=covers.length-1-reverseIndex;return <BudgetedImage key={album.id} uri={artwork(album)} consumer="artist-stack" style={[s.stackImage,{left:`${8+index*5}%`,top:`${8-index*2}%`,transform:[{rotate:`${index===0?0:index%2?7:-7}deg`}],opacity:index===0?1:.8}]}/>;})}
    {!covers.length&&<View style={[s.stackImage,s.placeholder]}><Text style={s.monogram}>{group.artist[0]?.toUpperCase()||'S'}</Text></View>}
    <View style={s.count}><Text style={s.countText}>{group.albums.length}</Text></View>
   </View>
   <View style={ui.spread}><View style={{flex:1,gap:6}}><Text style={s.artist} numberOfLines={2}>{group.artist}</Text><Text style={ui.note}>{group.albums.length} {group.albums.length===1?'album':'albums'}</Text></View><Text style={s.indicator}>{expanded?'−':'+'}</Text></View>
   <Text style={s.genre} numberOfLines={1}>{group.genres.slice(0,2).join(' · ')||'Your collection'}</Text>
   <Text style={s.hint}>{expanded?'Choose a record below':compact?'Tap to explore albums':'Hover to explore · tap to keep open'}</Text>
  </Pressable>
  {expanded&&<Reveal style={s.reveal}><View style={s.section}><Text style={s.eyebrow}>THE RECORDS</Text><Pressable accessibilityRole="button" accessibilityLabel={`Collapse ${group.artist} albums`} onPress={collapse} style={s.close}><Text style={ui.note}>Close</Text></Pressable></View><ScrollView nestedScrollEnabled style={{maxHeight:360}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,paddingBottom:4}}>{group.albums.map(album=><Pressable key={album.id} accessibilityRole="button" accessibilityLabel={`Listen to ${album.title} by ${group.artist}`} onPress={()=>onChoose(album)} style={({pressed})=>[s.album,{opacity:pressed?.7:1}]}>{album.thumb?<BudgetedImage uri={artwork(album)} consumer="grid" style={s.albumArt}/>:<View style={[s.albumArt,s.placeholder]}><Text style={ui.label}>S</Text></View>}<View style={{flex:1,gap:5}}><Text style={s.albumTitle} numberOfLines={2}>{album.title}</Text><Text style={ui.note}>{album.releaseDate||album.year||'Release date unknown'}</Text></View><Text style={s.play}>▶</Text></Pressable>)}</ScrollView></Reveal>}
 </View>;
}
const s=StyleSheet.create({card:{flex:1,width:'100%',alignSelf:'flex-start',backgroundColor:tokens.color.panel,borderRadius:20,borderWidth:1,borderColor:'#3b5144',overflow:'hidden'},expanded:{borderColor:'#c6d7a3',backgroundColor:'#233a2b'},header:{padding:16,gap:10},stack:{width:'100%',aspectRatio:1,marginBottom:4},stackImage:{position:'absolute',left:'8%',top:'8%',width:'80%',aspectRatio:1,borderRadius:8,borderWidth:1,borderColor:'#657563',backgroundColor:'#172b22'},placeholder:{alignItems:'center',justifyContent:'center',backgroundColor:'#344d3d'},monogram:{fontFamily:'serif',fontSize:56,color:tokens.color.accent},count:{position:'absolute',bottom:'4%',right:0,minWidth:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:tokens.color.accent},countText:{color:tokens.color.ground,fontWeight:'700',fontSize:14},artist:{fontSize:21,lineHeight:26,fontFamily:'serif',fontWeight:'600',color:tokens.color.ink},indicator:{fontSize:26,color:tokens.color.accent},genre:{fontSize:12,color:tokens.color.muted,lineHeight:18},hint:{fontSize:11,lineHeight:18,color:'#a5b79e'},reveal:{paddingHorizontal:12,paddingBottom:12,borderTopWidth:1,borderColor:'#526e51'},section:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},eyebrow:{fontSize:10,letterSpacing:2,color:tokens.color.muted},close:{minHeight:44,minWidth:44,justifyContent:'center',alignItems:'center'},album:{flexDirection:'row',alignItems:'center',gap:10,minHeight:76,padding:10,borderRadius:12,backgroundColor:'#17291e',borderWidth:1,borderColor:'#3c5744'},albumArt:{width:48,height:48,borderRadius:5},albumTitle:{fontSize:14,lineHeight:20,color:tokens.color.ink,fontWeight:'600'},play:{color:tokens.color.accent,fontSize:11}});
