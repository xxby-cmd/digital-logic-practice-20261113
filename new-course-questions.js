import {makeQuestions} from './question-factory.js';

const sections={S:'选择题',J:'判断题',F:'填空题',R:'分析题',D:'综合应用题',M:'计算题'};

function reorderOptions(q,key){
 let seed=2166136261;
 for(const char of key)seed=Math.imul(seed^char.charCodeAt(0),16777619);
 const order=q.options.map((_,i)=>i);
 for(let i=order.length-1;i>0;i--){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
  const j=(seed>>>0)%(i+1);
  [order[i],order[j]]=[order[j],order[i]];
 }
 return {...q,options:order.map(i=>q.options[i]),answer:order.indexOf(q.answer)};
}

export function courseFromRows(subject,units,prefix='P1'){
 const chapters=units.map(([id,name])=>({id,name}));
 const questions=units.flatMap(([id,,rows])=>Object.entries(rows).flatMap(([kind,items])=>
  makeQuestions(subject,id,sections[kind],prefix,items).map(q=>kind==='S'?reorderOptions(q,q.id):q)));
 return {chapters,questions};
}

export function examFromRows(groups){
 return groups.flatMap(([section,points,items])=>items.map(([stem,a,b,c],i)=>{
  const base={stem,section,points:Array.isArray(points)?points[i]:points};
  if(section==='选择题')return reorderOptions({...base,type:'single',options:a,answer:b,explanation:c},stem);
  if(section==='判断题')return {...base,type:'single',options:['正确','错误'],answer:a?0:1,explanation:b};
  if(section==='填空题'){
   const accepted=[a].flat();
   return {...base,type:'fill',answers:[accepted.map(String)],formats:[accepted.some(value=>typeof value==='number')?'number':'text'],explanation:b};
  }
  return {...base,type:'short',model:a,rubric:b};
 }));
}
