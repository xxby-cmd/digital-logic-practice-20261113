import {getPracticeCourse} from '../practice-library.js';
import {fullExamPapers} from '../full-exams.js';
import {clarifyQuestionWording,reviseQuestionLanguage} from '../question-language.js';
import {practiceQuestionAtRevision} from '../bank-revisions.js';
import {courseTermPlan,planCourseTerms} from '../term-planner.js';
import {termCatalogue} from '../term-candidates.js';
import {visibleReadingQuestion} from '../java-reading.js';
import {javaTaskGuide} from '../java-task-guides.js';
import {subjects} from '../subjects.js';

export function auditReadingTerms(references={}, {requireCompiled=true,javaGuideFor=javaTaskGuide,referenceRevisions={},localQuestionWording={},compiledPlans}={}){
 const report=[];
 for(const {id:subject} of subjects.filter(item=>item.ready)){
  const missing=termCatalogue(subject).filter(entry=>['definition','purpose','example'].some(key=>typeof entry[key]!=='string'||entry[key].trim().length<6));
  if(requireCompiled&&missing.length)throw Error(`名词短注尚未预存完整：${subject} ${missing.map(entry=>entry.id).join('、')}`);
  const questions=[...getPracticeCourse(subject).questions,...(references[subject]||[]).map(q=>practiceQuestionAtRevision(reviseQuestionLanguage(q),undefined,referenceRevisions[q.id])),...(fullExamPapers[subject]||[]).flatMap(paper=>paper.questions)].map(q=>clarifyQuestionWording(q,localQuestionWording)),plan=courseTermPlan(subject,questions);
  if(!plan.complete)throw Error(`名词短注未满足每题2个及整科5%上限：${subject}，请补充与题面相关的概念：${plan.shortages.map(s=>s.id).join('、')}`);
  if([...plan.usage.values()].some(count=>count>plan.limit))throw Error(`名词配额核验失败：${subject}`);
  const javaQuestions=questions.map(q=>visibleReadingQuestion(q,'java',javaGuideFor(q.id,q.revision??1))),changed=javaQuestions.filter((q,i)=>q!==questions[i]).length;
  const javaPlan=changed?courseTermPlan(subject,javaQuestions):null;
  if(javaPlan&&(!javaPlan.complete||[...javaPlan.usage.values()].some(count=>count>javaPlan.limit)))throw Error(`Java可见题面的名词短注未满足每题2个及整科5%上限：${subject}`);
  if(compiledPlans)compiledPlans[subject]=compileReadingPlan(subject,questions,javaQuestions,plan);
  report.push({subject,questions:plan.questionCount,notes:plan.total,maxUsage:Math.max(...plan.usage.values()),limit:plan.limit,...(javaPlan?{javaVariant:{adapted:changed,questions:javaPlan.questionCount,notes:javaPlan.total,maxUsage:Math.max(...javaPlan.usage.values()),limit:javaPlan.limit}}:{})});
 }
 return report;
}

function compileReadingPlan(subject,questions,javaQuestions,basePlan){
 const distinct=[...new Map(questions.map(q=>[q.id,q])).values()];
 const javaById=new Map(javaQuestions.map(q=>[q.id,q]));
 const variants=distinct.flatMap(q=>{
  const java=javaById.get(q.id);
  return java&&java!==q?[q,{...java,id:q.id+'@java'}]:[q];
 });
 // Reserve both language variants. Counting them separately is conservative:
 // any mix of C and Java still obeys the distinct-question course quota.
 let allocation=basePlan;
 if(variants.length>distinct.length){
  const spread=planCourseTerms(subject,variants,{},Math.max(1,Math.floor(distinct.length*.03)));
  allocation=spread.complete?spread:planCourseTerms(subject,variants,{},basePlan.limit);
 }
 if(!allocation.complete||[...allocation.usage.values()].some(n=>n>basePlan.limit))throw Error('可见语言的联合词条配额不足：'+subject);
 const ids=[...allocation.usage.keys()],indices=new Map(ids.map((id,i)=>[id,i])),chapters={};
 for(const q of variants){
  const key=String(q.chapter??'exam'),chapter=chapters[key]??(chapters[key]={});
  chapter[q.id]=allocation.byQuestion.get(q.id).map(entry=>indices.get(entry.id));
 }
 return {limit:basePlan.limit,ids,usage:ids.map(id=>allocation.usage.get(id)),chapters:Object.fromEntries(Object.entries(chapters).map(([key,rows])=>[key,JSON.stringify(rows)]))};
}
