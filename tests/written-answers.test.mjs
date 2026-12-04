import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {validAnswer} from '../grading.js';
import {validAttachmentName,makeWrittenAnswer,isWrittenAnswer,sameSubmittedAnswer} from '../written-answer.js';
import {writtenEditor,convertFormulaShortcut,formulaPreview,readWrittenEditor} from '../written-editor.js';
import {enableAIGrading,pendingAIQuestions,applyAIReview,validAIReview} from '../ai-grading.js';
import {createAnswerAttachmentHandler,readAnswerAttachment,storeAnswerAttachment} from '../scripts/answer-attachments.mjs';
import {createReviewHandler,validateReviewInput,reviewPrompt,parseReviewOutput} from '../scripts/ai-grading.mjs';
import {prepareCodexAttachments,validateCodexAttachments} from '../scripts/codex-attachments.mjs';
import {startExam,saveExamAnswer,submitExam,settleExam} from '../sessions.js';
import {fullExamPapers} from '../full-exams.js';
import {mergeBackup} from '../room-progress.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
const meta=(name,bytes)=>({id:hash(bytes),name,size:bytes.length});
const withData=(name,bytes)=>({...meta(name,bytes),data:bytes.toString('base64')});
const q={id:'written-test',type:'short',section:'分析题',stem:'解释并计算。',model:'答案',rubric:['过程'],points:10};
async function temporary(t){const d=await mkdtemp(path.join(os.tmpdir(),'practice-written-test-'));t.after(async()=>{if(path.dirname(d)===path.resolve(os.tmpdir())&&path.basename(d).startsWith('practice-written-test-'))await rm(d,{recursive:true,force:true});});return d;}
async function server(t,handler){const s=http.createServer(handler);await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>s.close(resolve)));return 'http://127.0.0.1:'+s.address().port;}
test('书面附件是小型不可变引用，文件-only题有效，代码与选择题不接受附件对象',()=>{
 const file=meta('答案.tex',Buffer.from('x=2')),a=makeWrittenAnswer('',[file]);
 assert.equal(validAnswer(q,a),true);assert.equal(validAnswer({...q,judge:true},a),false);assert.equal(validAnswer({...q,coding:true},a),false);
 assert.equal(validAnswer({...q,type:'single',options:['A','B']},a),false);
 assert.equal(validAnswer(q,'旧答案'),true);assert.equal(makeWrittenAnswer('文字',[]),'文字');
 assert.ok(isWrittenAnswer(a));assert.ok(sameSubmittedAnswer(a,structuredClone(a)));
 assert.ok(!sameSubmittedAnswer(a,makeWrittenAnswer('变化',[file])));
 assert.ok(!isWrittenAnswer({text:'',attachments:[{...file,id:'..'}]}));
 assert.ok(!isWrittenAnswer({text:'',attachments:[file,file]}));
 assert.equal(validAttachmentName('../答案.png'),false);assert.equal(validAttachmentName('script.exe'),false);
 const area={value:'',closest:()=>({dataset:{writtenFiles:JSON.stringify([file])}})};assert.deepEqual(readWrittenEditor(area),a);
 const html=writtenEditor(q,a,'q1');assert.match(html,/上传答案文件/);assert.match(html,/答案\.tex/);assert.doesNotMatch(writtenEditor(q,a,'q1',true),/data-written-upload|data-remove-written/);
});
test('公式速记仅改刚输入的词，结构预览支持分式根式上下标并转义文本',()=>{
 assert.deepEqual(convertFormulaShortcut('a<=b x^2 '),{value:'a<=b x² ',caret:8});
 assert.equal(convertFormulaShortcut('Q_1 ').value,'Q₁ ');
 assert.equal(convertFormulaShortcut('前面 \\alpha ').value,'前面 α ');
 assert.equal(convertFormulaShortcut('a<=b ').value,'a≤b ');
 assert.equal(convertFormulaShortcut('a<=>b ').value,'a⇔b ');
 assert.equal(convertFormulaShortcut('普通文字 '),null);
 const rendered=formulaPreview('\\frac{x_1}{\\sqrt{y^2}}');assert.match(rendered,/<mfrac>/);assert.match(rendered,/<msqrt>/);assert.match(rendered,/<msub>/);assert.match(rendered,/<msup>/);
 assert.doesNotMatch(formulaPreview('<img src=x onerror=foo()>'),/<img|<script/);
 assert.match(formulaPreview('\\overline{Q}'),/<mover accent="true">/);assert.match(formulaPreview('\\vec{E}'),/<mo>→<\/mo>/);
});
test('上传原文件、哈希验证、下载、拒绝远程来源及非法文件',async t=>{
 const dir=await temporary(t),base=await server(t,createAnswerAttachmentHandler({directory:dir})),bytes=Buffer.from('数学作答：x=2');
 const post=(name,data,origin)=>fetch(base+'/api/answer-attachment',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Answer-Filename':encodeURIComponent(name),...(origin?{Origin:origin}:{})},body:data});
 let r=await post('答案.tex',bytes);assert.equal(r.status,200);const {attachment}=await r.json();assert.deepEqual(attachment,meta('答案.tex',bytes));
 r=await post('答案.tex',bytes);assert.deepEqual((await r.json()).attachment,attachment);
 assert.deepEqual(await readAnswerAttachment(attachment,dir),bytes);
 r=await fetch(base+'/api/answer-attachment?id='+attachment.id+'&name='+encodeURIComponent(attachment.name));assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/octet-stream');assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
 assert.equal((await post('答案.tex',bytes,'https://other.example')).status,403);
 assert.equal((await post('../答案.tex',bytes)).status,400);assert.equal((await post('假图片.png',bytes)).status,400);
 await writeFile(path.join(dir,attachment.id+'.bin'),Buffer.from('other'));await assert.rejects(readAnswerAttachment(attachment,dir),/缺失或已损坏/);
});
test('附件评阅分数绑定实际文件哈希、复用首次回执，无法辨认时不产生分数',async t=>{
 const dir=await temporary(t),store=path.join(dir,'files'),reviews=path.join(dir,'reviews');
 const file=await storeAnswerAttachment('作答.tex',Buffer.from('x=2'),store);
 const second=await storeAnswerAttachment('另一页.txt',Buffer.from('不可识别'),store);
 let calls=0,compiled=0;
 const handler=createReviewHandler({resolve:async()=>q,cacheDirectory:reviews,compile:async()=>{compiled++;},loadAttachments:async answer=>Promise.all(answer.attachments.map(async f=>({...f,data:(await readAnswerAttachment(f,store)).toString('base64')}))),generate:async tasks=>{
  calls++;assert.equal(tasks.length,1);const task=tasks[0];assert.ok(task.attachmentFiles.length);assert.match(reviewPrompt(tasks),/submittedAttachments/);
  if(task.item.answer.attachments[0].id===second.id)return JSON.stringify({readError:'无法辨认',reviews:[]});
  assert.equal(Buffer.from(task.attachmentFiles[0].data,'base64').toString(),'x=2');
  return JSON.stringify({readError:null,reviews:[{id:q.id,score:10,feedback:'过程正确。',criteria:[{index:0,verdict:'met',comment:'计算正确。'}]}]});
 }});
 const base=await server(t,handler),payload=answer=>({subject:'digital',items:[{questionId:q.id,revision:1,points:10,answer,language:'c'}]});
 const post=answer=>fetch(base+'/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload(answer))});
 const a=makeWrittenAnswer('',[file]);assert.equal(validateReviewInput(payload(a)).items[0].answer,a);
 let r=await post(a);assert.equal(r.status,200);const first=(await r.json()).reviews[0];assert.ok(validAIReview(q,structuredClone(a),first,10));assert.equal(first.method,'written-attachment');assert.equal(first.score,10);
 r=await post(a);assert.deepEqual((await r.json()).reviews[0],first);assert.equal(calls,1);assert.equal(compiled,0);
 assert.equal(validAIReview(q,makeWrittenAnswer('changed',[file]),first,10),false);
 r=await post(makeWrittenAnswer('',[second]));assert.equal(r.status,503);assert.match((await r.json()).message,/附件内容无法可靠辨认/);
 assert.throws(()=>validateReviewInput({subject:'digital',items:[payload(a).items[0],{...payload(a).items[0],questionId:'another'}]}),/单独评阅/);
});
test('附件-only真实完整卷作答进入待评，首次评分恢复及锁定',()=>{
 const paper=fullExamPapers.digital[0],a=enableAIGrading(startExam('digital',paper,1000,'attachment-test')),item=a.questions.find(x=>x.type==='short'&&!x.judge&&!x.coding);
 assert.ok(item);const answer=makeWrittenAnswer('',[meta('草稿.tex',Buffer.from('X=Y'))]);
 assert.ok(saveExamAnswer(a,item.id,answer,1001));submitExam(a,1002);assert.ok(pendingAIQuestions(a).some(x=>x.id===item.id));
 const rub=item.rubric?.length?item.rubric:['依据题目要求和参考答案，核对核心思路、结论和必要过程'];
 const receipt={version:1,grader:'codex',questionId:item.id,revision:item.revision??1,answer:structuredClone(answer),points:item.points,language:'c',score:item.points,feedback:'作答正确。',criteria:rub.map((_,index)=>({index,verdict:'met',comment:'已满足。'})),method:'written-attachment'};
 assert.ok(applyAIReview(a,receipt));assert.equal(settleExam(a).total,item.points);assert.equal(saveExamAnswer(a,item.id,'changed'),false);
 const backup={version:2,practice:{},attempts:[a],tests:[]},empty={version:2,practice:{},attempts:[],tests:[]};
 assert.deepEqual(mergeBackup(empty,JSON.parse(JSON.stringify(backup))).attempts,JSON.parse(JSON.stringify([a])));
});
test('实际解析图片、PDF、DOCX（表格/数学公式/内嵌图）、TeX与普通文本；不执行文件内容',async t=>{
 const dir=await temporary(t);
 try{execFileSync('python',['-c','import PIL,pymupdf,docx,defusedxml'],{windowsHide:true,stdio:'ignore'});}catch{t.skip('当前系统没有附件解析测试所需的Python库');return;}
 const py=[
  'from PIL import Image,ImageDraw',
  'from docx import Document',
  'from docx.oxml import parse_xml',
  'import pymupdf',
  'im=Image.new("RGB",(500,250),"white")',
  'ImageDraw.Draw(im).text((30,30),"x=2",fill="black")',
  'im.save("answer.png")',
  'pdf=pymupdf.open()',
  'page=pdf.new_page()',
  'page.insert_text((60,70),"PDF ANSWER 15")',
  'pdf.save("answer.pdf")',
  'doc=Document()',
  'p=doc.add_paragraph("Word: x=2")',
  'p._p.append(parse_xml(\'<m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:f><m:num><m:r><m:t>1</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath>\'))',
  'table=doc.add_table(rows=1,cols=2)',
  'table.cell(0,0).text="A";table.cell(0,1).text="B"',
  'doc.add_picture("answer.png")',
  'doc.save("answer.docx")',
 ].join('\n');
 execFileSync('python',['-c',py],{cwd:dir,windowsHide:true});
 const files=[];for(const n of ['answer.png','answer.pdf','answer.docx'])files.push(withData(n,await readFile(path.join(dir,n))));
 files.push(withData('答案.tex',Buffer.from('\\frac{3}{4}\\input{not-read.tex}')),withData('答案.txt',Buffer.from('中文答案')));
 const res=await prepareCodexAttachments(dir,files);
 assert.equal(res.images.length,3);assert.match(res.files[0].content,/随附图片 1/);assert.match(res.files[1].content,/第1页/);
 assert.match(res.files[2].content,/Word: x=2/);assert.match(res.files[2].content,/A \| B/);assert.ok(res.files[2].content.includes('\\frac{1}{2}'));assert.match(res.files[2].content,/随附图片 3/);
 assert.ok(res.files[3].content.includes('\\input{not-read.tex}'));assert.equal(res.files[4].content,'中文答案');
 assert.throws(()=>validateCodexAttachments([{...files[0],data:files[1].data}]),/附件格式|校验/);
});
