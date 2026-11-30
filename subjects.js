import {getCourse} from './course-banks.js';
import {getPracticeCourse} from './practice-library.js';
export const subjects=[
 {id:'network',name:'计算机网络',en:'COMPUTER NETWORKS',icon:'network',description:'从分层体系到协议分析，理解网络如何工作。',topics:['网络体系结构','数据链路层','网络层与传输层'],ready:true,needs:['教材封面与目录','当前授课范围','代表性习题与答案']},
 {id:'structures',name:'数据结构',en:'DATA STRUCTURES',icon:'structure',description:'从数据组织到算法过程，把分析落到每一步。',topics:['线性结构','树与图','查找与排序'],ready:true,needs:['教材封面与目录','使用的编程语言','PTA样题或作业题及答案']},
 {id:'digital',name:'数电设计',en:'DIGITAL LOGIC DESIGN',icon:'circuit',description:'从数制编码到时序与脉冲电路，按教材章节练习。',topics:['逻辑代数','组合与时序电路','脉冲产生'],ready:true,needs:[]},
 {id:'physics',name:'大学物理 B2',en:'COLLEGE PHYSICS B2',icon:'physics',description:'从振动与波、波动光学到相对论和量子物理。',topics:['振动与波','波动光学','近代物理'],ready:true,needs:[]},
 {id:'programming',name:'程序设计基础 C',en:'C PROGRAMMING',icon:'structure',description:'阅读、补全与分析程序，练习把思路落实为代码。',topics:['数组','指针','程序分析'],ready:true,needs:[]},
 {id:'software',name:'软件工程',en:'SOFTWARE ENGINEERING',icon:'structure',description:'分析需求、设计系统和测试用例，判断项目中的工程取舍。',topics:['需求分析','系统设计','测试与维护'],ready:true,needs:[]},
 {id:'probability',name:'概率论与数理统计',en:'PROBABILITY AND STATISTICS',icon:'structure',description:'练习概率计算、分布分析和统计推断。',topics:['事件与分布','抽样','估计与检验'],ready:true,needs:[]},
 {id:'database',name:'数据库原理',en:'DATABASE SYSTEMS',icon:'structure',description:'练习关系模型、SQL 查询和事务分析。',topics:['关系代数','SQL','规范化与事务'],ready:true,needs:[]},
 {id:'physics-b1',name:'大学物理 B1',en:'COLLEGE PHYSICS B1',icon:'physics',description:'练习质点与刚体力学、静电场、稳恒磁场和电磁感应。',topics:['力学','静电场','磁场与电磁感应'],ready:true,needs:[]},
 {id:'engineering-economy',name:'工程经济学',en:'ENGINEERING ECONOMY',icon:'structure',description:'按泛雅课程章节练习 Excel 建模、资金等值和项目评价。',topics:['现金流','资金等值','方案评价'],ready:true,needs:[]},
 {id:'ai-intro',name:'人工智能导论',en:'INTRODUCTION TO AI',icon:'structure',description:'按教材章节练习搜索、机器学习及人工智能应用。',topics:['搜索','机器学习','神经网络'],ready:true,needs:[]},
 {id:'xi-theory',name:'习近平新时代中国特色社会主义思想概论',en:'INTRODUCTION TO XI JINPING THOUGHT',icon:'structure',description:'按统编教材章节练习概念辨析和材料分析。',topics:['基本概念','章节辨析','材料分析'],ready:true,needs:[]}
];
export function resolveRoute(hash,bank){
 let path;try{path=decodeURIComponent(hash.replace(/^#/,''));}catch{return {subject:null,question:null};}
 if(!path||path==='/'||path==='/subjects')return {subject:null,question:null};
 const parts=path.split('/').filter(Boolean);
 let subject='digital',rest=parts;
 if(parts[0]==='subjects'){
  subject=parts[1];
  if(!subjects.some(s=>s.id===subject))return {subject:null,question:null};
  rest=parts.slice(2);
  if(!rest.length)return {subject,view:'practice',chapter:getCourse(subject).chapters[0]?.id??1,question:null};
 }
 if(rest[0]==='chapter'&&rest[2]==='question'){
  const q=(bank||getPracticeCourse(subject).questions).find(q=>(q.id===rest[3]&&(String(q.chapter)===rest[1]||(q.legacyChapters||[]).some(c=>String(c)===rest[1])))||((q.legacyIds||[]).includes(rest[3])&&(q.legacyChapters||[]).some(c=>String(c)===rest[1])));
  if(q)return {subject,view:'practice',chapter:q.chapter,question:q.id};
 }
 if(['practice','wrong','favorites','records'].includes(rest[0])&&rest[1]==='chapter'){const c=getPracticeCourse(subject).chapters.find(c=>String(c.id)===rest[2]);if(c)return {subject,view:rest[0],chapter:c.id,question:null};}
 return {subject:null,question:null};
}
export function routeFor(state){
 if(!state.subject)return '/subjects';
 const prefix=`/subjects/${state.subject}`;
 if(!getCourse(state.subject).questions.length)return prefix;
 return state.question?`${prefix}/chapter/${state.chapter}/question/${state.question}`:`${prefix}/${state.view}/chapter/${state.chapter}`;
}
