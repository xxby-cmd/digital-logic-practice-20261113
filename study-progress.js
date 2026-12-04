import {grade,validAnswer} from './grading.js';
import {isWrittenAnswer} from './written-answer.js';

const recordedAt=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:0;

function practiceEvidence(q,record){
 if(!record||(record.revision??1)!==(q.revision??1))return null;
 const saved=record.study;
 if(saved&&typeof saved.submittedAt==='number'&&Number.isFinite(saved.submittedAt)&&saved.submittedAt>=0){
  return {submittedAt:saved.submittedAt,...(typeof saved.correct==='boolean'?{correct:saved.correct,checkedAt:recordedAt(saved.checkedAt)}:{})};
 }
 const status=record.status;
 const submitted=record.submitted===true||(record.submitted===undefined&&['correct','wrong','review'].includes(status));
 if(!submitted||!validAnswer(q,record.answer))return null;
 const at=recordedAt(Date.parse(record.updatedAt));
 const correct=record.reviewPending?undefined:q.type!=='short'?grade(q,record.answer).correct:
  status==='correct'?true:status==='wrong'?false:undefined;
 return {submittedAt:at,...(typeof correct==='boolean'?{correct,checkedAt:at}:{})};
}

function combineEvidence(old,added){
 if(!old||!added)return old||added;
 const best=typeof added.correct==='boolean'&&
  (typeof old.correct!=='boolean'||added.checkedAt>=old.checkedAt)?added:old;
 return {submittedAt:Math.max(old.submittedAt,added.submittedAt),
  ...(typeof best.correct==='boolean'?{correct:best.correct,checkedAt:best.checkedAt}:{})};
}

// Keep the last submission while editing a new draft or changing language.
export function preservePracticeStudy(q,record){
 return practiceEvidence(q,record)??undefined;
}

export function notePracticeSubmission(q,record,at=Date.now()){
 const {study,...current}=record;
 const added=practiceEvidence(q,{...current,updatedAt:new Date(at).toISOString()});
 if(added)record.study=combineEvidence(practiceEvidence(q,{revision:record.revision,study}),added);
}

export function mergePracticeStudy(q,current,incoming){
 return combineEvidence(practiceEvidence(q,current),practiceEvidence(q,incoming))??undefined;
}

// Progress measures actual work, not merely the currently released revision.
// Never regrade a historical selected option against today's reordered choices.
function meaningfulResponse(q,answer,exact=true){
 if(exact){
  if(q.type==='fill')return Array.isArray(answer)&&answer.some(v=>v!==null&&v!==undefined&&String(v).trim()!=='');
  return validAnswer(q,answer);
 }
 return Number.isInteger(answer)&&answer>=0||
  typeof answer==='string'&&answer.trim()!==''||
  Array.isArray(answer)&&answer.some(v=>v!==null&&v!==undefined&&String(v).trim()!=='')||
  isWrittenAnswer(answer);
}
function chapterPracticeEvidence(q,record){
 const exact=(record.revision??1)===(q.revision??1);
 if(exact)return practiceEvidence(q,record);
 // The old study result was saved when this revision was actually submitted.
 const saved=record.study;
 if(saved&&Number.isFinite(saved.submittedAt)&&saved.submittedAt>=0){
  return {submittedAt:saved.submittedAt,...(typeof saved.correct==='boolean'?{correct:saved.correct,checkedAt:recordedAt(saved.checkedAt)}:{})};
 }
 const status=record.status;
 const submitted=record.submitted===true||(record.submitted===undefined&&['correct','wrong','review'].includes(status));
 if(!submitted||!meaningfulResponse(q,record.answer,false))return null;
 const at=recordedAt(Date.parse(record.updatedAt));
 const correct=record.reviewPending?undefined:typeof record.correct==='boolean'?record.correct:status==='correct'?true:status==='wrong'?false:undefined;
 return {submittedAt:at,...(typeof correct==='boolean'?{correct,checkedAt:at}:{})};
}

export function chapterStudyProgress(subject,course,practiceRecords={},chapterAttempts=[],{archivedRecords={},legacyRecords={},legacyArchived={}}={}){
 const summaries=new Map(course.chapters.map(c=>[String(c.id),{total:0,done:0,worked:0,unsubmitted:0,correct:0,graded:0,waiting:0,historical:0,historicalGraded:0,retired:0,wrong:[]}]));
 const questions=new Map(),evidence=new Map(),working=new Set(),currentActivity=new Set(),oldActivity=new Set(),retiredByChapter=new Map();
 // Canonical ids take priority; explicit legacy aliases can map old records.
 for(const q of course.questions)if(q.pool!=='exam')questions.set(q.id,q);
 for(const q of course.questions)if(q.pool!=='exam')for(const id of q.legacyIds||[])if(!questions.has(id))questions.set(id,q);
 const activity=(q,revision)=>(revision===(q.revision??1)?currentActivity:oldActivity).add(q.id);
 const addEvidence=(q,added,revision)=>{
  const old=evidence.get(q.id),candidate={...added,gradeRevision:revision};
  const choose=typeof candidate.correct==='boolean'&&(!old||typeof old.correct!=='boolean'||candidate.checkedAt>old.checkedAt||
   candidate.checkedAt===old.checkedAt&&(old.gradeRevision!==(q.revision??1)||revision===(q.revision??1)));
  const best=choose?candidate:old;
  evidence.set(q.id,{submittedAt:Math.max(old?.submittedAt??0,added.submittedAt),...(typeof best?.correct==='boolean'?{correct:best.correct,checkedAt:best.checkedAt,gradeRevision:best.gradeRevision}:{})});
  activity(q,revision);
 };
 // Merge every preserved record, including material archived by a question revision.
 // Do not promote mere viewing/drawing into completed or in-progress work.
 const addRecords=(records,archived=false)=>{
  for(const [key,value]of Object.entries(records||{})){
   if(!value||typeof value!=='object')continue;
   const oldKey=archived?key.match(/^(.*)@(\d+)$/):null,id=oldKey?oldKey[1]:key,q=questions.get(id);
   if(!q)continue;
   const revision=value.revision??(oldKey?Number(oldKey[2]):1),record={...value,revision};
   const saved=chapterPracticeEvidence(q,record);
   if(saved)addEvidence(q,saved,revision);
   else if(meaningfulResponse(q,record.answer,revision===(q.revision??1))){working.add(q.id);activity(q,revision);}
  }
 };
 addRecords(legacyArchived,true);addRecords(archivedRecords,true);addRecords(legacyRecords);addRecords(practiceRecords);
 for(const a of chapterAttempts){
  if(a.subject!==subject||a.kind!=='chapter'||!['active','marking','settled'].includes(a.status))continue;
  const at=recordedAt(a.submittedAt)||recordedAt(a.result?.settledAt)||recordedAt(a.startedAt);
  const scores=a.status==='settled'?a.result?.scores:a.marks;
  for(const snapshot of a.questions){
   if(!meaningfulResponse(snapshot,a.answers?.[snapshot.id]))continue;
   const source=snapshot.sourceId||snapshot.id,q=questions.get(source);
   if(!q){
    // Retired questions must not inflate the denominator or current-bank mastery.
    const chapter=String(snapshot.chapter??a.chapter);
    if(summaries.has(chapter)){if(!retiredByChapter.has(chapter))retiredByChapter.set(chapter,new Set());retiredByChapter.get(chapter).add(source);}
    continue;
   }
   const revision=snapshot.revision??1;activity(q,revision);
   if(a.status==='active'){working.add(q.id);continue;}
   const score=scores?.[snapshot.id];
   // Converted true/false variants cover the original question but don't judge the original skill.
   const checked=!snapshot.sourceId&&Number.isInteger(score)&&score>=0&&score<=snapshot.points&&snapshot.points>0;
   addEvidence(q,{submittedAt:at,...(checked?{checkedAt:at,correct:score===snapshot.points}:{})},revision);
  }
 }
 for(const q of course.questions){
  const summary=summaries.get(String(q.chapter));
  if(!summary||q.pool==='exam')continue;
  summary.total++;
  const result=evidence.get(q.id),inProgress=working.has(q.id);
  if(!result&&!inProgress)continue;
  summary.worked++;
  if(oldActivity.has(q.id)&&!currentActivity.has(q.id))summary.historical++;
  if(!result){summary.unsubmitted++;continue;}
  summary.done++;
  if(typeof result.correct!=='boolean'){summary.waiting++;continue;}
  summary.graded++;
  if(result.gradeRevision!==(q.revision??1))summary.historicalGraded++;
  if(result.correct)summary.correct++;
  else summary.wrong.push(q);
 }
 for(const [chapter,ids]of retiredByChapter)summaries.get(chapter).retired=ids.size;
 return summaries;
}
