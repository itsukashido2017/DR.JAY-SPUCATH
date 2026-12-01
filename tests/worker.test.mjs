import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/worker.mjs';
import {readAnswer} from '../public/stream.js';
const origin='https://itsukashido2017.github.io';
function request(text,ip='test'){return new Request('https://orbit.test/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':ip},body:JSON.stringify({text})});}
test('rejects wrong origins and invalid or oversized input before inference',async()=>{
  let calls=0;const env={AI:{run:async()=>{calls++;}}};
  assert.equal((await worker.fetch(new Request('https://orbit.test/chat',{method:'POST'}),env)).status,403);
  assert.equal((await worker.fetch(request(''),env)).status,400);
  assert.equal((await worker.fetch(request('x'.repeat(16001)),env)).status,413);
  assert.equal((await worker.fetch(request('x'.repeat(25000)),env)).status,413);
  assert.equal(calls,0);
});
test('streams a fresh question with correct CORS and handles provider failure',async()=>{
  let input;
  const env={AI:{run:async(model,payload)=>{input=payload;return new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('data: {"response":"4"}\n\ndata: [DONE]\n\n'));c.close();}});}}};
  const response=await worker.fetch(request('2+2?','math'),env);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  let text='';await readAnswer(response.body,s=>text+=s);assert.equal(text,'4');
  assert.equal(input.messages.length,2);assert.equal(input.messages[1].content,'2+2?');
  assert.equal(input.max_tokens,768);
  const failure=await worker.fetch(request('hello','error'),{AI:{run:async()=>{throw Error('upstream secret detail');}}});
  assert.equal(failure.status,503);assert.ok(!(await failure.text()).includes('secret detail'));
});
test('rate limit stops a burst',async()=>{
  const env={AI:{run:async()=>new ReadableStream({start(c){c.close();}})}};
  for(let i=0;i<6;i++)assert.equal((await worker.fetch(request('hi','burst'),env)).status,200);
  assert.equal((await worker.fetch(request('hi','burst'),env)).status,429);
});
test('SSE parser handles every byte boundary and upstream error events',async()=>{
  const bytes=new TextEncoder().encode('data: {"response":"Hello ภาษาไทย"}\r\n\r\ndata: [DONE]\n\n');
  const stream=new ReadableStream({start(c){for(const b of bytes)c.enqueue(Uint8Array.of(b));c.close();}});
  let text='';await readAnswer(stream,s=>text+=s);assert.equal(text,'Hello ภาษาไทย');
  await assert.rejects(()=>readAnswer(new Response('data: {"error":"failed"}\n\n').body,()=>{}));
});
test('numeric compatibility response does not drop the first token',async()=>{
  const body=new Response('data: {"response":2,"choices":[{"delta":{"content":"2"}}]}\n\ndata: {"response":" plus 3 equals 5."}\n\ndata: [DONE]\n\n').body;
  let text='';await readAnswer(body,s=>text+=s);assert.equal(text,'2 plus 3 equals 5.');
});
