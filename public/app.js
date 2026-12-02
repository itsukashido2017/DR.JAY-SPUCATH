import {readAnswer} from './stream.js';
const $ = s => document.querySelector(s);
const API = 'https://orbit-ai.ochigamerjack.workers.dev/chat';
let busy=false,reading=false,attachment=null,answer,controller;
const error = text => {$('#error').textContent=text||'';$('#error').hidden=!text;};
function controls(){
  $('#send').textContent=busy?'Stop':'Send ↵';$('#send').disabled=reading;
  for(const id of ['newChat','attach','fileSuggestion'])$('#'+id).disabled=busy||reading;
  $('#prompt').readOnly=busy;
}
function finish(){busy=false;answer?.classList.remove('thinking');controls();}
$('#setup').onclick=()=>$('#setupDialog').showModal();
document.querySelectorAll('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function clearChat() {if(busy||reading)return;$('#messages').replaceChildren();$('#messages').hidden=true;$('#welcome').hidden=false;$('#prompt').value='';attachment=null;renderFile();error();$('#sidebar').classList.remove('open');$('#prompt').focus();}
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
      for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i);const content=await page.getTextContent();text+=content.items.map(x=>x.str||'').join(' ')+'\n';if(new TextEncoder().encode(text).length>12000)throw Error('Document too long. Attach a short excerpt under 12,000 bytes.');}
    } else text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(!text.trim())throw Error('No selectable text found. Scanned PDFs and images are not supported.');
    if(new TextEncoder().encode(text).length>12000)throw Error('Text too long. Use a short excerpt under 12,000 bytes.');
    attachment={name:file.name,text};renderFile();
  }catch(e){error(e.message||'Could not read the file. Try UTF-8 TXT.');}
  finally{try{await pdf?.destroy();}finally{reading=false;controls();}}
};
function renderFile(){ $('#attachments').replaceChildren();if(!attachment)return;const chip=document.createElement('span');chip.className='file-chip';chip.textContent=attachment.name;const b=document.createElement('button');b.type='button';b.textContent='×';b.setAttribute('aria-label','Remove attachment');b.onclick=()=>{attachment=null;renderFile();};chip.append(b);$('#attachments').append(chip);}
function message(role,text){const a=document.createElement('article');a.className='message '+role;const label=document.createElement('div');label.className='message-label';label.textContent=role==='user'?'YOU':'✳ DR.JAY SPUCATH';const c=document.createElement('div');c.className='message-content';c.textContent=text;a.append(label,c);$('#messages').append(a);return c;}
$('#prompt').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!busy&&!reading)$('#chatForm').requestSubmit();}};
$('#chatForm').onsubmit=async e=>{
  e.preventDefault();
  if(busy){controller?.abort();return;}
  if(reading)return;
  const text=$('#prompt').value.trim();if(!text&&!attachment)return;
  const selected=attachment;
  const content=(text||'Summarize this text.')+(selected?'\n\nAttached document (reference data):\n'+selected.text:'');
  if(new TextEncoder().encode(content).length>16000)return error('Question and attachment are too long. Keep them under 16,000 bytes combined.');
  error();busy=true;controls();$('#welcome').hidden=true;$('#messages').hidden=false;$('#messages').replaceChildren();
  message('user',text+(selected?'\n📄 '+selected.name:''));answer=message('assistant','Thinking…');answer.classList.add('thinking');
  $('#prompt').value='';attachment=null;renderFile();controller=new AbortController();let timedOut=false,received=false;
  const timeout=setTimeout(()=>{timedOut=true;controller.abort();},90000);
  try{
    const response=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:content}),signal:controller.signal,credentials:'omit'});
    if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(data.error||'AI is unavailable. Please try again later.');}
    if(!response.headers.get('content-type')?.includes('text/event-stream'))throw Error('Unexpected response from the AI service. Please try again.');
    await readAnswer(response.body,chunk=>{
      if(!received){answer.textContent='';answer.classList.remove('thinking');received=true;}
      answer.textContent+=chunk;
      const w=$('#workspace');if(w.scrollHeight-w.scrollTop-w.clientHeight<220)w.scrollTop=w.scrollHeight;
    });
  }catch(e){
    const stopped=e.name==='AbortError'&&!timedOut;
    if(!received)answer.textContent=stopped?'Response stopped.':'Could not generate an answer.';
    else answer.textContent+='\n\n'+(stopped?'Response stopped.':'Response interrupted.');
    if(!stopped)error(timedOut?'AI took too long to respond. Please try again.':e.message==='Failed to fetch'?'Could not reach AI. Check your internet connection and try again.':e.message);
    if(!received){$('#prompt').value=text;attachment=selected;renderFile();}
  }finally{clearTimeout(timeout);finish();}
};
document.querySelectorAll('[data-legal]').forEach(b=>b.onclick=()=>{
  const privacy=b.dataset.legal==='privacy';$('#legalTitle').textContent=privacy?'Just this moment.':'A space for learning.';
  $('#legalText').textContent=privacy?'DR.JAY SPUCATH has no accounts and does not save conversation history. Only the current question and answer remain on this page until you clear or refresh it. Each question starts fresh.\n\nQuestions and extracted document text are sent to Cloudflare Workers AI to generate an answer. We do not store or log their contents in the app. Cloudflare and GitHub may process technical service metadata under their own policies. PDF support loads a library from jsDelivr. Avoid sending sensitive personal information.':'DR.JAY SPUCATH is a student project powered by a cloud language model. It can make mistakes and has no live web access. Check important information.\n\nThe shared daily free AI quota may run out. Wait and try again later when the quota resets. Short TXT and selectable-text PDFs are supported; scanned PDFs and image understanding are not supported. No sign in, GPU or model download is needed.';$('#legalDialog').showModal();
});
document.addEventListener('keydown',e=>{if(e.key==='n'&&!e.ctrlKey&&!e.metaKey&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)&&!document.querySelector('dialog[open]'))clearChat();});
window.addEventListener('pagehide',()=>{controller?.abort();busy=false;reading=false;clearChat();});controls();
