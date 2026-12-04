import {mkdir,copyFile,readFile,writeFile} from 'node:fs/promises';
import {auditReadingTerms} from './audit-reading-terms.mjs';
import {practiceQuestionAtRevision,practiceQuestionRevisions} from '../bank-revisions.js';
import {reviseQuestionLanguage} from '../question-language.js';
import {getPracticeCourse} from '../practice-library.js';
import {subjects} from '../subjects.js';
import {readLocalReferenceRevisions,readLocalReferenceWording} from './local-reference-revisions.mjs';
import {fullExamPapers} from '../full-exams.js';
import {examPapers} from '../exam-bank.js';
import {isProgrammingQuestion,codeTaskGuide} from '../code-editor.js';
import {hasJudgeContract} from '../coding-catalog.js';
import {judgeContract} from './judge-contracts.mjs';
import {publicCodeCases} from './public-code-cases.mjs';
await mkdir('dist',{recursive:true});
const modules=["bank-revisions.js","bank.js","question-factory.js","new-course-questions.js","bank-physics.js","bank-software.js","course-banks.js","fill-answer-formats.js","grading.js","study-progress.js","ai-grading.js","progress.js","diagrams.js","sessions.js","exam-bank.js","bank-c-expressions.js","c-expressions-guides.js","bank-c-control.js","c-control-guides.js","bank-c-functions.js","c-functions-guides.js","bank-c-pointers.js","c-pointers-guides.js","bank-c-records.js","c-records-guides.js","bank-c-preprocessor.js","c-preprocessor-guides.js","bank-c-introduction.js","bank-c-basics.js","c-basics-guides.js","bank-c-files.js","c-file-availability.js","c-files-guides.js","ds-linear-task-guides.js","ds-string-task-guides.js","ds-array-task-guides.js","ds-intro-task-guides.js","ds-graph-task-guides.js","ds-tree-task-guides.js","ds-sort-task-guides.js","ds-search-task-guides.js","ds-analysis-task-guides.js","ds-string-quality-task-guides.js","ds-array-quality-task-guides.js","ds-coding-task-guides.js","java-algorithm-task-guides.js","java-task-guides.js","java-reading.js","java-coding-catalog.js","legacy-coding.js","coding-catalog.js","new-course-exams.js","full-exams.js","practice-extra.js","expanded-practice.js","reference-bank.js","bank-wave-02.js","bank-wave-03.js","bank-wave-04.js","bank-wave-05.js","bank-wave-06.js","bank-wave-07.js","bank-wave-08.js","bank-network-control.js","bank-network-wireless.js","bank-network-dataplane.js","bank-network-security.js","bank-network-multimedia.js","study-priorities.js","question-language.js","practice-library.js","subjects.js","chapter-tests.js","practice-types.js","chapter-practice.js","room-progress.js","coding-task-guides.js","code-editor.js","workbench-ui.js","selection-explainer.js","term-notes.js","term-glossary.js","new-course-terms.js","term-candidates.js","term-planner.js","term-help.js","app.js"];
const overrides={};
modules.splice(modules.indexOf('grading.js'),0,'written-answer.js');
modules.splice(modules.indexOf('app.js'),0,'written-editor.js');
modules.splice(modules.indexOf('bank-software.js'),0,'bank-software-chapter-practice.js');
modules.splice(modules.indexOf('course-banks.js'),0,'bank-probability.js','bank-database.js','bank-physics-b1.js');
modules.splice(modules.indexOf('course-banks.js'),0,'bank-engineering-practice.js','bank-engineering-economy.js','bank-ai-intro-practice.js','bank-ai-intro.js','bank-xi-theory-practice.js','bank-xi-theory.js');
modules.splice(modules.indexOf('full-exams.js'),0,'exam-probability.js','exam-database.js','exam-physics-b1.js');
modules.splice(modules.indexOf('term-candidates.js'),0,'intake-term-notes.js');
modules.splice(modules.indexOf('term-help.js'),0,'reading-term-data.js','reading-term-loader.js');
modules.splice(modules.indexOf('full-exams.js'),0,'choice-option-revisions.js');
modules.splice(modules.indexOf('practice-library.js'),0,'intake-practice.js','bank-c-tail-practice.js','bank-physics-chapter-practice.js','bank-physics-wave-interference.js','bank-physics-diffraction.js','bank-physics-polarization.js','bank-physics-relativity.js','bank-physics-quantum.js');
let localReferences={};
let localReferenceRevisions={};
let localQuestionWording={};
if(process.argv.includes('--local')){
 const input=JSON.parse(await readFile('../学习资料/外校题库参考/已接入题目.json','utf8'));
 const revisions=await readLocalReferenceRevisions(),raw=new Map(Object.values(input).flat().map(q=>[q.id,q]));
 const originals=new Set(subjects.flatMap(({id})=>getPracticeCourse(id).questions.map(q=>q.id)));
 if(raw.size!==Object.values(input).flat().length||[...raw.keys()].some(id=>originals.has(id)))throw Error('本地参考题题号重复或与原创题冲突。');
 for(const [id,versions]of Object.entries(revisions)){
  if(!raw.has(id)||Object.hasOwn(practiceQuestionRevisions,id))throw Error('本地参考题修订题号无效或与原创题冲突。');
  const base=reviseQuestionLanguage(raw.get(id));
  if(Object.keys(versions).some(v=>Number(v)<=(base.revision??1)))throw Error('本地参考题修订必须保留原始版本。');
 }
 localReferences=input;localReferenceRevisions=revisions;
 localQuestionWording=await readLocalReferenceWording();
 for(const [id,[revision,,options]]of Object.entries(localQuestionWording)){
  if(!raw.has(id))throw Error('本地参考题措辞找不到题号 '+id);
  const q=practiceQuestionAtRevision(reviseQuestionLanguage(raw.get(id)),revision,revisions[id]);
  if((q.revision??1)!==revision||(options&&(options.length!==q.options?.length||new Set(options).size!==options.length)))
   throw Error('本地参考题措辞与题目版本或选项不一致 '+id);
 }
 overrides['reference-bank.js']=`export const referenceQuestions=${JSON.stringify(input)};\nexport const localQuestionWording=${JSON.stringify(localQuestionWording)};`.replaceAll('<','\\u003c');
 if(Object.keys(revisions).length){
  const source=await readFile('bank-revisions.js','utf8'),start=source.indexOf('export const practiceQuestionRevisions='),end=source.indexOf('\nexport function practiceQuestionAtRevision',start);
  if(start<0||end<start)throw Error('题目版本入口暂不可读。');
  overrides['bank-revisions.js']=source.slice(0,start)+'export const practiceQuestionRevisions='+JSON.stringify({...practiceQuestionRevisions,...revisions})+';'+source.slice(end);
 }
}
const compiledPlans={};
auditReadingTerms(localReferences,{referenceRevisions:localReferenceRevisions,localQuestionWording,compiledPlans});
overrides['reading-term-data.js']='export const readingTermData='+JSON.stringify(compiledPlans).replaceAll('<','\\u003c')+';\n';
modules.splice(modules.indexOf('code-editor.js'),0,'coding-samples.js');
const samples={};
for(const {id} of subjects){
 const papers=[...(fullExamPapers[id]||[]),...(examPapers[id]||[])];
 const questions=[...getPracticeCourse(id).questions,...(localReferences[id]||[]),...papers.flatMap(paper=>paper.questions)];
 for(const question of questions.filter(q=>isProgrammingQuestion(q)||['编程题','程序填空','程序填空题'].includes(q.section))){
  const languages=codeTaskGuide(question,'java')?['c','java']:['c'];
  for(const language of languages){
   const contract=judgeContract(question.id,language);
   if(!contract||!hasJudgeContract(question.id,question.revision,language))
    throw Error('编程题缺少可用判题配置：'+question.id+' ('+language+')');
   const tests=(contract.variants||[contract]).reduce((count,test)=>count+(test.groups?.length||1),0);
   if(tests<3)throw Error('编程题缺少隐藏测试：'+question.id+' ('+language+')');
   const cases=publicCodeCases(question.id,language);
   if(cases.length!==2)throw Error('公开样例不足：'+question.id+' ('+language+')');
   if(JSON.stringify([cases[0].input,cases[0].inputFiles])===JSON.stringify([cases[1].input,cases[1].inputFiles]))
    throw Error('公开样例输入重复：'+question.id+' ('+language+')');
   samples[language+':'+question.id]=cases.map(({kind,input,output,inputFiles,outputFiles})=>({kind,input,output,inputFiles,outputFiles}));
  }
 }
}
overrides['coding-samples.js']='export const codingSamples='+JSON.stringify(samples).replaceAll('<','\\u003c')+';\n';
for(const file of ['index.html','styles.css','reading-ui.css','favicon.svg',...modules]) await copyFile(file,`dist/${file}`);
for(const [file,source]of Object.entries(overrides))await writeFile(`dist/${file}`,source);
// 同一份实现打包为独立HTML，网络受限时也可双击打开，无需服务器。
const css=await readFile('styles.css','utf8')+'\n'+await readFile('reading-ui.css','utf8');
let bundle='const bundledModules={};\n';
for(const file of modules){
 const original=overrides[file]??await readFile(file,'utf8');
 const exported=[...original.matchAll(/\bexport (?:const|(?:async\s+)?function)\s+(\w+)/g)].map(m=>m[1]);
 const source=original.replace(/^import \{([^}]+)\} from ['"]\.\/([^'"]+)['"];\r?\n/gm,(_,names,module)=>`const {${names.replace(/\s+as\s+/g,':')}}=bundledModules[${JSON.stringify(module)}];\n`).replace(/\bexport (?=(const|function|async\s+function)\b)/g,'');
 bundle+=`bundledModules[${JSON.stringify(file)}]=(()=>{\n${source}\nreturn {${exported.join(',')}};\n})();\n`;
}
let html=await readFile('index.html','utf8');
html=html.replace('href="./favicon.svg"',`href="data:image/svg+xml,${encodeURIComponent(await readFile('favicon.svg','utf8'))}"`);
html=html.replace('<link rel="stylesheet" href="./reading-ui.css">','');
html=html.replace('<link rel="stylesheet" href="./styles.css">',()=>`<style>${css}</style>`).replace('<script type="module" src="./app.js"></script>',()=>`<script>(()=>{\n${bundle}\n})();</script>`);
await writeFile('dist/index.html',html);
console.log('网站已构建到 dist');
