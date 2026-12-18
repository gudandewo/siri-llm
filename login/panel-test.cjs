const vm=require('vm'),fs=require('fs'),assert=require('assert');
async function test(q){
 let sample=null;
 const requests=[],db={},logs=[],store={read:k=>db[k],write:(v,k)=>(db[k]=v,true)};
 const run=(path,method='GET',headers={},body='',file='web')=>new Promise((resolve,reject)=>{
 const ctx={console:{log:(...a)=>logs.push(a)},$request:{url:'https://oauth2-open.qianwen.com'+path,method,headers,body},$done:r=>resolve(r?.response||r),...q?{$task:{fetch:async r=>(requests.push(r),sample||{statusCode:200,body:JSON.stringify({models:[{visibility:'list',slug:'demo',display_name:'Demo'}]})})},$prefs:{valueForKey:store.read,setValueForKey:store.write}}:{$environment:{'surge-version':undefined},$rocket:{},$httpClient:{},$persistentStore:store},setTimeout:(...args)=>setTimeout(...args).unref(),clearTimeout,TextEncoder,TextDecoder,crypto:global.crypto};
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
 const ctx={h:{page:'models'},ae(){},Fe:()=>({arg:'DeepSeek'}),ze:p=>p.arg+'Key',rt:p=>p.arg+'Model',window:{addEventListener(){}},l:await invoke(),Fo:checked=>checked,W:o=>o,d:(tag,props,...children)=>({tag,props,children}),C(){},tr(){},F:(_,b)=>invoke(b.op,b),Ae(){},Kt:async()=>true,u:{},crypto:require('node:crypto').webcrypto,URLSearchParams,btoa,location:{assign:url=>ctx.url=url}};
 for(const fn of ['Te','re','oe','ne','Oe','Ee','fe','it','be','U'])ctx[fn]=(...args)=>args;
 vm.runInNewContext(fs.readFileSync(__dirname+'/panel.js','utf8'),ctx);
 assert(JSON.stringify(ctx.planCard()).includes('获取可用模型'));
 assert(!page.body.includes('套餐联网搜索')&&!page.body.includes('联网模型'));
 assert(page.body.includes('用于 Siri 对话和视觉智能')&&page.body.includes('写作不使用搜索'));
 assert(page.body.includes('R("WebSearch",p?"1":"0")'));
 assert(!(await invoke('search',{enabled:true})).ok);
 await ctx.planAction('models');
 assert(JSON.stringify(ctx.planCard()).includes('Demo'));
 await ctx.planAction('enable',{model:'demo'});
 assert(ctx.l.plan.enabled);
 assert(JSON.stringify(ctx.planCard()).includes('套餐思考强度'));
 assert(!(await invoke('effort',{model:'demo',effort:'wrong'})).ok);
 assert(!(await invoke('effort',{model:'other',effort:'low'})).ok);
 await ctx.planAction('effort',{model:'demo',effort:'low'});
 assert.equal(ctx.l.plan.effort,'low');
 const control=(name)=>ctx.routeCard().flat(Infinity).find(x=>x?.text===name||x?.tag===name);
 sample={statusCode:200,body:JSON.stringify({models:[
   {visibility:'list',slug:'demo',display_name:'Demo'},
   {visibility:'list',slug:'second',display_name:'Second'},
   {visibility:'hidden',slug:'hidden',display_name:'Hidden'}]})};
 await control('切换 ChatGPT 模型').onclick();
 assert.equal(control('select').children.length,2);
 assert(control('select').children[0].props.selected);
 control('取消').onclick();assert.equal(ctx.l.plan.model,'demo');
 await control('切换 ChatGPT 模型').onclick();
 const rows=ctx.routeCard().flat(Infinity);
 rows.find(x=>x?.tag==='select').value='second';
 await rows.find(x=>x?.text==='确认切换').onclick();
 assert.equal((await invoke()).plan.model,'second');
 assert.equal(ctx.l.plan.effort,'auto');
 assert(!(await invoke('enable',{model:'hidden'})).ok);
 await ctx.planAction('enable',{model:'demo'});
 assert.equal(ctx.l.plan.effort,'low');
 sample=null;
 for(const WebSearch of ['1','0']){
   const saved=await run('/siri-llm/api/save','POST',{'x-siri-token':t,'Content-Type':'application/json'},JSON.stringify({set:{WebSearch,Policy:'测试策略组'}}));
   assert(JSON.parse(saved.body).ok);
   assert.equal((await invoke()).values.WebSearch,WebSearch);
   assert((await invoke()).plan.enabled);
 }
 assert.equal((await invoke()).plan.model,'demo');
 assert(!(await invoke('searchModel',{model:'unknown'})).ok);
 const set={Provider:'deepseek',DeepSeekKey:'sk-offline-test-1234567890'};
 ctx.l=JSON.parse((await run('/siri-llm/api/save','POST',{'x-siri-token':t,'Content-Type':'application/json'},JSON.stringify({set}))).body);
 assert(ctx.l.config.ok&&ctx.l.plan.enabled);
 assert(JSON.stringify(ctx.routeCard()).includes('切换到 DeepSeek'));
 await ctx.offerRoute({WebSearch:'1'});assert(ctx.l.plan.enabled);
 ctx.Kt=async()=>false;await ctx.offerRoute(set);assert(ctx.l.plan.enabled);
 ctx.Kt=async()=>true;await ctx.offerRoute(set);assert(!ctx.l.plan.enabled);
 assert((await invoke()).plan.signed);
 assert(JSON.stringify(ctx.routeCard()).includes('切换到 ChatGPT'));
 const ask=()=>run('/v1/sessions/responses','POST',{'user-agent':'Siri'},JSON.stringify({input:[{type:'message',message:{role:'user',content:'hello'}}]}),'request');
 await ask();
 const ds=requests.at(-1);
 assert.equal(ds.opts.policy,'测试策略组');
 assert.equal(new URL(ds.url).hostname,'api.deepseek.com');
 assert(JSON.stringify(ds.headers).includes(set.DeepSeekKey)&&!JSON.stringify(ds).includes('SECRET'));
 await ctx.switchRoute(false);assert(ctx.l.plan.enabled);
 await ask();
 const gpt=requests.at(-1);
 assert.deepEqual(JSON.parse(gpt.body).reasoning,{effort:'low'});
 assert.equal(gpt.opts.policy,'测试策略组');assert.equal(gpt.opts.redirection,false);
 assert(!gpt.body.includes('测试策略组')&&!JSON.stringify(gpt.headers).includes('测试策略组'));
 assert.equal(new URL(gpt.url).hostname,'api.openai.com');
 assert(JSON.stringify(gpt.headers).includes('SECRET')&&!JSON.stringify(gpt).includes(set.DeepSeekKey));
 const first=await invoke();
 assert.equal(first.plan.stats.fail,1);
 assert.equal(first.plan.history[0].model,'demo');
 const deep=first.stats;
 sample={statusCode:200,body:'data: '+JSON.stringify({type:'response.completed',response:{status:'completed',usage:{total_tokens:157},output:[{type:'message',content:[{type:'output_text',text:'PRIVATE_REPLY'}]}]}})+'\n\n'};
 for(let i=0;i<21;i++)await ask();
 sample=null;
 await ctx.planAction('status');
 assert.equal(ctx.l.plan.stats.ok,21);assert.equal(ctx.l.plan.stats.tokens,3297);
 assert.equal(ctx.l.plan.history.length,20);assert.equal(ctx.l.plan.history[0].tokens,157);
 assert(JSON.stringify(ctx.planStats()).includes('Token 用量'));
 assert(!JSON.stringify(ctx.planCard()).includes('chatgpt.com/settings/usage'));
 const key=Object.keys(db).find(k=>k.includes('QXLogin.v1.usage.'));
 assert(key&&!/SECRET|hello|PRIVATE_REPLY/.test(db[key]));
 const sessionKey='SiriLLM.QXLogin.v1.session',savedSession=db[sessionKey];
 db[sessionKey]=JSON.stringify({...JSON.parse(savedSession),sub:'other'});
 assert.equal((await invoke()).plan.history.length,0);db[sessionKey]=savedSession;
 await ctx.clearPlanStats();assert.equal(ctx.l.plan.history.length,0);
 assert.equal(ctx.l.plan.stats.tokens,0);assert.deepEqual((await invoke()).stats,deep);
 await ctx.switchRoute(true);assert(!ctx.l.plan.enabled);
 await ctx.planAction('logout');
 assert(!ctx.l.plan.signed);
 await ctx.planAction('start');
 assert.equal(new URL(ctx.url).origin,'https://auth.openai.com');
 assert.equal(new URL(ctx.url).searchParams.get('code_challenge').length,43);
 console.log("PASS panel")
}
test(true).catch(e=>{console.error(e.message,e.stack.slice(-300));process.exitCode=1})
