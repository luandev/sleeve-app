import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {shortlist, roadmap, validate} from './pick.mjs';

const task = (id,priority='P1',needs=[])=>({id,priority,title:'Task '+id,needs,scope:'1.0',junior:true,acceptance:'Verify example '+id});
const issue = t => ({
  number:t.id,title:t.title,labels:[{name:t.priority},{name:'junior'}],
  body:['Prerequisites: '+(t.needs.map(n=>'#'+n).join(', ')||'None'),'- [ ] '+t.acceptance,'mermaid'].join('\n'),
  state:'open',milestone:{state:'open'},assignees:[]
});
const taskA=task(1), taskB=task(2,'P0'), taskC=task(3,'P0',[1]);
const tasks=[taskA,taskB,taskC];
const pick=(issues,pulls=[])=>shortlist(tasks,issues,pulls).map(t=>t.id);

test('stable tracker covers all included work and no deferred work',()=>{
  validate(roadmap);
  const included=new Set();
  function visit(n){
    if(included.has(n)||[38,39].includes(n))return;
    included.add(n);
    roadmap.find(t=>t.id===n).needs.forEach(visit);
  }
  visit(26);
  assert.deepEqual(included,new Set(roadmap.filter(t=>t.scope==='1.0').map(t=>t.id)));
});
test('priority first, then plan order, no missing or abandoned prerequisite',()=>{
  assert.deepEqual(pick(tasks.map(issue)),[2,1]);
  assert.deepEqual(pick([issue(taskC)]),[]);
  const closed={...issue(taskA),state:'closed',state_reason:'not_planned'};
  assert.deepEqual(pick([closed,issue(taskC)]),[]);
  assert.deepEqual(pick([{...closed,state_reason:'completed'},issue(taskC),issue(taskB)]),[2,3]);
});
test('open PR references and branch names exclude work, partial numbers do not',()=>{
  assert.deepEqual(pick(tasks.map(issue),[{body:'Refs #2 and #12'}]),[1]);
  assert.deepEqual(pick(tasks.map(issue),[{head:{ref:'codex/1-test'}}]),[2]);
});
test('skip blocked, claimed, changed or mismatched issues',()=>{
  for(const patch of [{assignees:[{}]},{locked:true},{milestone:null},{state:'closed'},
    {labels:[]},{body:'unreviewed'},{title:'different'},{issue_dependencies_summary:{blocked_by:1}},
    {labels:[{name:'P1'},{name:'junior'},{name:'In progress'}]}]){
    assert.deepEqual(pick([{...issue(taskA),...patch}]),[]);
  }
});
test('ignore unreviewed junior labels and follow-ons',()=>{
  for(const patch of [{junior:false},{scope:'Later'}])
    assert.deepEqual(shortlist([{...taskA,...patch}],[issue(taskA)],[]),[]);
});
test('invalid dependency graphs stop selection',()=>{
  assert.throws(()=>validate([taskA,taskA]));
  assert.throws(()=>validate([taskC,taskA]));
  assert.throws(()=>validate([task(4,'P0',[4])]));
});

test('human queue matches the machine-readable plan',()=>{
  const text=readFileSync(new URL('../../../../docs/v1-release.md',import.meta.url),'utf8');
  const rows=text.split(/\r?\n/).filter(line=>/^\| \d+ \|/.test(line));
  assert.equal(rows.length,roadmap.length);
  const link=n=>'[#'+n+'](https://github.com/luandev/sleeve-app/issues/'+n+')';
  roadmap.forEach((t,index)=>{
    const cells=rows[index].split('|').slice(1,-1).map(s=>s.trim());
    assert.deepEqual(cells,[String(index+1),String(t.wave||'—'),link(t.id)+' '+t.title,t.priority,t.junior?'junior':'Team',
      t.needs.map(link).join(', ')||'—',t.scope]);
  });
});

test('every delivery wave includes actionable junior cases and team gates',()=>{
  const included=roadmap.filter(t=>t.scope==='1.0');
  assert.deepEqual([...new Set(included.map(t=>t.wave))].sort(),[1,2,3,4,5]);
  assert.ok(roadmap.filter(t=>t.scope==='Later').every(t=>t.wave===0));
  for (const wave of [1,2,3,4,5]) {
    const tasks=included.filter(t=>t.wave===wave);
    assert.ok(tasks.some(t=>t.junior));
    assert.ok(tasks.some(t=>!t.junior));
    for (const t of tasks) assert.equal(new Set(t.needs).size,t.needs.length,'duplicate dependency #'+t.id);
  }
});

test('static roles can precede the prototype while integration waits for review',()=>{
  const needs=id=>roadmap.find(t=>t.id===id).needs;
  assert.deepEqual(needs(118),[13]);
  assert.ok([41,118].every(n=>needs(42).includes(n)));
  assert.ok([69,71,72].every(n=>needs(73).includes(n)));
  assert.ok([132,140,141].every(n=>needs(26).includes(n)));
});

test('listening room integration requires the approved navigation and evidence',()=>{
  const byId=id=>roadmap.find(t=>t.id===id);
  for (const [id,needs] of [[14,[201,202,203]],[47,[204,205]],[75,[215,11,12,76,77,18]],
    [215,[207,208,209]],[217,[211,213,214]],[22,[217]],[78,[216,218]],[140,[217]],[141,[47,217]]]) {
    for(const n of needs) assert.ok(byId(id).needs.includes(n),'missing prerequisite '+n+' for '+id);
  }
  assert.equal(byId(217).junior,false);
  assert.equal(roadmap.filter(t=>t.id>=199&&t.id<=218&&t.junior).length,19);
});
