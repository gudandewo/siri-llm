const LOCAL='http://127.0.0.1:9999', ROOT='/siri-llm/', CALLBACK=LOCAL+ROOT+'callback';
async function action(op,b){
  if(op==='status'){
    const a=read('session');
    return {signed:!!a,enabled:!!read('enabled'),model:a?.model,expires:a?.expires,known:!!read('registration')}
  }
  if(op==='start'){
    check(!read('session'),'请先退出当前账号');
    for(const x of [b.state,b.nonce,b.verifier])check(/^[a-f0-9]{64}$/.test(x));
    check(typeof BigInt==='function'&&/^[a-f0-9-]{36}$/.test(b.uuid));
    const host=read('host')||'urn:uuid:'+b.uuid;
    save('host',host);
    const reg=b.fresh?null:read('registration');
    const p={state:b.state,nonce:b.nonce,verifier:b.verifier,renew:b.renew===true,reg,until:Date.now()+600000};
    save('pending',p);
    const challenge=sha256(p.verifier);
    return {params:{client_id:reg?.client||'dynamic_agent_client',...(!reg&&{agent_name_hint:'Siri-LLM'}),ext_agent_host_id:host,
      response_type:'code',redirect_uri:CALLBACK,resource:API,scope:'openid profile email offline_access resource.invoke chatgpt.tokens.use.direct',
      state:p.state,nonce:p.nonce,code_challenge_method:'S256'},challenge}
  }
  if(op==='finish'){
    const p=read('pending');
    check(p&&p.until>Date.now()&&p.state===b.state&&!read('session'),'授权已过期或不匹配');
    save('pending',null);
    check(!b.error&&b.code,'未完成授权');
    const client=b.client_id||p.reg?.client;
    check(typeof client==='string'&&/^[a-zA-Z0-9_-]{3,256}$/.test(client)&&client!=='dynamic_agent_client'&&(!p.reg||client===p.reg.client));
    const t=await call(TOKEN,{grant_type:'authorization_code',client_id:client,code:b.code,code_verifier:p.verifier,redirect_uri:CALLBACK,resource:API});
    const sub=await identity(t.id_token,client,p.nonce);
    check(!p.reg||sub===p.reg.sub,'账号不匹配');
    const a={client,sub,...credentials(t,null,p.renew)};
    check(!read('session')&&!read('pending'));
    save('registration',{client,sub});save('enabled',false);save('session',a);
    return {ok:true}
  }
  if(op==='models'){
    const a=await session();
    const list=(await call(API+'/models',{},a.access)).models.filter(m=>m.visibility==='list'&&typeof m.slug==='string').map(m=>[m.slug,m.display_name||m.slug]);
    check(list.length,'当前账号没有可选模型');
    check(read('session')?.access===a.access);save('catalog',list.map(x=>x[0]));return {list}
  }
  if(op==='enable'){
    const a=await session();check(read('catalog')?.includes(b.model),'请先刷新模型列表');
    save('session',{...a,model:b.model});save('enabled',true);return {ok:true}
  }
  if(op==='disable'){save('enabled',false);return {ok:true}}
  if(op==='logout'){
    const a=read('session');save('enabled',false);save('pending',null);save('session',null);save('catalog',null);
    if(!a?.refresh)return {message:'已退出本机。如需撤销应用授权，请前往 ChatGPT 设置。'};
    try{
      const d=await call(AUTH+'/.well-known/openid-configuration');
      check(d.issuer===AUTH&&typeof d.revocation_endpoint==='string'&&/^https:\/\/auth\.openai\.com\/[a-zA-Z0-9/_-]+$/.test(d.revocation_endpoint));
      await call(d.revocation_endpoint,{token:a.refresh,token_type_hint:'refresh_token',client_id:a.client});
      return {message:'本机已退出，续期授权已撤销。'}
    }catch{return {message:'本机已退出。远程撤销未确认，请在 ChatGPT 设置中断开授权。'}}
  }
  throw Error('未知操作')
}
function reply(status,body,html=false){
  $done({status:'HTTP/1.1 '+status,headers:{'Content-Type':(html?'text/html':'application/json')+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'},body:html?body:JSON.stringify(body)})
}
async function route(){
  const h=Object.fromEntries(Object.entries($request.headers||{}).map(([k,v])=>[k.toLowerCase(),v]));
  const path=String($request.path||$request.url).replace(/^http:\/\/127\.0\.0\.1:9999/,'').split('?')[0];
  if((h.host||h[':authority'])!=='127.0.0.1:9999'||!path.startsWith(ROOT))return reply('403 Forbidden',{});
  if((path===ROOT||path===ROOT+'callback')&&!$request.body)return reply('200 OK',PAGE,true);
  if(h.origin!==LOCAL||h['x-siri-local']!=='1'||path!==ROOT+'api'||typeof $request.body!=='string'||$request.body.length>16384)return reply('403 Forbidden',{});
  try{const b=JSON.parse($request.body);reply('200 OK',await action(b.op,b))}
  catch(e){reply('400 Bad Request',{error:/^[\u4e00-\u9fff]|^OpenAI 请求失败 HTTP \d+$|^圈 X 存储失败$/.test(e.message)?e.message:'授权验证失败，请重试'})}
}
route().catch(()=>reply('500 Internal Server Error',{}))
