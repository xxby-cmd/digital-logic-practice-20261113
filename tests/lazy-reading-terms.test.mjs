import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,Script} from 'node:vm';

const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1]
 .replace('function questionTermCandidates(subject,q,known={}){','function questionTermCandidates(subject,q,known={}){metrics.scans.push(q.id);')
 .replace('function courseTermPlan(subject,questions,known={}){','function courseTermPlan(subject,questions,known={}){metrics.plans++;')
 .replace(/\}\)\(\);\s*$/,'globalThis.modules=bundledModules;})();');

function openPage(hash='',initialRoom){
 const nodes=new Map(),events=new Map(),storage=new Map(),notes=[];
 const metrics={scans:[],plans:0};
 const node=selector=>{
  if(!nodes.has(selector))nodes.set(selector,{innerHTML:'',dataset:{},children:[],addEventListener(name,fn){this[name]=fn;},setAttribute(){},append(child){this.children.push(child);}});
  return nodes.get(selector);
 };
 if(initialRoom)storage.set("course-practice-room-v2",JSON.stringify(initialRoom));
 const location={hash};
 const document={title:'',querySelector:node,querySelectorAll(selector){
  if(selector!=='.exam-question')return [];
  const articles=[...node('#app').innerHTML.matchAll(/<article class="card exam-question"[\s\S]*?<\/article>/g)];
  notes.length=0;
  return articles.map(article=>{
   const id=article[0].match(/data-answer="([^"]+)"/)?.[1];
   return {querySelector(selector){
    if(selector==='[data-answer]')return {dataset:{answer:id}};
    if(selector==='.problem-statement')return {append(row){notes.push({id,terms:row.children.map(b=>b.dataset.termId)});}};
    return null;
   }};
  });
 },createElement(){return {innerHTML:'',dataset:{},children:[],addEventListener(){},setAttribute(){},append(value){this.children.push(value);}};},addEventListener(){}};
 const context=createContext({metrics,document,window:{addEventListener:(key,fn)=>events.set(key,fn)},location,localStorage:{getItem:key=>storage.get(key)||null,setItem:(key,value)=>storage.set(key,value)},setTimeout,clearTimeout,console});
 new Script(script).runInContext(context);
 return {modules:context.modules,metrics,notes,node,navigate(hash){location.hash=hash;events.get('hashchange')();},room:()=>JSON.parse(storage.get('course-practice-room-v2'))};
}

test('首页和课程目录不匹配词条，逐题仅准备当前题并复用已访问结果',()=>{
 const page=openPage();
 assert.equal(page.metrics.scans.length,0);assert.equal(page.metrics.plans,0);
 page.navigate('#/subjects/structures');
 assert.equal(page.metrics.scans.length,0);assert.equal(page.metrics.plans,0);
 page.navigate('#/subjects/structures/chapter/6/question/6-01');
 assert.deepEqual([...page.metrics.scans],['6-01']);
 assert.equal(page.notes.length,1);assert.equal(page.notes[0].terms.length,2);
 assert.equal(page.metrics.plans,0);
 page.navigate('#/subjects/structures');
 page.navigate('#/subjects/structures/chapter/6/question/6-01');
 assert.deepEqual([...page.metrics.scans],['6-01']);
 assert.equal(page.notes[0].terms.length,2);
});

test('20道章节练习按实际显示题号准备词条，重开同一草稿不重做匹配',()=>{
 const page=openPage('#/subjects/network');
 page.navigate('#/subjects/network/chapter-start/1');
 page.node('[data-start-option="comprehensive"]').click();
 const draft=page.room().tests.at(-1);
 page.navigate('#/subjects/network/test/'+draft.id);
 assert.equal(draft.questions.length,20);
 assert.equal(page.notes.length,20);assert.ok(page.notes.every(row=>row.terms.length===2));
 assert.deepEqual([...page.metrics.scans].sort(),draft.questions.map(q=>q.id).sort());
 assert.equal(page.metrics.plans,0);
 page.navigate('#/subjects/network');
 page.navigate('#/subjects/network/test/'+draft.id);
 assert.equal(page.metrics.scans.length,20);assert.equal(page.metrics.plans,0);
});

test('编译的章节分配在全部科目、C/Java混合显示和本地参考版本下均保持原配额',()=>{
 const page=openPage(),m=page.modules,bank=m['practice-library.js'].getPracticeCourse,exams=m['full-exams.js'].fullExamPapers;
 const {preparedTermNotes}=m['reading-term-loader.js'];
 const {readingTermData}=m['reading-term-data.js'];
 const {visibleReadingQuestion}=m['java-reading.js'];
 const {clarifyQuestionWording}=m['question-language.js'];
 for(const {id:subject,ready}of m['subjects.js'].subjects.filter(s=>s.ready)){
  const data=readingTermData[subject];assert.ok(data,subject);
  const qs=[...new Map([...bank(subject).questions,...(exams[subject]||[]).flatMap(p=>p.questions)].map(q=>[q.id,clarifyQuestionWording(q)])).values()];
  assert.equal(data.limit,Math.floor(qs.length/20),subject);
  const usage=new Map();
  const entries=qs.flatMap(q=>{const java=visibleReadingQuestion(q,'java');return java===q?[q]:[q,java];});
  for(const q of entries){
   const terms=preparedTermNotes(subject,q);
   assert.equal(terms?.length,2,subject+':'+q.id);
   for(const {id,definition,purpose,example}of terms){
    assert.ok(definition&&purpose&&example,id);
    usage.set(id,(usage.get(id)||0)+1);
   }
  }
  assert.ok([...usage.values()].every(n=>n<=data.limit),subject);
 }
 assert.equal(page.metrics.plans,0);
});

test('已了解优先替换可用词条，整科混合语言的实际分配继续不超5%',()=>{
 const page=openPage(),m=page.modules,subject='structures';
 const {preparedTermNotes}=m['reading-term-loader.js'];
 const {visibleReadingQuestion}=m['java-reading.js'],{clarifyQuestionWording}=m['question-language.js'];
 const qs=[...m['practice-library.js'].getPracticeCourse(subject).questions,...m['full-exams.js'].fullExamPapers[subject].flatMap(p=>p.questions)].map(q=>clarifyQuestionWording(q));
 const original=qs.find(q=>m['term-candidates.js'].questionTermCandidates(subject,q).length>=5);
 const base=preparedTermNotes(subject,original);
 const known={[subject+':'+base[0].id]:true};
 const changed=preparedTermNotes(subject,original,known);
 assert.equal(changed.length,2);assert.ok(changed.every(e=>e.id!==base[0].id));
 const usage=new Map(),limit=Math.floor(new Set(qs.map(q=>q.id)).size/20);
 for(const q of qs){
  const java=visibleReadingQuestion(q,'java');
  for(const variant of java===q?[q]:[q,java]){
   const terms=preparedTermNotes(subject,variant,known);
   assert.equal(terms?.length,2,q.id);
   for(const t of terms)usage.set(t.id,(usage.get(t.id)||0)+1);
  }
 }
 assert.ok([...usage.values()].every(n=>n<=limit));
});

test('限时考试作答时不加载名词，交卷后再准备题面的解释',()=>{
 const initial=openPage(),m=initial.modules,subject='digital';
 const paper=m['full-exams.js'].fullExamPapers[subject][0],exam=m['sessions.js'].startExam(subject,paper,Date.now(),'closed-book-audit');
 const page=openPage('#/subjects/'+subject+'/exam/'+exam.id,{version:2,attempts:[exam],practice:{}});
 assert.equal(page.metrics.scans.length,0);assert.equal(page.metrics.plans,0);assert.equal(page.notes.length,0);
 m['sessions.js'].submitExam(exam);
 const submitted=openPage('#/subjects/'+subject+'/exam/'+exam.id,{version:2,attempts:[exam],practice:{}});
 assert.ok(submitted.notes.length);assert.ok(submitted.notes.every(row=>row.terms.length===2));
 assert.equal(submitted.metrics.plans,0);
});
