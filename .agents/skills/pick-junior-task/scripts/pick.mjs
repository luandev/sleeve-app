import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export const roadmap = JSON.parse(readFileSync(new URL('../../../../docs/v1-tasks.json',import.meta.url),'utf8'));
const repo = 'luandev/sleeve-app';

export function validate(tasks) {
  // Historical decisions are checked again against live state before selection.
  const seen = new Set([38,39]);
  for (const t of tasks) {
    if (!Number.isInteger(t.id) || seen.has(t.id) || !/^P[012]$/.test(t.priority) ||
        !['1.0','Later'].includes(t.scope) || typeof t.junior !== 'boolean' || !t.acceptance?.trim() ||
        !Array.isArray(t.needs) || t.needs.some(id=>!seen.has(id))) {
      throw Error('Invalid or out-of-order task #'+t.id);
    }
    seen.add(t.id);
  }
}

export function shortlist(tasks, issues, pulls) {
  validate(tasks);
  const byId = new Map(issues.filter(i=>!i.pull_request).map(i=>[i.number,i]));
  const completed = id => byId.get(id)?.state === 'closed' && byId.get(id)?.state_reason === 'completed';
  const result = [];
  for (const task of tasks) {
    if (!task.junior || task.scope!=='1.0') continue;
    const i = byId.get(task.id);
    if (!i || i.state!=='open' || i.locked || i.assignees?.length!==0 || i.milestone?.state!=='open') continue;
    const labels = i.labels.map(l=>l.name.toLowerCase());
    if (!labels.includes('junior') || labels.some(l=>/blocked|in progress|in-progress|on hold|needs refinement/.test(l))) continue;
    const priorities = labels.filter(l=>/^p[012]$/.test(l));
    if (priorities.length!==1 || priorities[0]!==task.priority.toLowerCase()) continue;
    const expected = task.needs.map(id=>'#'+id).join(', ') || 'None';
    if (i.title!==task.title || !i.body?.includes(task.acceptance) ||
        !i.body.split(/\r?\n/).includes('Prerequisites: '+expected) ||
        !i.body.includes('- [ ]') || !i.body.includes('mermaid') ||
        !task.needs.every(completed) || i.issue_dependencies_summary?.blocked_by>0) continue;
    const ref = new RegExp('(?:#|issues/)'+task.id+'\\b');
    if (pulls.some(p=>ref.test(p.title+'\n'+(p.body||'')) ||
        new RegExp('(?:^|[/-])'+task.id+'(?:[/-]|$)').test(p.head?.ref||''))) continue;
    result.push(task);
  }
  return result.sort((a,b)=>a.priority.localeCompare(b.priority));
}

function read(route) {
  const pages = JSON.parse(execFileSync('gh',['api','repos/'+repo+'/'+route,'--paginate','--slurp'],
    {encoding:'utf8',maxBuffer:32*1024*1024,timeout:60000,windowsHide:true}));
  if (!Array.isArray(pages) || !pages.every(Array.isArray)) throw Error('Unexpected issue data');
  return pages.flat();
}

function main() {
  const candidates = shortlist(roadmap,read('issues?state=all&per_page=100'),read('pulls?state=open&per_page=100'));
  for (const t of candidates) {
    if (read('issues/'+t.id+'/dependencies/blocked_by?per_page=100').some(i=>i.state!=='closed'||i.state_reason!=='completed')) continue;
    console.log(t.priority+' #'+t.id+' '+t.title);
    console.log('https://github.com/'+repo+'/issues/'+t.id);
    console.log('Verified prerequisites: '+(t.needs.join(', ')||'none'));
    console.log('Acceptance: '+t.acceptance);
    console.log('Read full scope: gh issue view '+t.id+' -R '+repo+' --comments');
    return;
  }
  console.log('No eligible junior task. Check blockers, open reviews and roadmap drift. Do not claim a fallback.');
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try { main(); }
  catch {
    console.error('Could not verify the roadmap or live GitHub state. Check gh access and the task graph. Nothing selected.');
    process.exitCode=1;
  }
}
