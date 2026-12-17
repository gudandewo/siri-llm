// Offline smoke and negative tests. No credentials or live network.
const {readFileSync}=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const src=n=>readFileSync(__dirname+'/../dist/'+n+'.js','utf8');
const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const db={},local='http://127.0.0.1:9999',path='/siri-llm/',auth='https://auth.openai.com',api='https://api.openai.com/v1';
let nonce,fail='',refresh=0,exchanges=0,calls=0,revoked=0,payload;
const enc=s=>Buffer.from(JSON.stringify(s)).toString('base64url');
function signed(client){
 const body=enc({alg:'RS256',kid:'k'})+'.'+enc({iss:auth,aud:client,nonce:fail==='nonce'?'wrong':nonce,sub:'test',exp:Date.now()/1000+300,iat:Math.floor(Date.now()/1000)});
 return body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body+(fail==='signature'?'x':'')),privateKey).toString('base64url')
}
async function mock(r){
 calls++;assert.equal(r.opts.redirection,false);
 const ok=b=>({statusCode:200,body:typeof b==='string'?b:JSON.stringify(b)});
 if(r.url===auth+'/.well-known/jwks.json')return ok({keys:[{...publicKey.export({format:'jwk'}),kid:'k'}]});
 if(r.url===auth+'/.well-known/openid-configuration')return ok({issuer:auth,revocation_endpoint:auth+'/revoke'});
 if(r.url===auth+'/revoke'){revoked++;return ok('')}
 if(r.url===auth+'/api/accounts/oauth/token'){
  exchanges++;const fields=Object.fromEntries(new URLSearchParams(r.body));
  if(fields.grant_type==='refresh_token'){refresh++;assert.equal(fields.refresh_token,'r0')}
  else assert.equal(fields.redirect_uri,local+path+'callback');
  return ok({access_token:'test'+refresh,refresh_token:'r'+refresh,token_type:'Bearer',scope:fail==='scope'?'openid':'chatgpt.tokens.use.direct resource.invoke offline_access',expires_in:3600,id_token:signed(fields.client_id)})
 }
 assert.equal(r.headers.Authorization,'Bearer test'+refresh);
 if(r.url===api+'/models')return ok({models:[{visibility:'hidden',slug:'x'},{visibility:'list',slug:'demo',display_name:'Demo'}]});
 assert.equal(r.url,api+'/responses');payload=JSON.parse(r.body);assert.equal(payload.stream,true);assert.equal(payload.store,false);
 if(fail==='timeout')throw {error:'The request timed out. redact-me'};
 if(fail==='dns')throw {code:-1003,message:'redact-me'};
 if(fail==='unsupported')return {statusCode:400,body:JSON.stringify({error:{param:'tools[0].type',message:'redact-me'}})};
 if(fail==='rate')return {statusCode:429,body:'redact-me'};
 const output=[{type:'message',content:[{type:'output_text',text:'SIRI_OK'}]}];
 if(payload.tools && fail!=='skip' && fail!=='event')output.unshift({type:'web_search_call',status:'completed'});
 const prefix=fail==='event'?'data: {"type":"response.web_search_call.completed"}\n\n':'';
 return ok(prefix+'data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output}})+'\n\n')
}
function run(n,request){
 return new Promise((resolve,reject)=>{
 const timer=setTimeout(()=>reject(Error('timeout '+n)),2500);
 vm.runInNewContext(src(n),{$task:{fetch:mock},$prefs:{valueForKey:k=>db[k],setValueForKey:(v,k)=>(db[k]=v,true)},$request:request,$done:r=>{clearTimeout(timer);resolve(r)},console:{log(){}},TextDecoder,TextEncoder,setTimeout,clearTimeout},{timeout:1500})
 })
}
const headers={Host:'127.0.0.1:9999',Origin:local,'X-Siri-Local':'1'};
async function act(op,data={},h=headers){
 const r=await run('QXLogin',{path:path+'api',headers:h,body:JSON.stringify({op,...data})});
 assert.doesNotMatch(r.body,/test0|test1|refresh_token|id_token/);
 return JSON.parse(r.body)
}
const random=()=>crypto.randomBytes(32).toString('hex');
async function start(renew=true){
 nonce=random();const verifier=random(),state=random();
 const x=await act('start',{uuid:crypto.randomUUID(),nonce,verifier,state,renew});
 assert.equal(x.challenge,crypto.createHash('sha256').update(verifier).digest('hex'));
 return {state,code:'fake',client_id:'oaiapp_test'}
}
const ask=(question='hello',agent='Siri',previous=[])=>run('SiriLLM.request',{url:'https://prod-yabuli.qianwen.com/v1/sessions/responses',headers:{'user-agent':agent},body:JSON.stringify({input:[...previous,{type:'message',message:{role:'user',content:question}}]})});
(async()=>{
 const page=await run('QXLogin',{path,headers});assert.match(page.body,/Continue with ChatGPT/);
 new vm.Script(page.body.split('<script>')[1].split('</script>')[0]);
 assert.deepEqual(await act('status',{}, {...headers,Origin:'https://example.com'}),{});
 let b=await start();assert.ok((await act('finish',{...b,state:'x'})).error);assert.equal(exchanges,0);
 assert.ok((await act('finish',{...b,error:'access_denied'})).error);assert.equal(exchanges,0);
 for(fail of ['nonce','signature','scope']){assert.ok((await act('finish',await start())).error);assert.equal((await act('status')).signed,false)}
 fail='';b=await start();assert.ok((await act('finish',b)).ok);assert.ok((await act('finish',b)).error);
 assert.equal((await act('status')).enabled,false);
 assert.deepEqual((await act('models')).list,[['demo','Demo']]);assert.ok((await act('enable',{model:'demo'})).ok);
 let a=await ask();assert.match(a.body,/SIRI_OK/);assert.equal(payload.input[0].content[0].text,'hello');
 assert(!payload.tools);assert(!payload.reasoning);assert(!payload.max_tool_calls);
 const sk='SiriLLM.QXLogin.v1.session';
 db[sk]=JSON.stringify({...JSON.parse(db[sk]),searchModel:'gpt-6-luna'});
 db['SiriLLM.QXLogin.v1.search']='true';
 await ask('联网查新闻');assert(!payload.tools);assert.equal(payload.model,'demo');
 db.SiriLLMSettings=JSON.stringify({WebSearch:'1'});
 db['SiriLLM.QXLogin.v1.search']='false';
 a=await ask('今天的热点新闻');assert.match(a.body,/SIRI_OK/);
 assert.deepEqual(payload.tools,[{type:'web_search'}]);assert.equal(payload.model,'demo');
 assert(!payload.tool_choice&&!payload.reasoning&&!payload.store);
 const short=()=>payload.instructions.includes('Siri 新闻简报');
 assert(short());assert.match(payload.instructions,/110/);assert.match(payload.instructions,/当前时间/);
 for(const q of ['实时新闻','帮我查询实时新闻','今天有什么热点新闻？','今日要闻','播报今天的科技新闻','查询今天最重要的一条国际新闻','帮我联网查询今天的国内外热点新闻，并注明消息来源。']){
   const startCalls=calls;
   a=await ask(q);assert(short(),q);assert.equal(calls,startCalls+1);
   assert.equal(payload.input[0].content[0].text,q);assert.equal(payload.model,'demo');
   assert(!payload.max_output_tokens&&!payload.max_tool_calls);
 }
 const prior=[{type:'message',message:{role:'user',content:'实时新闻'}},{type:'message',message:{role:'assistant',content:'PREVIOUS_TURN'}}];
 db.SiriLLMSettings=JSON.stringify({WebSearch:'1',SystemPrompt:'CUSTOM_INSTRUCTION'});
 await ask('实时新闻','Siri',prior);assert(short());assert.equal(payload.input.length,1);
 assert.match(payload.instructions,/CUSTOM_INSTRUCTION/);assert(!JSON.stringify(payload).includes('PREVIOUS_TURN'));
 for(const q of ['解释一下实时新闻这个词','不要联网查询实时新闻','详细分析今天的新闻','第二条具体说说','帮我写一篇新闻稿','新闻学是什么','翻译“实时新闻”']){
   await ask(q,'Siri',prior);assert(!short(),q);assert.equal(payload.input.length,3)
 }
 for(const agent of ['WritingTools','VisualIntelligence']){
   await ask('实时新闻',agent);assert(!short(),agent)
 }
 fail='skip';a=await ask('实时新闻');assert.match(a.body,/未确认联网/);assert.doesNotMatch(a.body,/SIRI_OK/);
 fail='event';a=await ask('实时新闻');assert.match(a.body,/SIRI_OK/);fail='';
 db.SiriLLMSettings=JSON.stringify({WebSearch:'1'});
 await ask();assert.equal(payload.model,'demo');assert.equal(payload.tools[0].type,'web_search');
 for(const [mode,msg] of [['timeout','联网请求超时'],['dns','联网请求域名解析失败'],['unsupported','联网搜索工具被拒绝']]){
   const before=calls;fail=mode;a=await ask('今天新闻');assert(a.body.includes(msg),mode);assert.doesNotMatch(a.body,/redact-me/);assert.equal(calls,before+1);
   if(mode==='timeout')assert.match(a.body,/新闻简报 · 联网请求超时/);
 }
 fail='skip';a=await ask('你好');assert.match(a.body,/SIRI_OK/);fail='';
 db.SiriLLMSettings=JSON.stringify({WebSearch:'0'});await ask('实时新闻');assert(!payload.tools&&!short());
 const k='SiriLLM.QXLogin.v1.session';db[k]=JSON.stringify({...JSON.parse(db[k]),expires:0});
 await Promise.all([ask(),ask()]);assert.equal(refresh,1);assert.equal(JSON.parse(db[k]).refresh,'r1');
 fail='rate';a=await ask();assert.doesNotMatch(a.body,/redact-me/);assert.match(a.body,/用量/);
 await act('disable');assert.equal((await act('status')).enabled,false);
 await act('logout');assert.equal(revoked,1);assert.equal(db[k],'null');
 assert.ok((await act('finish',await start(false))).ok);assert.equal(JSON.parse(db[k]).refresh,null);
 console.log('PASS QX loopback, PKCE, RS256, state, nonce, scopes, replay, model list, Siri SSE, rotation, limits, logout, short session')
})().catch(e=>{console.error(e.stack.slice(0,500));process.exitCode=1})
