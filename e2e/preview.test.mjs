import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {select} from './select.mjs';
import {fixture} from './library.mjs';
import {report} from '../.github/scripts/preview-report.mjs';

test('select relevant paths, including both sides of renames',()=>{
  for(const [paths,expected] of [
    [['docs/a.md','.changes/a.json','README.md','tests/foo.mjs'],[]],
    [['apps/listener/src/useTransport.web.ts'],['playback']],
    [['apps/listener/src/Settings.tsx','public/index.html'],['settings','reference']],
    [['server.mjs'],['playback','reference']],
    [['context/store.mjs'],['context','reference']],
    [['apps/listener/src/ArtistCard.tsx'],['browse']],
    [['unknown'],['browse']]
  ])assert.deepEqual(select(paths).chosen,expected);
});

test('manual allowlist and two-journey budget',()=>{
  assert.deepEqual(select([], 'Sleeve preview: banana, playback').chosen,['playback']);
  assert.deepEqual(select([], 'Sleeve preview: $(whoami)').chosen,[]);
  assert.deepEqual(select(['public/index.html'],'Sleeve preview: playback, settings'),
    {chosen:['playback','settings'],omitted:['reference']});
});

test('synthetic stream supports seeking and rejects invalid offsets',async t=>{
  const server=createServer(fixture).listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await once(server,'listening');
  const get=range=>fetch('http://127.0.0.1:'+server.address().port+'/library/parts/200',{headers:{range}});
  const r=await get('bytes=0-3');
  assert.equal(r.status,206);
  assert.equal(await r.text(),'RIFF');
  assert.equal((await get('bytes=9999999-')).status,416);
});

const repo={id:1,full_name:'example/app'};
const head={repo,sha:'a'.repeat(40)};
const merge='b'.repeat(40);
const run={event:'pull_request',id:45,run_attempt:2,path:'.github/workflows/ci.yml',
  head_repository:repo,head_sha:head.sha,pull_requests:[{number:14,head}]};
const pr={state:'open',head,merge_commit_sha:merge};
const bot={id:9,user:{login:'github-actions[bot]'},body:'<!-- sleeve-preview:45:1 -->'};
const clip={id:6,name:'sleeve-preview-2-'+merge+'-failure'};

function simulate({workflow=run,pull=pr,comments=[],artifacts=[clip]}={}){
  return report({workflow_run:workflow,repository:repo},async(path,method,data)=>{
    if(method)return {path,method,...data};
    if(path==='pulls/14')return pull;
    if(path==='issues/14/comments?per_page=100&page=1')return comments;
    if(path==='actions/runs/45/artifacts?per_page=100')return {artifacts};
    assert.fail(path);
  });
}

test('ignore forks, ambiguous runs, stale heads, old retries and missing evidence',async()=>{
  for(const workflow of [{...run,head_repository:{id:2}},{...run,pull_requests:[]},{...run,path:'other'}])
    assert.equal(await simulate({workflow}),undefined);
  for(const pull of [{...pr,state:'closed'},{...pr,head:{repo,sha:'old'}},{...pr,merge_commit_sha:'other'}])
    assert.equal(await simulate({pull}),undefined);
  assert.equal(await simulate({comments:[{...bot,body:'<!-- sleeve-preview:45:3 -->'}]}),undefined);
  assert.equal(await simulate({artifacts:[]}),undefined);
  assert.equal(await simulate({artifacts:[{...clip,expired:true}]}),undefined);
});

test('create once, patch only bot comments and retire stale links',async()=>{
  const first=await simulate({comments:[{...bot,user:{login:'author'}}]});
  assert.equal(first.method,'POST');
  assert.match(first.body,/Preview failed/);
  assert.match(first.body,/runs\/45\/artifacts\/6/);
  const update=await simulate({comments:[bot],artifacts:[]});
  assert.equal(update.method,'PATCH');
  assert.equal(update.path,'issues/comments/9');
  assert.doesNotMatch(update.body,/artifacts/);
});

test('immersive changes and explicit preview select both compact and wide checks',()=>{
 assert.deepEqual(select(['apps/listener/src/ImmersiveMode.tsx']).chosen,['immersive','immersive-wide']);
 assert.deepEqual(select([],'Sleeve preview: immersive, immersive-wide').chosen,['immersive','immersive-wide']);
});
