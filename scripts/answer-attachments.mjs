import {createHash,randomUUID} from 'node:crypto';
import {mkdir,writeFile,link,unlink,readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {validAttachmentName,validAttachment,MAX_ANSWER_FILE_BYTES,answerFileExtension} from '../written-answer.js';
export const answerAttachmentDirectory=path.resolve('../制作记录/AI评阅/个人评阅记录/attachments');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const starts=(bytes,sig)=>bytes.subarray(0,sig.length).equals(Buffer.from(sig));
const validId=id=>typeof id==='string'&&/^[0-9a-f]{64}$/.test(id);
export function checkFileSignature(name,bytes){
 const ext=answerFileExtension(name);
 if(!validAttachmentName(name)||!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>MAX_ANSWER_FILE_BYTES)return false;
 if(ext==='png')return starts(bytes,[137,80,78,71,13,10,26,10]);
 if(['jpg','jpeg'].includes(ext))return starts(bytes,[255,216,255]);
 if(ext==='webp')return starts(bytes,'RIFF')&&bytes.subarray(8,12).toString('ascii')==='WEBP';
 if(ext==='bmp')return starts(bytes,'BM');
 if(['tif','tiff'].includes(ext))return starts(bytes,[73,73,42,0])||starts(bytes,[77,77,0,42]);
 if(ext==='pdf')return starts(bytes,'%PDF-');
 if(ext==='docx')return starts(bytes,[80,75,3,4]);
 return !bytes.includes(0); // text, TeX: read as data, never compile/execute.
}
export async function storeAnswerAttachment(name,bytes,directory=answerAttachmentDirectory){
 if(!checkFileSignature(name,bytes))throw Error('文件内容与所选格式不符，或文件太大。请重新选择。');
 const id=digest(bytes),target=path.join(directory,id+'.bin'),temp=path.join(directory,id+'.'+randomUUID()+'.tmp');
 await mkdir(directory,{recursive:true});
 try{await writeFile(temp,bytes,{flag:'wx'});try{await link(temp,target);}catch(e){if(e.code!=='EEXIST')throw e;}const existing=await readFile(target);if(existing.length!==bytes.length||digest(existing)!==id)throw Error('附件保存校验失败，请重试。');}
 finally{await unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 return {id,name,size:bytes.length};
}
export async function readAnswerAttachment(file,directory=answerAttachmentDirectory){
 if(!validAttachment(file))throw Error('附件记录无效，请重新上传。');
 try{const target=path.join(directory,file.id+'.bin'),info=await stat(target);if(info.size!==file.size||info.size>MAX_ANSWER_FILE_BYTES)throw Error('changed');const bytes=await readFile(target);if(digest(bytes)!==file.id||!checkFileSignature(file.name,bytes))throw Error('changed');return bytes;}
 catch{throw Error('作答附件缺失或已损坏；请保留原答卷并恢复对应附件文件后重试。');}
}
export function createAnswerAttachmentHandler({directory=answerAttachmentDirectory}={}){
 return async(req,res,sitePort=res.socket.localPort)=>{
  const origin=req.headers.origin;
  if(origin&&origin!=='null'&&![`http://127.0.0.1:${sitePort}`,`http://localhost:${sitePort}`].includes(origin)){res.writeHead(403);res.end();return;}
  const headers={'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff',...(origin?{'Access-Control-Allow-Origin':origin}:{})};
  const reply=(status,data)=>{if(!res.destroyed){res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}};
  if(req.method==='OPTIONS'){res.writeHead(204,{...headers,'Access-Control-Allow-Methods':'POST, GET','Access-Control-Allow-Headers':'Content-Type, X-Answer-Filename'});res.end();return;}
  if(req.method==='POST'){
   if(req.headers['content-type']!=='application/octet-stream')return reply(400,{message:'请上传实际作答文件。'});
   let name;try{name=decodeURIComponent(req.headers['x-answer-filename']||'');}catch{return reply(400,{message:'文件名无效。'});}
   if(!validAttachmentName(name)||Number(req.headers['content-length'])>MAX_ANSWER_FILE_BYTES)return reply(400,{message:'文件格式不受支持，或超过 8 MB。'});
   const chunks=[];let size=0;
   try{for await(const chunk of req){size+=chunk.length;if(size>MAX_ANSWER_FILE_BYTES)throw Error('文件超过 8 MB。');chunks.push(chunk);}const attachment=await storeAnswerAttachment(name,Buffer.concat(chunks),directory);return reply(200,{attachment});}
   catch(e){return reply(400,{message:/文件.*(?:不符|过大|超过)|附件保存校验/.test(e.message)?e.message:'附件未能保存，请检查文件后重试。'});}
  }
  if(req.method==='GET'){
   try{const u=new URL(req.url,'http://localhost');if(u.searchParams.get('capabilities')==='1')return reply(200,{attachmentVersion:1});const id=u.searchParams.get('id'),name=u.searchParams.get('name');if(!validId(id)||!validAttachmentName(name))return reply(400,{message:'附件链接无效。'});const info=await stat(path.join(directory,id+'.bin')),file={id,name,size:info.size},data=await readAnswerAttachment(file,directory);
    res.writeHead(200,{...headers,'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(name).replace(/['()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase()),'Content-Length':data.length});res.end(data);
   }catch{return reply(404,{message:'原附件暂不可用，请恢复本机附件。'});}return;
  }
  return reply(405,{message:'该操作不受支持。'});
 };
}
export const handleAnswerAttachment=createAnswerAttachmentHandler();
