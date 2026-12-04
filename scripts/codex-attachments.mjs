import {writeFile,access,readdir} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {MAX_ANSWER_BYTES,MAX_ANSWER_FILES,validAttachment} from '../written-answer.js';
import {checkFileSignature} from './answer-attachments.mjs';
const execute=promisify(execFile);
const parser=fileURLToPath(new URL('./parse-answer-attachments.py',import.meta.url));
export const maxAttachmentWorkerBody=Math.ceil(MAX_ANSWER_BYTES*4/3)+1024*1024;
export function validateCodexAttachments(value=[]){
 if(!Array.isArray(value)||value.length>MAX_ANSWER_FILES)throw Error('附件数量超过限制。');
 let total=0;const ids=new Set();
 return value.map(f=>{
  if(!f||typeof f!=='object'||Object.keys(f).length!==4)throw Error('附件格式无效。');
  const meta={id:f.id,name:f.name,size:f.size};if(!validAttachment(meta)||ids.has(meta.id)||typeof f.data!=='string'||f.data.length!==Math.ceil(meta.size/3)*4)throw Error('附件格式无效。');
  ids.add(meta.id);total+=meta.size;if(total>MAX_ANSWER_BYTES)throw Error('附件总大小超过限制。');
  const bytes=Buffer.from(f.data,'base64');
  if(bytes.length!==meta.size||bytes.toString('base64')!==f.data||createHash('sha256').update(bytes).digest('hex')!==meta.id||!checkFileSignature(meta.name,bytes))throw Error('附件内容校验失败。');
  return {...meta,bytes};
 });
}
async function pythonCandidates(){
 if(process.env.PRACTICE_ATTACHMENT_PYTHON)return [process.env.PRACTICE_ATTACHMENT_PYTHON];
 const out=['python'];
 if(process.env.LOCALAPPDATA){
  const base=path.join(process.env.LOCALAPPDATA,'Programs','Python');
  try{for(const folder of (await readdir(base)).filter(x=>/^Python\d+$/.test(x)).sort().reverse()){const candidate=path.join(base,folder,'python.exe');await access(candidate);out.push(candidate);}}catch{}
 }
 if(process.env.JUDGE_PYTHON)out.push(process.env.JUDGE_PYTHON);
 return [...new Set(out)];
}
export async function prepareCodexAttachments(cwd,files){
 const decoded=validateCodexAttachments(files);
 if(!decoded.length)return {files:[],images:[]};
 const manifest=[];
 for(const [i,f] of decoded.entries()){const name='answer-input-'+(i+1)+'.bin';await writeFile(path.join(cwd,name),f.bytes,{flag:'wx'});manifest.push({name:f.name,file:name});}
 await writeFile(path.join(cwd,'attachments.json'),JSON.stringify(manifest),{flag:'wx'});
 let result,lastError;
 for(const python of await pythonCandidates()){
  try{const {stdout}=await execute(python,[parser],{cwd,windowsHide:true,timeout:35000,maxBuffer:1024*1024,encoding:'utf8'});result=JSON.parse(stdout);if(result.error&&result.error.includes('缺少附件解析库')){lastError=result.error;continue;}break;}
  catch(e){lastError='附件解析暂不可用，请检查本机 Python 解析环境后重试。';if(e.killed||e.signal)throw Error('附件解析超时，请缩小文件或按题拆分。');}
 }
 if(!result||result.error)throw Error('附件解析失败：'+(result?.error||lastError||'暂不可用，请重试。'));
 if(!Array.isArray(result.files)||result.files.length!==decoded.length||!Array.isArray(result.images)||result.images.length>12||result.images.some(n=>!/^answer-image-\d\d\.png$/.test(n)))throw Error('附件解析结果不完整，请重试。');
 for(const [i,f]of result.files.entries())if(f.name!==decoded[i].name||typeof f.content!=='string'||!f.content.trim())throw Error('附件解析结果不完整，请重试。');
 const images=result.images.map(n=>path.join(cwd,n));for(const image of images)await access(image);
 return {files:result.files,images};
}
