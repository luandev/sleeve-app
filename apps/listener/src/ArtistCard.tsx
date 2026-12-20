import React from 'react';
import {View,Text,Pressable,ScrollView,StyleSheet} from 'react-native';
import {Album,artwork} from './api';
import {BudgetedImage} from './BudgetedImage';
import type {ArtistGroup} from './catalog.mjs';
import {tokens} from './design';
import {ui} from './controls';

export function ArtistCard({group,onChoose,compact=false,expanded,onExpand}:{
 group:ArtistGroup;
 onChoose:(album:Album)=>void;
 compact?:boolean;
 expanded:boolean;
 onExpand:(open:boolean)=>void;
}){
 const covers=group.albums.filter(album=>album.thumb).slice(0,3);
 return <View style={[s.card,expanded&&s.expanded]}>
  <Pressable accessibilityRole="button" accessibilityLabel={`Explore ${group.artist}, ${group.albums.length} albums`} accessibilityHint="Expand the card to choose an album. This does not start playback." accessibilityState={{expanded}} onPress={()=>onExpand(!expanded)} style={({pressed})=>({opacity:pressed?.8:1})}>
   {/* Keep the measured face mounted so variable artist names never resize the grid. */}
   <View style={[s.header,expanded && {opacity:0}]} accessibilityElementsHidden={expanded}>
   <View style={s.stack} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {covers.slice().reverse().map((album,reverseIndex)=>{const index=covers.length-1-reverseIndex;return <BudgetedImage key={album.id} uri={artwork(album)} consumer="artist-stack" style={[s.stackImage,{left:`${8+index*5}%`,top:`${8-index*2}%`,transform:[{rotate:`${index===0?0:index%2?7:-7}deg`}],opacity:index===0?1:.8}]}/>;})}
    {!covers.length&&<View style={[s.stackImage,s.placeholder]}><Text style={s.monogram}>{group.artist[0]?.toUpperCase()||'S'}</Text></View>}
    <View style={s.count}><Text style={s.countText}>{group.albums.length}</Text></View>
   </View>
   <View style={ui.spread}><View style={{flex:1,gap:6}}><Text style={s.artist} numberOfLines={2}>{group.artist}</Text><Text style={ui.note}>{group.albums.length} {group.albums.length===1?'album':'albums'}</Text></View><Text style={s.indicator}>+</Text></View>
   <Text style={s.genre} numberOfLines={1}>{group.genres.slice(0,2).join(' · ')||'Your collection'}</Text>
   <Text numberOfLines={1} style={s.hint}>{compact?'Tap to explore albums':'Explore albums'}</Text>
   </View>
   {expanded && <View style={s.section}>
     <Text numberOfLines={2} style={[s.artist,{flex:1,fontSize:17,lineHeight:20}]}>{group.artist}</Text>
     <Text style={s.indicator}>−</Text>
   </View>}
  </Pressable>
  {expanded && <ScrollView
    nestedScrollEnabled
    style={s.reveal}
    keyboardShouldPersistTaps="handled"
    contentContainerStyle={{gap:8,paddingBottom:4}}
  >
    {group.albums.map(album=>
      <Pressable key={album.id} accessibilityRole="button"
        accessibilityLabel={`Listen to ${album.title} by ${group.artist}`}
        onPress={()=>onChoose(album)}
        style={({pressed})=>[s.album,{opacity:pressed?.7:1}]}>
        {!compact && album.thumb && <BudgetedImage uri={artwork(album)} consumer="grid" style={s.albumArt}/>}
        <View style={{flex:1,gap:5}}>
          <Text style={s.albumTitle} numberOfLines={2}>{album.title}</Text>
          <Text style={ui.note}>{album.releaseDate||album.year||'Release date unknown'}</Text>
        </View>
        <Text style={s.play}>▶</Text>
      </Pressable>
    )}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({card:{flex:1,width:'100%',alignSelf:'flex-start',backgroundColor:tokens.color.panel,borderRadius:20,borderWidth:1,borderColor:'#3b5144',overflow:'hidden'},expanded:{borderColor:'#c6d7a3',backgroundColor:'#233a2b'},header:{padding:16,gap:10},stack:{width:'100%',aspectRatio:1,marginBottom:4},stackImage:{position:'absolute',left:'8%',top:'8%',width:'80%',aspectRatio:1,borderRadius:8,borderWidth:1,borderColor:'#657563',backgroundColor:'#172b22'},placeholder:{alignItems:'center',justifyContent:'center',backgroundColor:'#344d3d'},monogram:{fontFamily:'serif',fontSize:56,color:tokens.color.accent},count:{position:'absolute',bottom:'4%',right:0,minWidth:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:tokens.color.accent},countText:{color:tokens.color.ground,fontWeight:'700',fontSize:14},artist:{fontSize:21,lineHeight:26,fontFamily:'serif',fontWeight:'600',color:tokens.color.ink},indicator:{fontSize:26,color:tokens.color.accent},genre:{fontSize:12,color:tokens.color.muted,lineHeight:18},hint:{fontSize:11,lineHeight:18,color:'#a5b79e'},reveal:{position:'absolute',top:62,left:8,right:8,bottom:8},section:{position:'absolute',top:4,left:12,right:12,height:54,flexDirection:'row',alignItems:'center',gap:6},album:{flexDirection:'row',alignItems:'center',gap:10,minHeight:76,padding:10,borderRadius:12,backgroundColor:'#17291e',borderWidth:1,borderColor:'#3c5744'},albumArt:{width:48,height:48,borderRadius:5},albumTitle:{fontSize:14,lineHeight:20,color:tokens.color.ink,fontWeight:'600'},play:{color:tokens.color.accent,fontSize:11}});
