import test from 'node:test';
import assert from 'node:assert/strict';
import {subjects} from '../subjects.js';
import {getPracticeCourse} from '../practice-library.js';
import {chapterStartOptions,composeChapterPractice,validateChapterPracticeSnapshot,normalizeChapterDefault} from '../chapter-practice.js';
import {chapterDrafts,chapterResumeQuestion,saveChapterDraftPosition,startChapterTest,startExam,saveExamAnswer,submitExam,settleExam,setMark} from '../sessions.js';
import {enableAIGrading,upgradeUnsettledAIGrading,pendingAIQuestions,applyAIReview,isAIQuestion,reviewRubric} from '../ai-grading.js';
import {mergeBackup} from '../room-progress.js';
const empty=()=>({version:2,practice:{},attempts:[],tests:[]});

test('全部已开放课程逐章三种快捷方案：题量精确、缺题明确、不跨章、原生题型、100分',()=>{
 for(const subject of subjects.filter(s=>s.ready).map(s=>s.id))for(const chapter of getPracticeCourse(subject).chapters){
  const opts=chapterStartOptions(subject,chapter.id);
  assert.deepEqual(opts.map(o=>o.id),['choice20','choiceFill','comprehensive']);
  for(const option of opts){
   if(option.shortage){if(option.id!=='comprehensive')assert.throws(()=>composeChapterPractice(subject,chapter.id,option.plan),/本章现有/);continue;}
   const paper=composeChapterPractice(subject,chapter.id,option.plan,[],()=>.4);
   assert.equal(paper.questions.reduce((s,q)=>s+q.points,0),100);
   assert.equal(new Set(paper.questions.map(q=>q.id)).size,paper.questions.length);
   assert.ok(paper.questions.every(q=>String(q.chapter)===String(chapter.id)));
   assert.equal(validateChapterPracticeSnapshot({...paper,subject}),true);
   const counts=paper.practicePlan.counts;
   if(option.id==='choice20'){assert.equal(paper.questions.length,20);assert.equal(counts.choice,20);}
   if(option.id==='choiceFill'){assert.equal(paper.questions.length,20);assert.equal(counts.choice,15);assert.equal(counts.fill+counts['code-fill'],5);}
   if(option.id==='comprehensive')assert.equal(paper.questions.length,Math.min(chapter.count,20));
  }
 }
 const custom=chapterStartOptions('network',2,{mode:'fixed',counts:{choice:4,fill:2}}).at(-1);
 assert.equal(custom.plan.total,6);assert.equal(custom.plan.counts.fill,2);
});

test('章节草稿按最近位置排序，部分填空、附件和题号恢复且新组不覆盖旧组',()=>{
 const subject='digital',plan=chapterStartOptions(subject,1,{mode:'fixed',counts:{choice:2,fill:2,analysis:1}}).at(-1).plan;
 const paper=composeChapterPractice(subject,1,plan,[],()=>.3),a=enableAIGrading(startChapterTest(subject,paper,100,'draft-one'));
 const q=a.questions[0],blank=a.questions.find(q=>q.type==='fill'),written=a.questions.find(q=>q.type==='short');
 assert.equal(chapterResumeQuestion(a).id,q.id);
 saveExamAnswer(a,q.id,0,101);
 saveExamAnswer(a,blank.id,blank.answers.map((_,i)=>i===0?'部分填空':''),102);
 const answer={text:'',attachments:[{id:'a'.repeat(64),name:'手写稿.png',size:12}]};
 saveExamAnswer(a,written.id,answer,103);
 assert.equal(chapterResumeQuestion(a).id,written.id);
 assert.equal(saveChapterDraftPosition(a,blank.id,104),true);
 const newer=startChapterTest(subject,composeChapterPractice(subject,1,plan,[a],()=>.5),103,'draft-two');
 assert.deepEqual(chapterDrafts([a,newer],subject,1).map(a=>a.id),['draft-one','draft-two']);
 const restore=mergeBackup(empty(),{...empty(),tests:[a,newer]}).tests[0];
 assert.deepEqual(restore.answers,a.answers);assert.deepEqual(restore.questions,a.questions);
 assert.deepEqual(restore.draftPosition,{questionId:blank.id,savedAt:104});
 assert.equal(chapterResumeQuestion(restore).id,blank.id);
 const bad=structuredClone(a);bad.draftPosition={questionId:'not-a-question',savedAt:105};
 const recovered=mergeBackup(empty(),{...empty(),tests:[bad]}).tests[0];
 assert.equal(recovered.draftPosition,undefined);assert.equal(chapterResumeQuestion(recovered).id,a.questions[1].id);
 const settled=structuredClone(a);submitExam(settled,110);assert.equal(saveChapterDraftPosition(settled,q.id),false);
 assert.equal(chapterDrafts([settled],subject).length,0);
});

test('旧未提交与待评记录升级为Codex；已结算的旧自评分保留，不改变题面及考试时间',()=>{
 const q={id:'short',type:'short',points:100,stem:'说明原因。',model:'说明',rubric:['依据']},paper={id:'old',questions:[q]};
 const oldDraft=startChapterTest('digital',paper,1,'old-draft'),oldExam=startExam('digital',paper,2,'old-exam'),pending=startChapterTest('digital',paper,3,'old-pending'),settled=startChapterTest('digital',paper,4,'old-settled');
 for(const a of [oldDraft,oldExam,pending,settled])saveExamAnswer(a,q.id,'我的说明',5);
 submitExam(pending,6);setMark(pending,q.id,25);
 submitExam(settled,6);setMark(settled,q.id,75);settleExam(settled);
 const unchanged=structuredClone(settled),deadline=oldExam.deadline;
 assert.equal(upgradeUnsettledAIGrading([oldDraft,oldExam,pending,settled]),true);
 assert.deepEqual(settled,unchanged);assert.equal(oldExam.deadline,deadline);assert.equal(oldDraft.answers[q.id],'我的说明');
 assert.equal(pending.status,'marking');assert.equal(pending.marks[q.id],undefined);
 assert.equal(pendingAIQuestions(pending).length,1);assert.equal(setMark(pending,q.id,100),false);
 const receipt={version:1,grader:'codex',questionId:q.id,revision:1,language:'c',answer:'我的说明',points:100,score:60,feedback:'部分充分。',criteria:[{index:0,verdict:'partial',comment:'理由部分完整。'}]};
 assert.equal(applyAIReview(pending,receipt),true);assert.equal(settleExam(pending).total,60);
 assert.equal(upgradeUnsettledAIGrading([oldDraft,oldExam,pending,settled]),false);
});
