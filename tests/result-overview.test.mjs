import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createContext,Script} from 'node:vm';
import {attemptResultOverview,startChapterTest,saveExamAnswer,submitExam,setMark,settleExam,startExam} from '../sessions.js';
import {composeChapterPractice} from '../chapter-practice.js';
import {examPapers} from '../exam-bank.js';
import {mergeBackup} from '../room-progress.js';
const empty=()=>({version:2,practice:{},attempts:[],tests:[]});
const answer=q=>q.type==='single'?q.answer:q.type==='fill'?q.answers.map(v=>v[0]):q.model;
function resultFixture(id='result-overview'){
 const paper=composeChapterPractice('digital',1,{preset:'fixed',counts:{choice:5,fill:3,analysis:2}},[],()=>.31),a=startChapterTest('digital',paper,100,id);
 const choices=a.questions.filter(q=>q.type==='single'),fills=a.questions.filter(q=>q.type==='fill'),written=a.questions.filter(q=>q.type==='short');
 for(const q of [choices[0],choices[3],choices[4],fills[0],written[0],written[1]])saveExamAnswer(a,q.id,answer(q),101);
 saveExamAnswer(a,choices[1].id,(choices[1].answer+1)%choices[1].options.length,101);
 saveExamAnswer(a,fills[1].id,fills[1].answers.map(()=> 'not correct'),101);
 submitExam(a,102);setMark(a,written[0].id,5);setMark(a,written[1].id,0);settleExam(a);return a;
}
test('成绩总览仅用锁定的首次得分，区分满分、部分分、零分、未答及附件',()=>{
 const a=resultFixture(),snapshot=JSON.stringify(a),o=attemptResultOverview(a);
 assert.deepEqual(o.counts,{full:4,partial:1,wrong:3,blank:2});assert.equal(o.total,a.result.total);assert.equal(o.maximum,100);assert.equal(o.lost,100-a.result.total);
 assert.equal(o.sections.reduce((n,g)=>n+g.score,0),o.total);assert.equal(o.sections.reduce((n,g)=>n+g.maximum,0),100);
 assert.deepEqual(o.items.map(x=>x.number),Array.from({length:10},(_,i)=>i+1));
 assert.equal(JSON.stringify(a),snapshot);
 assert.deepEqual(attemptResultOverview(mergeBackup(empty(),{...empty(),tests:[a]}).tests[0]),o);
 assert.equal(attemptResultOverview({...a,status:'marking'}),null);assert.equal(attemptResultOverview({...a,status:'active'}),null);
 const damaged=structuredClone(a);delete damaged.result.scores[a.questions[0].id];assert.equal(attemptResultOverview(damaged),null);
 const partial=a.questions.find(q=>q.type==='short'),copy=structuredClone(a);
 copy.answers[partial.id]={text:'',attachments:[{id:'a'.repeat(64),name:'草稿.png',size:12}]};assert.equal(attemptResultOverview(copy).items.find(i=>i.id===partial.id).status,'partial');
});
test('填空只答了一部分且得零分仍判为做过而非未答；考试分空部分得分以原成绩为准',()=>{
 const a={status:'settled',questions:[{id:'fill-1',type:'fill',section:'填空题',points:3,answers:[['a'],['b'],['c']]},{id:'fill-2',type:'fill',section:'填空题',points:3,answers:[['a'],['b'],['c']]}],answers:{'fill-1':['x','',''],'fill-2':['a','','']},result:{total:1,scores:{'fill-1':0,'fill-2':1}}};
 const o=attemptResultOverview(a);assert.deepEqual(o.counts,{full:0,partial:1,wrong:1,blank:0});
});
const html=await readFile(new URL('../dist/index.html',import.meta.url),'utf8');
function render(hash,room){
 const nodes=new Map(),events=new Map(),storage=new Map([['course-practice-room-v2',JSON.stringify(room)]]);
 const node=s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:'',dataset:{},addEventListener(name,fn){this[name]=fn;},setAttribute(){}});return nodes.get(s);};
 const location={hash};
 const ctx=createContext({document:{title:'',querySelector:node,querySelectorAll:()=>[]},window:{addEventListener:(name,fn)=>events.set(name,fn)},location,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},setTimeout,clearTimeout,console});
 new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]).runInContext(ctx);
 return {markup:()=>node('#app').innerHTML,node,storage,go(hash){location.hash=hash;events.get('hashchange')();}};
}
test('已评阅整组在课程留存，打开在题目前展示四种得分状态及真实题号链接',()=>{
 const a=resultFixture(),room={...empty(),tests:[a]},view=render('#/subjects/digital',room);
 assert.match(view.markup(),/已评阅的组题/);assert.match(view.markup(),/查看总览/);assert.match(view.markup(),/失分 6 题/);
 view.go('#/subjects/digital/test/'+a.id);
 const result=view.markup();assert.ok(result.indexOf('id="result-overview"')<result.indexOf('class="card exam-question"'));
 for(const status of ['full','partial','wrong','blank'])assert.match(result,new RegExp('class="result-tile result-'+status+'"'));
 assert.equal((result.match(/class="result-tile result-/g)||[]).length,10);
 assert.equal((result.match(/class="card exam-question"/g)||[]).length,10);
 for(const item of attemptResultOverview(a).items)assert.match(result,new RegExp('class="result-tile result-'+item.status+'".*?data-jump="'+item.number+'"'));
 assert.deepEqual(JSON.parse(view.storage.get('course-practice-room-v2')).tests[0].result,a.result);
});
test('外层课程及开始弹窗不显示草稿或顶部继续入口，同一章多份从章节继续练习选择',()=>{
 const a=startChapterTest('digital',composeChapterPractice('digital',1,{preset:'fixed',counts:{choice:3}}),1,'resume-one'),b=startChapterTest('digital',composeChapterPractice('digital',1,{preset:'fixed',counts:{choice:4}}),2,'resume-two'),room={...empty(),tests:[a,b,resultFixture()]};
 const view=render('#/subjects',room);assert.doesNotMatch(view.markup(),/草稿|继续上次练习|继续练习/);
 view.go('#/subjects/digital');assert.doesNotMatch(view.markup(),/草稿|继续上次练习|未提交的练习草稿/);assert.match(view.markup(),/继续练习（2份）/);
 view.go('#/subjects/digital/chapter-start/1');assert.doesNotMatch(view.markup(),/草稿/);assert.match(view.markup(),/选择练习题型/);
 view.go('#/subjects/digital/chapter-resume/1');assert.doesNotMatch(view.markup(),/草稿/);assert.match(view.markup(),/2 份未提交题单/);assert.match(view.markup(),/test\/resume-one/);assert.match(view.markup(),/test\/resume-two/);
 view.go('#/subjects/digital/test/resume-one');assert.match(view.markup(),/保存草稿/);assert.doesNotMatch(view.markup(),/id="result-overview"/);
});
test('限时考试保留仅展示失分题的详细页，总览仍列出全部题号',()=>{
 const a=startExam('network',examPapers.network[0],100,'result-exam');
 for(const q of a.questions)saveExamAnswer(a,q.id,answer(q),101);
 const q=a.questions[0];saveExamAnswer(a,q.id,(q.answer+1)%q.options.length,101);
 submitExam(a,102);for(const v of a.questions.filter(q=>q.type==='short'))setMark(a,v.id,v.points);
 settleExam(a);
 const view=render('#/subjects/network/exam/'+a.id,{...empty(),attempts:[a]});
 const markup=view.markup();assert.equal((markup.match(/class="result-tile result-/g)||[]).length,a.questions.length);assert.equal((markup.match(/class="card exam-question"/g)||[]).length,1);assert.match(markup,/<span class="result-tile result-full"/);
});
