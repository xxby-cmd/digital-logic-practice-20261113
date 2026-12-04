import {readingTermData} from './reading-term-data.js';
import {questionTermCandidates} from './term-candidates.js';

const courses=new Map();

function courseState(subject,data,known){
 const signature=JSON.stringify(Object.keys(known).filter(key=>key.startsWith(subject+':')&&known[key]).sort());
 let state=courses.get(subject);
 if(state?.data===data&&state.signature===signature)return state;
 state={data,signature,chapters:state?.data===data?state.chapters:new Map(),usage:new Map(data.ids.map((id,i)=>[id,data.usage[i]])),selected:new Map()};
 courses.set(subject,state);
 return state;
}

function isKnown(subject,entry,known){
 return [entry.id,...(entry.knownIds||[])].some(id=>known[subject+':'+id]);
}

// Default slots are reserved across the entire course at build time. Changes
// for visible questions use only the remaining capacity, including both
// language variants. A legacy or unavailable slot can use the original planner.
export function preparedTermNotes(subject,q,known={},data=readingTermData[subject]){
 if(!data)return null;
 const chapter=String(q.chapter??'exam'),raw=data.chapters[chapter];
 if(!raw)return null;
 const state=courseState(subject,data,known);
 if(!state.chapters.has(chapter))state.chapters.set(chapter,JSON.parse(raw));
 const rows=state.chapters.get(chapter),id=q.sourceId||q.id,slot=q.readingLanguage==='java'?id+'@java':id,row=rows[slot];
 if(!row)return null;
 const signature=JSON.stringify([q.revision??1,q.stem,q.options,q.readingLanguage]);
 const previous=state.selected.get(slot);
 if(previous?.signature===signature)return previous.entries;
 const reserved=previous?.entries.map(entry=>entry.id)||row.map(i=>data.ids[i]);
 const candidates=questionTermCandidates(subject,q,known),eligible=new Map(candidates.map(c=>[c.entry.id,c.entry]));
 const baseline=row.map(i=>eligible.get(data.ids[i]));
 const remaining=id=>(state.usage.get(id)||0)-reserved.filter(value=>value===id).length;
 const available=entry=>remaining(entry.id)<data.limit;
 const entries=baseline.every(entry=>entry&&!isKnown(subject,entry,known)&&available(entry))?baseline:candidates.map(c=>c.entry).filter(available).slice(0,2);
 if(entries.length!==2)return null;
 for(const id of reserved)state.usage.set(id,(state.usage.get(id)||0)-1);
 for(const entry of entries)state.usage.set(entry.id,(state.usage.get(entry.id)||0)+1);
 state.selected.set(slot,{signature,entries});
 return entries;
}
