const vm=require('vm'),fs=require('fs'),assert=require('assert');
async function test(q){
 const requests=[],db={},logs=[],store={read:k=>db[k],write:(v,k)=>(db[k]=v,true)};
 const run=(path,method='GET',headers={},body='',file='web')=>new Promise((resolve,reject)=>{
 const ctx={console:{log:(...a)=>logs.push(a)},$request:{url:'https://oauth2-open.qianwen.com'+path,method,headers,body},$done:r=>resolve(r?.response||r),...q?{$task:{fetch:async r=>(requests.push(r),{statusCode:200,body:JSON.stringify({models:[{visibility:'list',slug:'demo',display_name:'Demo'}]})})},$prefs:{valueForKey:store.read,setValueForKey:store.write}}:{$environment:{'surge-version':undefined},$rocket:{},$httpClient:{},$persistentStore:store},setTimeout:(...args)=>setTimeout(...args).unref(),clearTimeout,TextEncoder,TextDecoder,crypto:global.crypto};
 vm.runInNewContext(fs.readFileSync(__dirname+'/../dist/SiriLLM.'+file+'.js','utf8'),ctx,{timeout:1000})
 });
 let r=await run('/gateway/oauth/banned');console.log(q,r.status,Object.keys(db));assert(r.headers?.Location);
 let u=new URL(r.headers.Location),t=u.searchParams.get('t'),api='/siri-llm/api/state';
 assert(t);
 const page=await run(u.pathname+u.search);
 assert(page.body.includes('Continue with ChatGPT'));
 for(const m of page.body.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert((await run(api,'POST')).status.includes('401'));
 assert((await run(api,'POST',{'x-siri-token':t,'sec-fetch-site':'cross-site'})).status.includes('403'));
 const invoke=async(op,b={})=>{
 const res=await run(op?'/siri-llm/api/plan':api,'POST',{'x-siri-token':t,'Content-Type':'application/json'},JSON.stringify({op,...b}));
 assert(!res.body.includes('SECRET'));return JSON.parse(res.body)};
 assert(!(await invoke()).plan.signed);
 const start=await invoke('start',{uuid:'a'.repeat(36),nonce:'b'.repeat(64),state:'c'.repeat(64),verifier:'d'.repeat(64)});
 assert(start.ok&&!JSON.stringify(start).includes('d'.repeat(64)));
 assert.equal(start.params.redirect_uri,'http://127.0.0.1:9999/siri-llm/callback');
 assert(!(await invoke('finish')).ok);
 db['SiriLLM.QXLogin.v1.session']=JSON.stringify({client:'fake',access:'SECRET',expires:Date.now()+3600000});
 const ctx={g:{page:'models'},re(){},Be:()=>({arg:'DeepSeek'}),Fe:p=>p.arg+'Key',It:p=>p.arg+'Model',window:{addEventListener(){}},s:await invoke(),Fo:checked=>checked,G:o=>o,d:(tag,props,...children)=>({tag,props,children}),C(){},Wo(){},F:(_,b)=>invoke(b.op,b),he(){},Nt:async()=>true,u:{},crypto:require('node:crypto').webcrypto,URLSearchParams,btoa,location:{assign:url=>ctx.url=url}};
 for(const fn of ['Se','te','le','oe','ke','Oe'])ctx[fn]=(...args)=>args;
 vm.runInNewContext(fs.readFileSync(__dirname+'/panel.js','utf8'),ctx);
 assert(JSON.stringify(ctx.planCard()).includes('获取可用模型'));
 assert(!page.body.includes('套餐联网搜索')&&!page.body.includes('联网模型'));
 assert(page.body.includes('L("WebSearch",p?"1":"0")'));
 assert(!(await invoke('search',{enabled:true})).ok);
 await ctx.planAction('models');
 assert(JSON.stringify(ctx.planCard()).includes('Demo'));
 await ctx.planAction('enable',{model:'demo'});
 assert(ctx.s.plan.enabled);
 for(const WebSearch of ['1','0']){
   const saved=await run('/siri-llm/api/save','POST',{'x-siri-token':t,'Content-Type':'application/json'},JSON.stringify({set:{WebSearch}}));
   assert(JSON.parse(saved.body).ok);
   assert.equal((await invoke()).values.WebSearch,WebSearch);
   assert((await invoke()).plan.enabled);
 }
 assert.equal((await invoke()).plan.model,'demo');
 assert(!(await invoke('searchModel',{model:'unknown'})).ok);
 const set={Provider:'deepseek',DeepSeekKey:'sk-offline-test-1234567890'};
 ctx.s=JSON.parse((await run('/siri-llm/api/save','POST',{'x-siri-token':t,'Content-Type':'application/json'},JSON.stringify({set}))).body);
 assert(ctx.s.config.ok&&ctx.s.plan.enabled);
 assert(JSON.stringify(ctx.routeCard()).includes('切换到 DeepSeek'));
 await ctx.offerRoute({WebSearch:'1'});assert(ctx.s.plan.enabled);
 ctx.Nt=async()=>false;await ctx.offerRoute(set);assert(ctx.s.plan.enabled);
 ctx.Nt=async()=>true;await ctx.offerRoute(set);assert(!ctx.s.plan.enabled);
 assert((await invoke()).plan.signed);
 assert(JSON.stringify(ctx.routeCard()).includes('切换到 ChatGPT'));
 const ask=()=>run('/v1/sessions/responses','POST',{'user-agent':'Siri'},JSON.stringify({input:[{type:'message',message:{role:'user',content:'hello'}}]}),'request');
 await ask();
 const ds=requests.at(-1);
 assert.equal(new URL(ds.url).hostname,'api.deepseek.com');
 assert(JSON.stringify(ds.headers).includes(set.DeepSeekKey)&&!JSON.stringify(ds).includes('SECRET'));
 await ctx.switchRoute(false);assert(ctx.s.plan.enabled);
 await ask();
 const gpt=requests.at(-1);
 assert.equal(new URL(gpt.url).hostname,'api.openai.com');
 assert(JSON.stringify(gpt.headers).includes('SECRET')&&!JSON.stringify(gpt).includes(set.DeepSeekKey));
 await ctx.switchRoute(true);assert(!ctx.s.plan.enabled);
 await ctx.planAction('logout');
 assert(!ctx.s.plan.signed);
 await ctx.planAction('start');
 assert.equal(new URL(ctx.url).origin,'https://auth.openai.com');
 assert.equal(new URL(ctx.url).searchParams.get('code_challenge').length,43);
 console.log("PASS panel")
}
test(true).catch(e=>{console.error(e.message,e.stack.slice(-300));process.exitCode=1})
