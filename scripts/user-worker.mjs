import https from 'node:https';
import {timingSafeEqual} from 'node:crypto';
import {access,readFile} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runCodexText} from './codex-text.mjs';
import {validateCodexAttachments,maxAttachmentWorkerBody} from './codex-attachments.mjs';
import {handleRun} from './run-api.mjs';
import {createExplanationBridge} from './explain-api.mjs';
import {createReviewHandler} from './ai-grading.mjs';
import {readUserWorkerConfig,readWorkerJson} from './user-worker-client.mjs';

const execute=promisify(execFile);
const noninteractive='仅本机服务可以使用这个入口。';

async function resolveCodexExecutable(){
 if(process.env.CODEX_BINARY){
  try{await access(process.env.CODEX_BINARY);return process.env.CODEX_BINARY;}catch{}
 }
 const shell=path.join(process.env.SystemRoot||'C:/Windows','System32/WindowsPowerShell/v1.0/powershell.exe');
 const locate=`[Console]::OutputEncoding=[Text.Encoding]::UTF8
$app=Get-AppxPackage -Name 'OpenAI.Codex' -ErrorAction SilentlyContinue | Select-Object -First 1
if($app){$exe=Join-Path $app.InstallLocation 'app/resources/codex.exe';if(Test-Path -LiteralPath $exe){$exe;return}}
(Get-Command codex.exe -ErrorAction SilentlyContinue).Source`;
 const {stdout}=await execute(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',locate],{windowsHide:true,timeout:8000});
 return stdout.trim();
}

async function generate(prompt,options){
 const binary=await resolveCodexExecutable();
 if(!binary)throw Error('请在当前 Windows 账户打开 Codex 并登录，再重试。');
 return runCodexText(prompt,{...options,binary});
}

export function createUserWorker({certificate,key,token},runText=generate){
 const auth=Buffer.from('Bearer '+token);
 return https.createServer({cert:certificate,key,minVersion:'TLSv1.2'},async(req,res)=>{
  const reply=(status,data)=>{if(!res.destroyed){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));}};
  const received=Buffer.from(req.headers.authorization||'');
  if(received.length!==auth.length||!timingSafeEqual(received,auth))return reply(403,{message:noninteractive});
  if(req.method!=='POST'||req.headers['content-type']!=='application/json')return reply(400,{message:'请求格式不正确。'});
  if(['/api/run','/api/test','/api/judge'].includes(req.url))return handleRun(req,res,4174,{javaOnly:true});
  if(req.url!=='/codex')return reply(404,{message:'没有这个功能。'});

  let input;
  try{input=await readWorkerJson(req,maxAttachmentWorkerBody);}catch{return reply(400,{message:'请求格式不正确。'});}
  const {prompt,timeoutMs,instructions,model,effort,format,attachmentFiles=[]}=input||{};
  try{validateCodexAttachments(attachmentFiles);if(attachmentFiles.length&&format!=="review")throw Error("format");}catch{return reply(400,{message:"附件格式不符合要求。"});}
  if(typeof prompt!=='string'||!prompt||Buffer.byteLength(prompt)>512*1024||typeof instructions!=='string'||instructions.length>3000||
     !Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>180000||typeof model!=='string'||!(/^[\w.-]{1,100}$/).test(model)||
     !['minimal','low','medium','high','xhigh','max','ultra'].includes(effort)||(format!==undefined&&format!=='review'))return reply(400,{message:'请求格式不正确。'});
  const controller=new AbortController();
  res.once('close',()=>{if(!res.writableEnded)controller.abort();});
  if(res.destroyed)return;
  try{
   const answer=await runText(prompt,{timeoutMs,instructions,model,effort,format,attachmentFiles,signal:controller.signal});
   reply(200,{answer});
  }catch(error){reply(503,{message:error.message||'Codex 暂不可用，请稍后重试。'});}
 });
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const file=process.argv[2];
 const config=await readUserWorkerConfig(file);
 const key=await readFile(path.join(path.dirname(file),'private','key.pem'));
 process.env.JUDGE_PYTHON=config.python;
 delete process.env.PRACTICE_USER_WORKER_CONFIG;
 createUserWorker({...config,key}).listen(config.port,'127.0.0.1');
 // Reuse the existing 4175 explanation bridge during a rolling upgrade of the
 // Windows service; after the main listener supports this API, no bridge is needed.
 let mainSupportsAttachments=false;
 try{const r=await fetch('http://127.0.0.1:4174/api/answer-attachment?capabilities=1',{signal:AbortSignal.timeout(2500)});mainSupportsAttachments=r.ok&&(await r.json()).attachmentVersion===1;}catch{}
 if(!mainSupportsAttachments){const bridge=createExplanationBridge(4174,{review:createReviewHandler({runText:generate})});bridge.on('error',()=>{});bridge.listen(4175,'127.0.0.1');}
}
