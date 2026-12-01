let engine;
const MODEL='Qwen2.5-1.5B-Instruct-q4f16_1-MLC';
self.onmessage=async({data})=>{
  try{
    if(data.type==='load'){
      const {CreateMLCEngine}=await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.79/lib/index.js');
      engine=await CreateMLCEngine(MODEL,{initProgressCallback:r=>self.postMessage({type:'progress',text:r.text,progress:r.progress})});
      self.postMessage({type:'ready'});
    }else if(data.type==='generate'){
      if(!engine)throw Error('Load AI before sending a question.');
      await engine.resetChat();
      const chunks=await engine.chat.completions.create({messages:[
        {role:'system',content:'You are Orbit, a helpful assistant. Answer in clear English. Give a direct, helpful answer to the question. Be accurate and concise.'},
        {role:'user',content:data.content},
      ],stream:true,temperature:0.2,max_tokens:512});
      for await(const chunk of chunks){const text=chunk.choices[0]?.delta?.content;if(text)self.postMessage({type:'token',text});}
      await engine.resetChat();self.postMessage({type:'done'});
    }else if(data.type==='reset'&&engine)await engine.resetChat();
  }catch(e){self.postMessage({type:'error',text:'Could not run local AI. '+(e.message||'Check your network and GPU memory, then load AI again.')});}
};
