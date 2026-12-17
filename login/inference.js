// Invoked inside the pinned original Siri adapter. No API key or provider fallback here.
async function runPlan(){
  yt('OFF');
  const settings=po(), parsed=cr(globalThis.$request.body,globalThis.$request.headers);
  if(!parsed||!it(settings,parsed.feature))return xt({response:{status:403,headers:{'Content-Type':'text/plain'},body:'此请求未启用或格式不支持'}});
  const previous=Vt(globalThis.$request.url);
  const sessionInfo={id:previous||Pe(),resumed:!!previous};
  const started=Date.now(),account=read("session");
  let tokens;
  let messages=parsed.messages,outcome;
  try{
    const a=await session();check(a.model,'请在本机登录页选择模型');
    const cache='plan/'+a.client+'/'+sessionInfo.id;
    if(previous&&!messages.some(m=>m.role==='assistant'))messages=co(cache).concat(messages);
    const instructions=parsed.mode==='compose'?De(settings.ComposePrompt||Ue):parsed.feature==='vision'?(settings.VisionPrompt||We):(settings.SystemPrompt||Jo(false));
    const input=messages.filter(m=>['user','assistant'].includes(m.role)).map(m=>({role:m.role,content:m.parts.map(p=>kn(m.role,p))}));
    const req={model:a.model,input,instructions,store:false,stream:true};
    // Share the original Responses tool definition and the panel's saved setting.
    if(settings.WebSearch==='1'){
      req.tools=Fo;
      req.instructions+='\n\n'+bt();
    }
    check(read('enabled')&&read('session')?.access===a.access);
    // Match the pinned adapter's Timeout bounds and remaining whole seconds.
    // QX expects milliseconds on the transport, never in the Responses JSON.
    const seconds=Math.min(he.max,Math.max(he.min,Number.parseInt(settings.Timeout,10)||he.default));
    const raw=await call(API+'/responses',req,a.access,true,()=>O(started,seconds)*1000);
    check(read('enabled')&&read('session')?.access===a.access);
    let completed,delta='';
    for(const line of raw.split(/\r?\n/)){
      if(!line.startsWith('data:'))continue;
      const data=line.slice(5).trim();if(!data||data==='[DONE]')continue;
      const event=JSON.parse(data);
      check(!['error','response.failed','response.incomplete'].includes(event.type),'模型返回失败或回答不完整');
      if(event.type==='response.output_text.delta')delta+=event.delta;
      if(event.type==='response.completed')completed=event.response
    }
    check(completed&&completed.status==='completed','未收到完整回答');
    tokens=completed.usage?.total_tokens;
    const result=_n(completed),text=vn(result.text||delta).trim();check(text,'没有收到文本');
    outcome={ok:true,kind:'text',text,annotations:result.annotations};
    if(parsed.mode==='compose'){const v=Fe(text);outcome.text=v.body||text;outcome.refinements=v.refinements}
    lo(cache,[...ce(messages,ae),{role:'assistant',parts:[{type:'text',text:outcome.text}]}])
  }catch(e){
    outcome={ok:false,kind:'text',text:/^[\u4e00-\u9fff]|^OpenAI 请求失败 HTTP \d+$/.test(e.message)?e.message:'ChatGPT 请求失败，请检查登录状态或网络。'}
  }
  recordUsage(account,{t:Date.now(),model:account?.model||'ChatGPT',feature:parsed.feature,
    ok:outcome.ok,ms:Date.now()-started,chars:outcome.ok?outcome.text.length:0,tokens});
  const body=gr({...parsed,outcome,messages,continueUrl:'https://chatgpt.com/',session:sessionInfo});
  xt({response:{status:200,headers:rr,body}})
}
if(globalThis.$prefs&&read('enabled'))runPlan().catch(()=>xt({response:{status:502,headers:{'Content-Type':'text/plain'},body:'套餐请求失败'}}));
else go();
