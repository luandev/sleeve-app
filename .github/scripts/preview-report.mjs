import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// This workflow only reads GitHub metadata. Never fetch files from the PR or artifact.
export async function report({workflow_run:run,repository:repo},api){
  if(run.event!=='pull_request'||run.path!=='.github/workflows/ci.yml'||
    run.head_repository?.id!==repo.id||run.pull_requests?.length!==1)return;
  const {number,head}=run.pull_requests[0];
  if(!Number.isSafeInteger(number)||head.repo?.id!==repo.id||head.sha!==run.head_sha||
    !/^[a-f0-9]{40}$/.test(head.sha))return;
  const {id,run_attempt:attempt}=run;
  const {artifacts}=await api('actions/runs/'+id+'/artifacts?per_page=100');
  let previous;
  for(let page=1;!previous;page++){
    const comments=await api('issues/'+number+'/comments?per_page=100&page='+page);
    previous=comments.find(c=>c.user?.login==='github-actions[bot]'&&/^<!-- sleeve-preview:\d+:\d+ -->/.test(c.body));
    if(comments.length<100)break;
  }
  if(previous){
    const [,last,retry]=previous.body.match(/sleeve-preview:(\d+):(\d+)/);
    if(Number(last)>id||(Number(last)===id&&Number(retry)>=attempt))return;
  }
  const pr=await api('pulls/'+number);
  if(pr.state!=='open'||pr.head.repo?.id!==repo.id||pr.head.sha!==head.sha)return;
  const artifact=artifacts.find(a=>!a.expired&&Number.isSafeInteger(a.id)&&
    ['success','failure'].some(status=>a.name==='sleeve-preview-'+attempt+'-'+pr.merge_commit_sha+'-'+status));
  if(!artifact&&!previous)return;
  const url='https://github.com/'+repo.full_name+'/actions/runs/'+id;
  const link=artifact?'[Download browser evidence]('+url+'/artifacts/'+artifact.id+') · expires after 7 days'+
    (artifact.name.endsWith('-failure')?' · **Preview failed. Evidence may be partial.**':''):
    'No current preview available.';
  const body='<!-- sleeve-preview:'+id+':'+attempt+' -->\n**Sleeve browser preview** · `'+head.sha.slice(0,10)+'`\n\n'+link+
    '\n\n[Check journeys and assertions]('+url+'/attempts/'+attempt+') · synthetic data · web only';
  return previous?api('issues/comments/'+previous.id,'PATCH',{body}):api('issues/'+number+'/comments','POST',{body});
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const env=process.env;
  await report(JSON.parse(readFileSync(env.GITHUB_EVENT_PATH,'utf8')),async(path,method='GET',data)=>{
    const response=await fetch(env.GITHUB_API_URL+'/repos/'+env.GITHUB_REPOSITORY+'/'+path,{
      method,redirect:'error',headers:{Authorization:'Bearer '+env.GH_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify(data)
    });
    if(!response.ok)throw Error('GitHub returned '+response.status);
    return response.json();
  });
}
