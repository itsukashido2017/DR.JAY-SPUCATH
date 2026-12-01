// Parse SSE across arbitrary network chunk boundaries, including split UTF-8 characters.
export async function readAnswer(body, onText) {
  const reader=body.getReader(), decoder=new TextDecoder();let pending='',hasText=false,doneEvent=false;
  function event(block) {
    const data=block.split(/\r?\n/).filter(line=>line.startsWith('data:')).map(line=>line.slice(5).trimStart()).join('\n');
    if(!data)return;
    if(data==='[DONE]'){doneEvent=true;return;}
    let value;try{value=JSON.parse(data);}catch{throw Error('The AI service returned an invalid response. Please try again.');}
    if(value.error||value.errors?.length)throw Error('AI could not finish this response. Try again later.');
    const text=value.choices?.[0]?.delta?.content ?? (typeof value.response==='string'?value.response:undefined);
    if(typeof text==='string'&&text){hasText=true;onText(text);}
  }
  try {
    while(true) {
      const {value,done}=await reader.read();pending+=done?decoder.decode():decoder.decode(value,{stream:true});
      let match;while((match=/\r?\n\r?\n/.exec(pending))){event(pending.slice(0,match.index));pending=pending.slice(match.index+match[0].length);}
      if(doneEvent){await reader.cancel();break;}
      if(done){if(pending.trim())event(pending);break;}
    }
    if(!hasText)throw Error('No answer was returned. Try rephrasing your question.');
  }finally{reader.releaseLock();}
}
