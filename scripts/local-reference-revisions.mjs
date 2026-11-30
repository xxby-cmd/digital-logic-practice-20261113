import {readFile} from 'node:fs/promises';
import path from 'node:path';
const isTextList=value=>Array.isArray(value)&&value.every(part=>typeof part==='string');
function validWalkthrough(value){
 return value&&typeof value.idea==='string'&&isTextList(value.steps)&&
  (value.trap===undefined||typeof value.trap==='string')&&
  (value.result===undefined||typeof value.result==='string')&&
  (value.pitfalls===undefined||isTextList(value.pitfalls));
}
async function optionalLocalObject(file,message){
 let data;
 try{data=JSON.parse(await readFile(file,'utf8'));}catch(error){if(error.code==='ENOENT')return {};throw error;}
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error(message);
 return data;
}
// Reference patches stay beside the private source material, outside the repo.
export async function readLocalReferenceRevisions(directory=path.resolve('../学习资料/外校题库参考')){
 const revisions=await optionalLocalObject(path.join(directory,'已接入修订.json'),'本地参考题修订格式无效。');
 const fields=new Set(['stem','options','answer','answers','formats','explanation','model','rubric','studyLevel','studyWeight','studyEvidence','mechanism','walkthrough']);
 for(const [id,versions]of Object.entries(revisions)){
  if(!id||!versions||typeof versions!=='object'||Array.isArray(versions)||!Object.keys(versions).length)throw Error('本地参考题修订格式无效。');
  for(const [revision,patch]of Object.entries(versions)){
   if(!/^[1-9]\d*$/.test(revision)||!patch||typeof patch!=='object'||Array.isArray(patch)||!Object.keys(patch).length||
    Object.keys(patch).some(key=>!fields.has(key))||Object.hasOwn(patch,'walkthrough')&&!validWalkthrough(patch.walkthrough))throw Error('本地参考题修订格式无效。');
  }
 }
 return revisions;
}

export async function readLocalReferenceWording(directory=path.resolve('../学习资料/外校题库参考')){
 const message='本地参考题措辞调整格式无效。',edits=await optionalLocalObject(path.join(directory,'题面措辞.json'),message);
 for(const [id,edit]of Object.entries(edits)){
  if(!id||!Array.isArray(edit)||edit.length<2||edit.length>3||
   !Number.isInteger(edit[0])||edit[0]<1||typeof edit[1]!=='string'||!edit[1].trim()||
   (edit.length===3&&!isTextList(edit[2])))throw Error(message);
 }
 return edits;
}
