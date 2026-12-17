// Exercise the shipped rewrite with an offline QX transport and a deterministic clock.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const program=new vm.Script(fs.readFileSync(__dirname+'/../dist/SiriLLM.request.js','utf8'));
const prefix='SiriLLM.QXLogin.v1.', policy='本机策略组', model='selected-model';
const completed='data: '+JSON.stringify({type:'response.completed',response:{status:'completed',usage:{total_tokens:7},
  output:[{type:'message',content:[{type:'output_text',text:'TEST_OK'}]}]}})+'\n\n';
async function probe(sequence,{agent='Siri',group,search='1',route=policy,seconds=60,onPause,deadline=false}={}){
  let now=Date.UTC(2026,0,1,12), attempts=[], waits=[], logs=[], serial=0;
  const timers=new Map();
  const db={
    SiriLLMSettings:JSON.stringify({Provider:'deepseek',DeepSeekKey:'unused-key',Policy:route,Timeout:String(seconds),WebSearch:search}),
    [prefix+'enabled']:'true',
    [prefix+'session']:JSON.stringify({access:'test-bearer',client:'test-client',expires:now+3600000,model})
  };
  class Clock extends Date {
    constructor(...args){super(...(args.length?args:[now]))}
    static now(){return now}
  }
  const later=(fn,ms)=>{
    const id=++serial;
    timers.set(id,ms);
    if(ms===1000||deadline)queueMicrotask(()=>{
      if(!timers.delete(id))return;
      now+=ms;
      if(ms===1000){waits.push(ms);onPause?.(db)}
      fn()
    });
    return id
  };
  async function fetch(req){
    attempts.push(JSON.parse(JSON.stringify(req)));
    const step=sequence[attempts.length-1]||{};
    now+=step.elapsed||0;
    if(step.error)throw step.error;
    if(deadline)return new Promise(()=>{});
    return {statusCode:step.status||200,body:step.body??(step.status?'redact-me':completed),headers:{}}
  }
  const input=[{type:'message',message:{role:'user',content:'offline-example'}}];
  const request={url:'https://prod-yabuli.qianwen.com/v1/sessions/responses',method:'POST',headers:{'User-Agent':agent},
    body:JSON.stringify({configuration:{response_configuration_group_id:group},input})};
  const result=await new Promise((resolve,reject)=>{
    const guard=setTimeout(()=>reject(Error('rewrite did not finish')),2000);
    program.runInNewContext({Date:Clock,$request:request,$task:{fetch},$done:r=>{clearTimeout(guard);resolve(r)},
      $prefs:{valueForKey:k=>db[k],setValueForKey:(v,k)=>(db[k]=v,true)},
      setTimeout:later,clearTimeout:id=>timers.delete(id),TextDecoder,TextEncoder,console:{log:(...args)=>logs.push(args)}
    },{timeout:1000})
  });
  assert.equal(timers.size,0);
  assert.ok(attempts.length>=1&&attempts.length<=2);
  for(const r of attempts){
    assert.equal(r.url,'https://api.openai.com/v1/responses');
    assert.equal(r.method,'POST');
    assert.equal(r.headers.Authorization,'Bearer test-bearer');
    assert.equal(r.headers.Accept,'text/event-stream');
    assert.equal(r.headers['User-Agent'],'SiriLLM/1.0 (Surge)');
    assert.equal(r.opts.redirection,false);assert.equal(r.opts.policy,route.trim()||undefined);
    assert.doesNotMatch(JSON.stringify([r.headers,r.body]),/本机策略组|unused-key/);
    assert.equal(r.body,attempts[0].body);
    const payload=JSON.parse(r.body);
    assert.equal(payload.stream,true);assert.equal(payload.store,false);assert.equal(payload.model,model);
    assert.match(payload.instructions,/当前时间/);
    assert.deepEqual(payload.tools,search==='1'&&agent!=='WritingTools'&&group!=='compose_none'?[{type:'web_search'}]:undefined);
  }
  const usage=JSON.parse(db[Object.keys(db).find(k=>k.startsWith(prefix+'usage.'))]||'null');
  if(usage)assert.equal(usage.history.length,1);
  assert.doesNotMatch(JSON.stringify([result,logs,usage]),/test-bearer|unused-key|redact-me|本机策略组/);
  return {body:result.body,ms:attempts.map(r=>r.timeout),waits,usage}
}
(async()=>{
  for(const opts of [{route:''},{route:'  '},{search:'0'},{agent:'WritingTools',group:'compose_none'},
    {agent:'WritingTools'},{group:'compose_none'},{agent:'VisualIntelligence',group:'siri.visualIntelligence'}]){
    const r=await probe([],opts);
    assert.match(r.body,/TEST_OK/);assert.deepEqual(r.ms,[60000]);
  }
  for(const error of ['EOF','connection reset by peer','broken pipe','socket hang up','stream closed','unexpected end']){
    const r=await probe([{error:{error},elapsed:2300}]);
    assert.deepEqual(r.ms,[60000,57000]);assert.deepEqual(r.waits,[]);assert.match(r.body,/TEST_OK/);
    assert.equal(r.usage.ok,1);assert.equal(r.usage.tokens,7)
  }
  const busy=await probe([{status:503,elapsed:2300}]);
  assert.deepEqual(busy.ms,[60000,56000]);assert.deepEqual(busy.waits,[1000]);assert.match(busy.body,/TEST_OK/);
  const again=await probe([{status:503},{status:503}]);
  assert.deepEqual(again.ms,[60000,59000]);assert.deepEqual(again.waits,[1000]);
  assert.match(again.body,/HTTP 503/);assert.equal(again.usage.fail,1);
  const dropped=await probe([{error:'EOF'},{status:503}]);
  assert.equal(dropped.ms.length,2);assert.deepEqual(dropped.waits,[]);assert.match(dropped.body,/HTTP 503/);
  for(const step of [{status:503},{error:'EOF'}]){
    const short=await probe([{...step,elapsed:50001}]);assert.deepEqual(short.ms,[60000]);assert.deepEqual(short.waits,[]);
    const enough=await probe([{...step,elapsed:50000}]);assert.deepEqual(enough.ms,[60000,step.status?9000:10000]);
  }
  for(const step of [{error:{error:'EOF timed out redact-me'}},{error:{code:-1001,message:'connection reset'}},
    {error:{error:'TLS connection reset'}},{error:'DNS error'},{error:'network offline'},
    ...[302,400,401,403,408,422,429,500,502,504].map(status=>({status})),
    {body:'data: {"type":"response.incomplete"}\n\n'}, {body:'data: {"type":"response.output_text.delta","delta":"redact-me"}\n\n'}]){
    const r=await probe([{...step,elapsed:12000}]);assert.deepEqual(r.ms,[60000]);assert.equal(r.usage.fail,1)
  }
  const native=await probe([{error:'The request timed out',elapsed:12000}],{search:'0',seconds:59});
  assert.match(native.body,/普通问答超时（12\.0 秒，请求时限 59 秒）/);assert.deepEqual(native.ms,[59000]);
  const local=await probe([],{deadline:true});
  assert.match(local.body,/联网请求超时/);assert.deepEqual(local.ms,[60000]);
  for(const onPause of [db=>db[prefix+'enabled']='false',db=>db[prefix+'session']='null',
    ...[{access:'changed'},{model:'changed'},{expires:1}].map(fields=>db=>{
      const k=prefix+'session';db[k]=JSON.stringify({...JSON.parse(db[k]),...fields})
    })]){
    const r=await probe([{status:503}],{onPause});
    assert.deepEqual(r.ms,[60000]);assert.doesNotMatch(r.body,/TEST_OK/);
  }
  console.log('PASS plan policy, tool scope, one retry, shared deadline, cancelled retries, timeouts and redaction')
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1})
