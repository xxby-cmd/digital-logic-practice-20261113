// Written answers remain plain strings unless an actual uploaded attachment is present.
export const MAX_ANSWER_FILES=6;
export const MAX_ANSWER_FILE_BYTES=8*1024*1024;
export const MAX_ANSWER_BYTES=24*1024*1024;
export const attachmentExtensions=['png','jpg','jpeg','webp','bmp','tif','tiff','pdf','docx','tex','txt','md','csv'];
export function answerFileExtension(name){return typeof name==='string'?(name.match(/\.([a-z0-9]+)$/i)?.[1]||'').toLowerCase():'';}
export function validAttachmentName(name){return typeof name==='string'&&name.length>0&&name.length<=180&&!/[\\/\x00-\x1f\x7f]/.test(name)&&attachmentExtensions.includes(answerFileExtension(name));}
export function validAttachment(file){return !!file&&typeof file==='object'&&!Array.isArray(file)&&Object.keys(file).length===3&&/^[0-9a-f]{64}$/.test(file.id||'')&&validAttachmentName(file.name)&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=MAX_ANSWER_FILE_BYTES;}
export function validAttachmentList(files){return Array.isArray(files)&&files.length<=MAX_ANSWER_FILES&&files.every(validAttachment)&&new Set(files.map(f=>f.id)).size===files.length&&files.reduce((n,f)=>n+f.size,0)<=MAX_ANSWER_BYTES;}
export function isWrittenAnswer(value){return !!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===2&&typeof value.text==='string'&&value.text.length<=32768&&validAttachmentList(value.attachments)&&value.attachments.length>0;}
export function writtenText(answer){return typeof answer==='string'?answer:isWrittenAnswer(answer)?answer.text:'';}
export function writtenAttachments(answer){return isWrittenAnswer(answer)?answer.attachments:[];}
export function makeWrittenAnswer(text,files=[]){if(!validAttachmentList(files))throw Error('附件格式或数量不符合要求。');return files.length?{text:String(text??''),attachments:files.map(({id,name,size})=>({id,name,size}))}:String(text??'');}
export function sameSubmittedAnswer(a,b){if(typeof a==='string'||typeof b==='string')return a===b;return isWrittenAnswer(a)&&isWrittenAnswer(b)&&a.text===b.text&&a.attachments.length===b.attachments.length&&a.attachments.every((f,i)=>f.id===b.attachments[i].id&&f.name===b.attachments[i].name&&f.size===b.attachments[i].size);}
export function isWrittenAttachmentQuestion(q){return q?.type==='short'&&!q.judge&&q.coding!==true&&!['编程题','程序填空','程序填空题'].includes(q.section);}

let attachmentEndpointCache;
// Only probe when the user actually uploads, previews or submits an attachment.
export async function attachmentApiBase(){
 const local=location.protocol==='file:',port=Number(location.port||4174),primary=local?'http://127.0.0.1:4174':'',secondary='http://127.0.0.1:'+(port+1);
 const cacheKey=(local?'file':location.origin)+'|'+port;
 if(attachmentEndpointCache?.key===cacheKey&&Date.now()-attachmentEndpointCache.time<60000)return attachmentEndpointCache.base;
 for(const base of [primary,secondary])try{const r=await fetch(base+'/api/answer-attachment?capabilities=1',{signal:AbortSignal.timeout(4000)});if(r.ok&&(await r.json()).attachmentVersion===1){attachmentEndpointCache={key:cacheKey,time:Date.now(),base};return base;}}catch{}
 throw Error('附件服务尚未连接，作答已保留，请从本机练习室打开后重试。');
}
