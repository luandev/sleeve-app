import {execFileSync} from 'node:child_process';
import {appendFileSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const names=['browse','playback','settings','context','reference','immersive','immersive-wide'];
export function select(paths,body=''){
  const request=body.match(/^Sleeve preview:[ \t]*([a-z, -]+)\s*$/im)?.[1]||'';
  const routes=new Set(request.toLowerCase().split(/[, ]+/).filter(x=>names.includes(x)));
  const manual=routes.size;
  for(const path of paths){
    if(/^(docs\/|tests\/|\.agents\/|\.changes\/|\.github\/(?!workflows\/)|[^/]+\.md$)/i.test(path))continue;
    if(/^public\//.test(path)){
      routes.add('reference');
      if(!/(record-notes|defaults|mapping|album-look|analysis|vendor|rhythm)/.test(path))continue;
    }
    if(/^(server\.mjs|context\/)/.test(path)){
      routes.add(path==='server.mjs'?'playback':'context');
      routes.add('reference');
    }else if(/^(e2e\/|\.github\/workflows\/ci\.yml)/.test(path)){
      routes.add('browse');routes.add('reference');
    }else if(/immersive/i.test(path)){routes.add('immersive');routes.add('immersive-wide');}
    else if(/transport|player|queue|stream|audio/i.test(path))routes.add('playback');
    else if(/setting|preference|slider|controls/i.test(path))routes.add('settings');
    else if(/record-notes|recordnotes|context/i.test(path))routes.add('context');
    else routes.add('browse');
  }
  // All Expo journeys browse first. The browse and context routes both open credits.
  if(!manual&&routes.has('context'))routes.delete('browse');
  const all=[...routes];
  const chosen=all.slice(0,2);
  if(manual<2&&all.includes('reference')&&!chosen.includes('reference'))chosen[1]='reference';
  return {chosen,omitted:all.filter(x=>!chosen.includes(x))};
}

if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  const {pull_request:pr}=JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'));
  let paths;
  try{
    if(![pr.base.sha,pr.head.sha].every(s=>/^[a-f0-9]{40}$/.test(s)))throw Error();
    paths=execFileSync('git',['diff','--no-renames','--name-only','-z',pr.base.sha+'...'+pr.head.sha,'--'],
      {encoding:'utf8',maxBuffer:8*1024*1024}).split('\0').filter(Boolean);
  }catch{
    paths=['unknown'];
    console.log('::warning::Diff unavailable. Using the core journey.');
  }
  const {chosen,omitted}=select(paths,pr.body||'');
  appendFileSync(process.env.GITHUB_OUTPUT,'routes='+chosen.join(' ')+'\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Sleeve browser preview\n\nHead '+pr.head.sha+
    ' · tested merge '+process.env.GITHUB_SHA+'\n\n'+(chosen.length?'Selected '+chosen.join(', '):'Skipped — no relevant paths.')+
    (omitted.length?'\n\nNot recorded — '+omitted.join(', '):'')+
    '\n\nSynthetic data · reduced motion · web only. Native changes still require Android evidence.\n');
}
