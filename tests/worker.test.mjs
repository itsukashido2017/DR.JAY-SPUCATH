import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('worker streams, resets each question and reports errors', async()=>{
  const events=[], requests=[];let resets=0;
  const mock={resetChat:async()=>{resets++;},chat:{completions:{create:async request=>{requests.push(request);return (async function*(){yield {choices:[{delta:{content:'Hello'}}]};yield {choices:[{delta:{content:' world'}}]};})();}}}};
  const source=await readFile(new URL('../public/ai-worker.js',import.meta.url),'utf8');
  const context={self:{postMessage:e=>events.push(e)},mock};
  vm.createContext(context);
  vm.runInContext(source+'\nengine = mock;',context);
  await context.self.onmessage({data:{type:'generate',content:'First question'}});
  await context.self.onmessage({data:{type:'generate',content:'Second question'}});
  assert.equal(resets,4);
  assert.equal(requests.length,2);
  assert.equal(requests[1].messages.length,2);
  assert.equal(requests[1].messages[1].content,'Second question');
  assert.equal(events.filter(e=>e.type==='token').map(e=>e.text).join(''),'Hello worldHello world');
  assert.equal(events.filter(e=>e.type==='done').length,2);
  mock.resetChat=async()=>{throw Error('GPU lost');};
  await context.self.onmessage({data:{type:'generate',content:'Third'}});
  assert.equal(events.at(-1).type,'error');
});
