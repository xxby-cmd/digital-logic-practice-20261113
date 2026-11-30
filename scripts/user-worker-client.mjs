import {readFile} from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';

export const userWorkerConfigPath=()=>process.env.PRACTICE_USER_WORKER_CONFIG;
export const userWorkerUnavailable='登录 Windows 后会自动启用 Java 和 Codex 功能。当前连接不可用，请稍后重试。';

export async function readUserWorkerConfig(file){
 const config=JSON.parse(await readFile(file,'utf8'));
 if(!Number.isInteger(config.port)||config.port<1||config.port>65535||!(/^[0-9a-f]{64}$/).test(config.token))throw Error('用户工作程序配置无效。');
 return {...config,certificate:await readFile(path.join(path.dirname(file),'certificate.pem'))};
}

export async function readWorkerJson(stream,maximum){
 const chunks=[];let bytes=0;
 for await(const chunk of stream){
  bytes+=chunk.length;
  if(bytes>maximum)throw Error('本地工作程序数据过长。');
  chunks.push(chunk);
 }
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function requestUserWorker(route,input,{timeoutMs=155000,signal}={}){
 if(signal?.aborted)throw Error('本次任务已取消。');
 const body=Buffer.from(JSON.stringify(input));
 const expired=AbortSignal.timeout(timeoutMs);
 const deadline=signal?AbortSignal.any([signal,expired]):expired;
 try {
  const config=await readUserWorkerConfig(userWorkerConfigPath());
  return await new Promise((resolve,reject)=>{
   const request=https.request({hostname:'127.0.0.1',port:config.port,path:route,method:'POST',ca:config.certificate,agent:false,signal:deadline,
    headers:{'Content-Type':'application/json','Content-Length':body.length,Authorization:'Bearer '+config.token}},response=>{
    readWorkerJson(response,1024*1024).then(data=>resolve({status:response.statusCode,data}),reject);
   });
   request.on('error',reject);
   request.end(body);
  });
 } catch {
  if(signal?.aborted)throw Error('本次任务已取消。');
  if(expired.aborted)throw Error('本地工作程序未及时返回，请稍后重试。');
  throw Error(userWorkerUnavailable);
 }
}
