import {MAX_ANSWER_FILES,MAX_ANSWER_FILE_BYTES,MAX_ANSWER_BYTES,attachmentExtensions,answerFileExtension,attachmentApiBase,validAttachmentName,validAttachment,writtenText,writtenAttachments,makeWrittenAnswer} from './written-answer.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const commands={alpha:'α',beta:'β',gamma:'γ',delta:'δ',Delta:'Δ',theta:'θ',lambda:'λ',mu:'μ',pi:'π',rho:'ρ',sigma:'σ',Sigma:'Σ',sqrt:'√',omega:'ω',Omega:'Ω',phi:'φ',epsilon:'ε',times:'×',cdot:'·',div:'÷',le:'≤',leq:'≤',ge:'≥',geq:'≥',neq:'≠',approx:'≈',equiv:'≡',infty:'∞',to:'→',rightarrow:'→',leftarrow:'←',Rightarrow:'⇒',leftrightarrow:'↔',pm:'±',neg:'¬',land:'∧',lor:'∨',oplus:'⊕',otimes:'⊗',sum:'∑',prod:'∏',int:'∫',partial:'∂',nabla:'∇',in:'∈',notin:'∉',cup:'∪',cap:'∩',emptyset:'∅',degree:'°'};
const sup={'0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','n':'ⁿ'};
const sub={'0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','n':'ₙ'};
export function convertFormulaShortcut(value,caret=value.length){
 const left=value.slice(0,caret),after=value.slice(caret);
 if(!left.endsWith(' '))return null;
 const prefix=left.slice(0,-1),boundary=prefix.search(/\S+$/);
 if(boundary<0)return null;
 const token=prefix.slice(boundary);
 let next=token.replace(/\\([A-Za-z]+)$/,(whole,name)=>commands[name]||whole);
 if(next===token)next=token.replace(/(\^|_)([0-9+-]+|n)$/,(whole,kind,chars)=>[...chars].map(c=>(kind==='^'?sup:sub)[c]||c).join(''));
 if(next===token)next=token.replace(/<=>|<=|>=|!=|=>|->|\+\-/g,m=>({'<=':'≤','>=':'≥','!=':'≠','<=>':'⇔','=>':'⇒','->':'→','+-':'±'}[m]));
 if(next===token)return null;
 const replacement=prefix.slice(0,boundary)+next+' ';
 return {value:replacement+after,caret:replacement.length};
}
const common=['≤','≥','≠','≈','×','÷','±','→','⇒','∞','∑','∫','√','Δ','θ','π','Ω','μ','¬','∧','∨','⊕','′','∈','∪','∩','°'];
const templates=[['分式','\\frac{}{}',6],['根式','\\sqrt{}',6],['上标','^{}',2],['下标','_{}',2],['取反上划线','\\overline{}',10],['向量','\\vec{}',5],['括号','()',1]];
// Lightweight, intentionally bounded MathML preview for common LaTeX syntax.
// All user text is escaped; unsupported commands remain literal text.
export function formulaPreview(source){
 const input=String(source??'').slice(0,240).trim().replace(/^\$+|\$+$/g,'');if(!input)return '';
 let i=0,depth=0;
 const token=()=>{if(i>=input.length)return '<mrow></mrow>';if(++depth>10){i=input.length;depth--;return '<mtext>…</mtext>';}
  let html='',c=input[i++];
  if(c==='{'){html='<mrow>'+row('}')+'</mrow>';if(input[i]==='}')i++;}
  else if(c==='\\'){const name=input.slice(i).match(/^[A-Za-z]+/)?.[0]||'';i+=name.length;if(name==='frac')html='<mfrac>'+token()+token()+'</mfrac>';else if(name==='sqrt')html='<msqrt>'+token()+'</msqrt>';else if(['overline','bar','vec'].includes(name))html='<mover accent="true">'+token()+'<mo>'+(name==='vec'?'→':'¯')+'</mo></mover>';else html='<mo>'+esc(commands[name]||'\\'+name)+'</mo>';}
  else if(/[0-9]/.test(c)){let n=c;while(/[0-9.]/.test(input[i]||'')&&i<input.length)n+=input[i++];html='<mn>'+esc(n)+'</mn>';}
  else if(/[A-Za-zα-ωΑ-Ω]/.test(c))html='<mi>'+esc(c)+'</mi>';
  else html='<mo>'+esc(c)+'</mo>';
  depth--;return html;
 };
 const row=end=>{let html='';while(i<input.length&&input[i]!==end){if(input[i]===' '){i++;continue;}let base=token(),s='',u='';while(i<input.length&&['^','_'].includes(input[i])){let op=input[i++];if(op==='^')u=token();else s=token();}html+=s&&u?'<msubsup>'+base+s+u+'</msubsup>':s?'<msub>'+base+s+'</msub>':u?'<msup>'+base+u+'</msup>':base;}return html;};
 return '<math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><mrow>'+row('')+'</mrow></math>';
}
const imageTypes={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',bmp:'image/bmp',tif:'image/tiff',tiff:'image/tiff'};
function attachmentPath(f){return '/api/answer-attachment?id='+encodeURIComponent(f.id)+'&name='+encodeURIComponent(f.name);}
function fileList(files,disabled){return files.map((f,i)=>'<li class="written-file"><span class="written-file-name">'+esc(f.name)+'</span><small>'+Math.max(1,Math.ceil(f.size/1024))+' KB</small><button type="button" class="btn small" data-download-written="'+i+'">原文件</button>'+(['png','jpg','jpeg','webp','bmp'].includes(answerFileExtension(f.name))?'<button type="button" class="btn small" data-preview-written="'+i+'">看图</button>':'')+(disabled?'':'<button type="button" class="btn small" data-remove-written="'+i+'" aria-label="移除 '+esc(f.name)+'">移除</button>')+'</li>').join('');}
export function writtenEditor(q,answer,prefix,disabled=false){
 const files=writtenAttachments(answer),id=esc(prefix)+'-text';
 return '<div class="written-editor" data-written-editor="'+esc(q.id)+'" data-written-files="'+esc(JSON.stringify(files))+'"><label class="answer-label" for="'+id+'">你的作答</label>'+
 (disabled?'':'<p class="written-tip">直接写思路或上传手写稿，都可以一起评阅。输入 x^2 后按空格可转换为 x²。</p>')+
 '<textarea '+(disabled?'disabled ':'')+'id="'+id+'" data-answer="'+esc(q.id)+'" class="written-text" spellcheck="false" placeholder="写出分析、推导或答案；也可以上传手写稿…">\n'+esc(writtenText(answer))+'</textarea>'+
 (disabled?'':'<details class="written-math"><summary>常用公式与符号 <span class="written-math-hint">如 ≤、Σ、分式、根式</span></summary><div class="written-symbols">'+common.map(v=>'<button type="button" class="written-symbol" data-math-symbol="'+esc(v)+'">'+esc(v)+'</button>').join('')+'</div><div class="written-templates">'+templates.map(([label,value,offset])=>'<button type="button" class="btn small" data-math-template="'+esc(value)+'" data-math-offset="'+offset+'">'+label+'</button>').join('')+'</div><label class="written-shortcut"><input type="checkbox" data-math-auto checked> 公式速记（输入后按空格转换）</label><p class="written-tip">例如 \\alpha → α，x^2 → x²，Q_1 → Q₁，a&lt;=b → a≤b；分式可输入 \\frac{a}{b}。</p><div class="written-preview" data-math-preview aria-label="当前行公式预览"></div></details>')+
 '<section class="written-attachments" aria-label="作答附件">'+(disabled?'':'<div class="written-drop" data-written-drop><button type="button" class="btn small written-upload" data-upload-button>上传答案文件</button><input hidden type="file" multiple data-written-upload id="'+esc(prefix)+'-files" accept="'+attachmentExtensions.map(e=>'.'+e).join(',')+'"><span>可拖入文件或粘贴截图 · 图片、PDF、Word、TeX、文本</span></div><p class="written-tip">最多 6 个，每个 8 MB，总计 24 MB；复杂公式和图表建议使用 PDF 或清晰图片。</p>')+'<ul class="written-files" data-written-file-list>'+fileList(files,disabled)+'</ul><p class="written-status" data-written-status role="status"></p></section></div>';
}
export function readWrittenEditor(textarea){const box=textarea?.closest?.('[data-written-editor]');if(!box)return textarea?.value||'';let files;try{files=JSON.parse(box.dataset.writtenFiles||'[]');}catch{files=[];}return makeWrittenAnswer(textarea.value,files);}
async function showAttachmentImage(file){
 const response=await fetch((await attachmentApiBase())+attachmentPath(file),{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('图片暂不可用，请恢复原附件。');
 const objectUrl=URL.createObjectURL(new Blob([await response.arrayBuffer()],{type:imageTypes[answerFileExtension(file.name)]}));
 const dialog=document.createElement('dialog');dialog.className='written-image-dialog';const title=document.createElement('h2');title.textContent=file.name;const image=document.createElement('img');image.alt='作答附件：'+file.name;image.src=objectUrl;const close=document.createElement('button');close.className='btn';close.type='button';close.textContent='关闭';close.onclick=()=>dialog.close();dialog.append(title,image,close);dialog.onclose=()=>{URL.revokeObjectURL(objectUrl);dialog.remove();};document.body.append(dialog);dialog.showModal();
}
async function downloadAttachment(file){const response=await fetch((await attachmentApiBase())+attachmentPath(file),{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('原文件暂不可用，请恢复本机附件。');const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export async function uploadAnswerFile(file){
 if(!validAttachmentName(file.name))throw Error('支持图片、PDF、DOCX、TeX、TXT、MD 和 CSV；旧版 DOC 请另存为 DOCX 或 PDF。');
 if(!file.size||file.size>MAX_ANSWER_FILE_BYTES)throw Error('单个文件须在 8 MB 以内且非空。');
 const response=await fetch((await attachmentApiBase())+'/api/answer-attachment',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Answer-Filename':encodeURIComponent(file.name)},body:file,signal:AbortSignal.timeout(60000)});
 let result;try{result=await response.json();}catch{throw Error('附件服务尚未连接，请从本机练习室打开后重试。');}
 if(!response.ok||!validAttachment(result.attachment))throw Error(result.message||'文件未上传成功，请重试。');
 return result.attachment;
}
let inProgress=0;
export function writtenUploadsPending(){return inProgress>0;}
export function bindWrittenEditors(root,{capture=()=>({}),notify=()=>{},upload=uploadAnswerFile}={}){
 for(const box of root.querySelectorAll('[data-written-editor]')){
  const area=box.querySelector('textarea'),list=box.querySelector('[data-written-file-list]'),status=box.querySelector('[data-written-status]'),input=box.querySelector('[data-written-upload]'),drop=box.querySelector('[data-written-drop]');
  box.addEventListener('click',e=>{const b=e.target.closest?.('[data-preview-written],[data-download-written]');if(!b)return;try{const file=JSON.parse(box.dataset.writtenFiles||'[]')[Number(b.dataset.previewWritten??b.dataset.downloadWritten)];if(file)(b.dataset.previewWritten!==undefined?showAttachmentImage(file):downloadAttachment(file)).catch(error=>status.textContent=error.message||'附件暂不可用。');}catch{status.textContent='附件链接无效。';}});
  if(!area||area.disabled||!input)continue;
  const context=capture(box);let busy=false;box.querySelector('[data-upload-button]')?.addEventListener('click',()=>input.click());
  const files=()=>JSON.parse(box.dataset.writtenFiles||'[]'),setFiles=next=>{box.dataset.writtenFiles=JSON.stringify(next);list.innerHTML=fileList(next,false);area.dispatchEvent(new Event('input',{bubbles:true}));};
  const preview=()=>{const target=box.querySelector('[data-math-preview]');if(!target||!box.querySelector('.written-math')?.open)return;const start=area.selectionStart||0,end=area.selectionEnd||start,selected=area.value.slice(start,end)||area.value.slice(area.value.lastIndexOf('\n',Math.max(0,start-1))+1,area.value.indexOf('\n',start)<0?area.value.length:area.value.indexOf('\n',start));target.innerHTML=formulaPreview(selected);};
  area.addEventListener('input',e=>{if(box.querySelector('[data-math-auto]')?.checked&&!e.isComposing&&e.inputType==='insertText'&&e.data===' '){const converted=convertFormulaShortcut(area.value,area.selectionStart);if(converted){area.value=converted.value;area.setSelectionRange(converted.caret,converted.caret);}}preview();});
  area.addEventListener('keyup',preview);area.addEventListener('click',preview);box.querySelector('.written-math')?.addEventListener('toggle',preview);
  box.addEventListener('click',e=>{const b=e.target.closest?.('button');if(!b)return;if(b.dataset.mathSymbol!==undefined||b.dataset.mathTemplate!==undefined){e.preventDefault();const start=area.selectionStart,end=area.selectionEnd,value=b.dataset.mathSymbol??b.dataset.mathTemplate;area.setRangeText(value,start,end,'end');if(b.dataset.mathOffset!==undefined){const cursor=start+Number(b.dataset.mathOffset);area.setSelectionRange(cursor,cursor);}area.focus();area.dispatchEvent(new Event('input',{bubbles:true}));}
   if(b.dataset.removeWritten!==undefined&&!busy){const next=files();next.splice(Number(b.dataset.removeWritten),1);setFiles(next);status.textContent='已移除本题的附件引用。';}
  });
  const add=async incoming=>{
   if(busy||!incoming.length)return;let next=files(),bytes=next.reduce((n,f)=>n+f.size,0);
   if(next.length+incoming.length>MAX_ANSWER_FILES||bytes+incoming.reduce((n,f)=>n+f.size,0)>MAX_ANSWER_BYTES){status.textContent='附件超过数量或总大小限制，请减少文件。';return;}
   for(const f of incoming)if(!validAttachmentName(f.name)||!f.size||f.size>MAX_ANSWER_FILE_BYTES){status.textContent='存在不支持的格式或大于 8 MB 的文件。请使用图片、PDF、DOCX、TeX、TXT、MD 或 CSV。';return;}
   busy=true;inProgress++;input.disabled=true;box.querySelector('[data-upload-button]').disabled=true;status.textContent='正在保存附件…';
   const added=[];
   try{for(const f of incoming){const a=await upload(f);const unique=!next.some(x=>x.id===a.id);if(unique){next.push(a);added.push(a);}if(box.isConnected){if(context.canEdit?.()===false)throw Error('本次答卷已锁定，未加入新附件。');setFiles(next);}else if(unique&&context.persistDetached){if(!context.persistDetached([a]))throw Error('本次答卷已锁定，未加入新附件。');}}
    if(box.isConnected)status.textContent='附件已保存，提交时会与文字一起评阅。';else notify('附件已保存到原题作答。');
   }catch(error){if(box.isConnected)status.textContent=error.message||'附件保存失败，请重试。';else notify(error.message||'附件保存失败，请重新上传。');}
   finally{busy=false;inProgress--;input.disabled=false;box.querySelector('[data-upload-button]').disabled=false;input.value='';}
  };
  input.addEventListener('change',()=>add([...input.files]));drop?.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files')){e.preventDefault();drop.classList.add('dragging');}});drop?.addEventListener('dragleave',()=>drop.classList.remove('dragging'));drop?.addEventListener('drop',e=>{drop.classList.remove('dragging');if(e.dataTransfer?.files?.length){e.preventDefault();add([...e.dataTransfer.files]);}});
  area.addEventListener('paste',e=>{const images=[...(e.clipboardData?.files||[])].filter(f=>f.type.startsWith('image/'));if(images.length){e.preventDefault();add(images);}});
 }
}
