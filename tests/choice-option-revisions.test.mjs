import test from 'node:test';
import assert from 'node:assert/strict';
import {choiceOptionRevisions} from '../choice-option-revisions.js';
import {getPracticeCourse} from '../practice-library.js';
import {fullExamPapers,fullExamQuestionAtRevision} from '../full-exams.js';
import {grade} from '../grading.js';
import {startExam,submitExam,settleExam} from '../sessions.js';
import {mergeBackup} from '../room-progress.js';

const empty=()=>({version:2,attempts:[],tests:[],practice:{}});
test('所有已登记的选项修订实际生效，历史选项、题号及作答判分仍可恢复',()=>{
 for(const [subject,entries]of Object.entries(choiceOptionRevisions)){
  const current=new Map(getPracticeCourse(subject).questions.map(q=>[q.id,q]));
  const old=new Map(getPracticeCourse(subject,{questionRevisions:Object.fromEntries(Object.entries(entries).map(([id,e])=>[id,e.base]))}).questions.map(q=>[q.id,q]));
  for(const [id,e]of Object.entries(entries)){
   const exam=(fullExamPapers[subject]||[]).flatMap(p=>p.questions.map((q,i)=>({p,i,q}))).find(({q})=>q.id===id);
   const latest=current.get(id)??exam?.q,previous=old.get(id)??(exam&&fullExamQuestionAtRevision(subject,exam.p.id,exam.i,e.base));
   const version=Math.max(...Object.keys(e.versions).map(Number)),patch=e.versions[version];
   assert.ok(latest&&previous,subject+'/'+id);
   assert.equal(latest.revision,version,id);
   assert.equal(previous.revision??1,e.base,id);
   assert.equal(latest.id,previous.id);
   assert.equal(latest.answer,patch.answer??previous.answer,id);
   assert.equal(latest.options.length,previous.options.length,id);
   assert.deepEqual(latest.options,patch.options,id);
   assert.equal(new Set(latest.options).size,latest.options.length,id);
   for(const q of [latest,previous])for(let i=0;i<q.options.length;i++)assert.equal(grade(q,i).correct,i===q.answer,id);
  }
 }
});
test('包含新版本选择题的完整卷，历史首次成绩与新旧答卷内容分别恢复',()=>{
 for(const [subject,papers]of Object.entries(fullExamPapers))for(const p of papers){
  if(!p.questions.some(q=>choiceOptionRevisions[subject]?.[q.id]))continue;
  const base={...p,questions:p.questions.map((q,i)=>fullExamQuestionAtRevision(subject,p.id,i,choiceOptionRevisions[subject]?.[q.id]?.base??q.revision??1))};
  const attempts=[startExam(subject,base,1,'old-'+subject),startExam(subject,p,1,'new-'+subject)];
  for(const a of attempts){for(const q of a.questions.filter(q=>q.type==='single'))a.answers[q.id]=q.answer;submitExam(a,2);assert.equal(settleExam(a).total,a.questions.filter(q=>q.type==='single').reduce((sum,q)=>sum+q.points,0));}
  for(const a of attempts){const backup=JSON.parse(JSON.stringify({...empty(),attempts:[a]}));assert.deepEqual(mergeBackup(empty(),backup).attempts,backup.attempts);}
  const combined=JSON.parse(JSON.stringify({...empty(),attempts}));assert.deepEqual(mergeBackup(empty(),combined).attempts,[combined.attempts[0]],'同套试卷保持首次积分');
  const corrupt=structuredClone(attempts[0]);const q=corrupt.questions.find(q=>choiceOptionRevisions[subject]?.[q.id]);q.options[0]+=' 篡改选项';
  assert.throws(()=>mergeBackup(empty(),{...empty(),attempts:[corrupt]}),/试卷版本/);
 }
});
test('自启动例题：有效循环正常不代表未用态能进入循环，须按真实激励逐个追踪',()=>{
 const q=getPracticeCourse('digital').questions.find(q=>q.id==='P5-digital-6-S-008');
 assert.equal(q.answer,1);assert.match(q.options[1],/实际激励式.*未用态.*有效循环/);
 // 0→1→2→0为有效循环，两种硬件实现对它完全一致，但未用态3的后继不同。
 const good=[1,2,0,1],bad=[1,2,0,3],canEnter=(f,start)=>{const seen=new Set();while(!seen.has(start)){if(start<3)return true;seen.add(start);start=f[start];}return false;};
 assert.equal(canEnter(good,3),true);assert.equal(canEnter(bad,3),false);
 assert.equal(grade(q,1).correct,true);
});
