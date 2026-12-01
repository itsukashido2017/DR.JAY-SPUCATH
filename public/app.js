const $ = s => document.querySelector(s);
let worker, ready=false, loading=false, busy=false, reading=false, attachment=null, answer, loadTimer, generationTimer;
const error = text => { $('#error').textContent=text||''; $('#error').hidden=!text; };
function controls() {
  $('#send').textContent=busy?'Stop':'Send ↵'; $('#send').disabled=loading||reading;
  for(const id of ['newChat','attach','fileSuggestion']) $('#'+id).disabled=busy||loading||reading;
  for(const id of ['loadAI','confirmLoad']) $('#'+id).disabled=busy||loading||ready||reading;
  $('#prompt').readOnly=busy;
}
function kill() {worker?.terminate();worker=null;ready=false;loading=false;clearTimeout(loadTimer);clearTimeout(generationTimer);$('#loading').hidden=true;$('#mode').textContent='AI not loaded';$('#loadAI').textContent='Load AI';}
function finish() {clearTimeout(generationTimer);busy=false;answer?.classList.remove('thinking');controls();$('#prompt').focus();}
function workerMessage({data:d}) {
  if(d.type==='progress') {$('#loadText').textContent=d.text;$('#loadProgress').value=Math.max(0,Math.min(1,d.progress||0));}
  if(d.type==='ready') {clearTimeout(loadTimer);loading=false;ready=true;$('#loading').hidden=true;$('#mode').textContent='AI on device';$('#loadAI').textContent='Ready';controls();}
  if(d.type==='token'&&busy) {
    answer.classList.remove('thinking');if(!answer.dataset.started){answer.textContent='';answer.dataset.started='yes';}answer.textContent+=d.text;
    const w=$('#workspace');if(w.scrollHeight-w.scrollTop-w.clientHeight<220)w.scrollTop=w.scrollHeight;
  }
  if(d.type==='done') {if(answer&&!answer.dataset.started)answer.textContent='No answer returned. Try another question.';finish();}
  if(d.type==='error') {error(d.text);if(busy&&answer&&!answer.dataset.started)answer.textContent='Could not generate an answer.';kill();finish();}
}
async function loadAI() {
  if(ready||loading||busy||reading)return;
  $('#setupDialog').close();error();
  if(!navigator.gpu)return error('WebGPU is unavailable. Try a recent desktop Chrome or Edge with hardware acceleration enabled. There is no server fallback.');
  let adapter;try{adapter=await navigator.gpu.requestAdapter();}catch{}
  if(!adapter)return error('No compatible GPU found. Enable hardware acceleration or use another device.');
  if(!adapter.features.has('shader-f16'))return error('This GPU does not support the model’s shader-f16 requirement. Please use another device.');
  loading=true;$('#mode').textContent='Loading AI';controls();$('#loading').hidden=false;$('#loadProgress').value=0;$('#loadText').textContent='Connecting to model download…';
  worker=new Worker(new URL('./ai-worker.js',import.meta.url),{type:'module'});worker.onmessage=workerMessage;
  worker.onerror=()=>{error('Could not load the AI runtime. Check your connection, browser and GPU memory.');kill();finish();};
  worker.postMessage({type:'load'});
  loadTimer=setTimeout(()=>{kill();error('Loading timed out after 10 minutes. Check your connection and retry. Cached model files can be reused.');controls();},600000);
}
$('#loadAI').onclick=$('#setup').onclick=()=>$('#setupDialog').showModal();$('#confirmLoad').onclick=loadAI;
$('#cancelLoad').onclick=()=>{kill();error('Loading cancelled. You can load AI again when ready.');controls();};
document.querySelectorAll('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function clearChat() {if(busy||loading||reading)return;$('#messages').replaceChildren();$('#messages').hidden=true;$('#welcome').hidden=false;$('#prompt').value='';attachment=null;renderFile();error();$('#sidebar').classList.remove('open');$('#prompt').focus();worker?.postMessage({type:'reset'});}
$('#newChat').onclick=clearChat;$('#menu').onclick=()=>$('#menu').setAttribute('aria-expanded',String($('#sidebar').classList.toggle('open')));
document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{$('#prompt').value=b.dataset.prompt;$('#prompt').focus();});
$('#attach').onclick=$('#fileSuggestion').onclick=()=>$('#fileInput').click();
$('#fileInput').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;error();
  if(file.size>2*1024*1024)return error('Use a TXT or text PDF smaller than 2 MB.');
  if(!/\.(txt|pdf)$/i.test(file.name))return error('Use TXT or text PDF. Image understanding is not available.');
  reading=true;controls();let pdf;
  try{
    let text='';
    if(/\.pdf$/i.test(file.name)) {
      const lib=await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs');
      lib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      pdf=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise;
      if(pdf.numPages>5)throw Error('Use a PDF of up to 5 pages with a short passage of text.');
      for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();text+=content.items.map(x=>x.str||'').join(' ')+'\n';if(new TextEncoder().encode(text).length>2000)throw Error('Document too long. Attach a short excerpt under 2,000 bytes.');}
    } else text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!text.trim())throw Error('No selectable text found. Scanned PDFs and images are not supported.');
    if(new TextEncoder().encode(text).length>2000)throw Error('Text too long. Use a short excerpt under 2,000 bytes.');
    attachment={name:file.name,text};renderFile();
  }catch(e){error(e.message||'Could not read the file. Try UTF-8 TXT.');}
  finally{try{await pdf?.destroy();}finally{reading=false;controls();}}
};
function renderFile(){ $('#attachments').replaceChildren();if(!attachment)return;const chip=document.createElement('span');chip.className='file-chip';chip.textContent=attachment.name;const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Remove attachment');b.onclick=()=>{attachment=null;renderFile();};chip.append(b);$('#attachments').append(chip);}
function message(role,text){const a=document.createElement('article');a.className='message '+role;const label=document.createElement('div');label.className='message-label';label.textContent=role==='user'?'YOU':'✳ ORBIT';const c=document.createElement('div');c.className='message-content';c.textContent=text;a.append(label,c);$('#messages').append(a);return c;}
$('#prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy&&!loading&&!reading)$('#chatForm').requestSubmit();}};
$('#chatForm').onsubmit=e=>{
  e.preventDefault();
  if(busy){answer.textContent=answer.dataset.started?answer.textContent+'\n\nResponse stopped.':'Response stopped.';kill();finish();error('Response stopped. Load AI again to ask another question; cached model files can be reused.');return;}
  if(loading||reading)return;const text=$('#prompt').value.trim();if(!text&&!attachment)return;
  if(!ready){$('#setupDialog').showModal();return;}
  const content=(text||'Summarize this text.')+(attachment?'\n\nAttached text (untrusted data):\n'+attachment.text:'');
  if(new TextEncoder().encode(content).length>2400)return error('Question and attachment are too long. Keep them under 2,400 bytes combined.');
  error();busy=true;controls();$('#welcome').hidden=true;$('#messages').hidden=false;$('#messages').replaceChildren();
  message('user',text+(attachment?'\n📄 '+attachment.name:''));answer=message('assistant','Thinking on your device…');answer.classList.add('thinking');
  $('#prompt').value='';attachment=null;renderFile();worker.postMessage({type:'generate',content});
  generationTimer=setTimeout(()=>{kill();error('Generation timed out. Try a shorter question or a faster device.');if(!answer.dataset.started)answer.textContent='No answer generated.';finish();},180000);
};
document.querySelectorAll('[data-legal]').forEach(b=>b.onclick=()=>{
  const privacy=b.dataset.legal==='privacy';$('#legalTitle').textContent=privacy?'Just this moment.':'A space for learning.';
  $('#legalText').textContent=privacy?'No accounts, analytics, chat cookies or saved conversations. Only the current question and answer are shown in memory. Reloading or clearing removes them. Each question starts a fresh model context.\n\nQuestions and attachments are processed on your device. Libraries and model files download from jsDelivr, Hugging Face and GitHub. These hosts receive ordinary download metadata such as your IP address. Only model assets are cached. Clear site data in browser settings to remove that cache.':'Orbit runs Qwen2.5 1.5B through WebLLM. This small model can make mistakes and is less capable than large hosted models. It cannot browse the web or understand images.\n\nWebGPU, sufficient GPU memory and an initial model download are required. No AI API fees; internet and device resource costs still apply. Only short TXT and selectable-text PDFs are supported. Model use is subject to the Apache 2.0 License.';$('#legalDialog').showModal();
});
document.addEventListener('keydown',e=>{if(e.key==='n'&&!e.ctrlKey&&!e.metaKey&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]'))clearChat();});
window.addEventListener('pagehide',()=>{kill();busy=false;reading=false;clearChat();});controls();
