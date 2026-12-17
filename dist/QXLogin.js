(()=>{"use strict";
const PAGE="<!doctype html><html lang=\"zh-CN\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Siri-LLM · ChatGPT</title>\n<style>\n:root{color-scheme:light dark;font:16px/1.6 system-ui}body{margin:8vh auto;padding:0 22px;max-width:450px}\nh1{font-size:27px;margin:8px 0}small,p,label{font-size:14px;opacity:.8}[hidden]{display:none!important}button,select{display:block;width:100%;font:inherit;border:1px solid #8886;padding:12px;border-radius:14px;margin:14px 0}button{cursor:pointer}button:disabled{opacity:.45}\n.primary{color:Canvas;background:CanvasText}a{color:#2685db}#msg{color:#c67a18}aside{padding:14px;border:1px solid #8886;border-radius:15px}\n</style>\n<small>SIRI-LLM　/　QUANTUMULT X</small><h1>使用 ChatGPT 套餐</h1>\n<p>符合条件的 Plus、Pro 账号可使用套餐额度或可用点数。只在 OpenAI 官方页面登录。本页不收集密码。</p>\n<aside id=\"state\">正在读取本机状态…</aside><div id=\"msg\" role=\"status\"></div>\n<section id=\"guest\" hidden>\n<p>授权保存在圈 X 的共享脚本存储中，同一客户端的其他脚本可能读取。仅在信任所有脚本时使用。默认不保存续期凭证。</p>\n<label><input id=\"renew\" type=\"checkbox\"> 保存续期凭证，到期按需续期</label>\n<button id=\"start\" class=\"primary\">Continue with ChatGPT</button>\n<button id=\"fresh\" hidden>注册其他账号或工作区</button></section>\n<section id=\"member\" hidden>\n<button id=\"models\">获取可用模型</button><select id=\"model\" aria-label=\"ChatGPT 模型\" hidden></select>\n<button class=\"primary\" id=\"enable\" disabled>启用 ChatGPT 套餐</button>\n<button id=\"disable\">切回原版 API Key 模式</button><button id=\"logout\">退出并清除本机凭证</button></section>\n<p>套餐模式接管 Siri、写作和识图请求。接口失败时不会自动改用 API Key。套餐用量与授权请在 <a href=\"https://chatgpt.com/\" rel=\"noreferrer\">ChatGPT 设置</a> 中管理。</p>\n<script>\nconst el=id=>document.getElementById(id);\nasync function api(op,data={}){\n const r=await fetch('/siri-llm/api',{method:'POST',redirect:'error',credentials:'omit',headers:{'Content-Type':'application/json','X-Siri-Local':'1'},body:JSON.stringify({op,...data})});\n const x=await r.json();if(!r.ok)throw Error(x.error||'本机请求失败');return x\n}\nlet busy=false;\nasync function run(fn){\n if(busy)return;busy=true;el('msg').textContent='处理中…';\n try{el('msg').textContent=await fn()||''}catch(e){el('msg').textContent=e.message}finally{busy=false}\n}\nasync function show(){\n const s=await api('status');el('guest').hidden=s.signed;el('member').hidden=!s.signed;el('fresh').hidden=!s.known;\n el('state').textContent=(s.enabled?'套餐模式 · '+(s.model||'需重新登录'):'原版 API Key 模式')+(s.signed?' · 已登录，访问凭证到期时间 '+new Date(s.expires).toLocaleString():' · 未登录');\n}\nasync function start(fresh){\n const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');\n const {params,challenge}=await api('start',{fresh,uuid:crypto.randomUUID(),renew:el('renew').checked,state:random(),nonce:random(),verifier:random()});\n params.code_challenge=btoa(String.fromCharCode(...challenge.match(/../g).map(v=>parseInt(v,16)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');\n location.assign('https://auth.openai.com/api/accounts/authorize?'+new URLSearchParams(params))\n}\nel('start').onclick=()=>run(()=>start(false));el('fresh').onclick=()=>run(()=>start(true));\nel('models').onclick=()=>run(async()=>{\n const {list}=await api('models');el('model').replaceChildren(...list.map(([id,name])=>new Option(name,id)));\n el('model').hidden=false;el('enable').disabled=false\n});\nfor(const op of ['enable','disable','logout'])el(op).onclick=()=>run(async()=>{\n const x=await api(op,{model:el('model').value});if(op==='logout'){el('enable').disabled=true;el('model').replaceChildren();el('model').hidden=true}\n await show();return x.message||'已切换'\n});\nrun(async()=>{\n if(location.pathname.endsWith('/callback')){\n  const q=new URLSearchParams(location.search);history.replaceState(null,'','/siri-llm/');\n  try{await api('finish',{state:q.get('state'),code:q.get('code'),error:q.get('error'),client_id:q.get('client_id')})}finally{await show()}\n  return '授权成功。请获取模型并选择启用。'\n }\n await show()\n});\n</script></html>\n";
// Shared by the local QX controller and the Siri request handler. No URL from a model or user receives credentials.
const AUTH='https://auth.openai.com', API='https://api.openai.com/v1';
const TOKEN=AUTH+'/api/accounts/oauth/token';
const key=k=>'SiriLLM.QXLogin.v1.'+k;
function read(k){return JSON.parse($prefs.valueForKey(key(k))||'null')}
function save(k,v){if(!$prefs.setValueForKey(JSON.stringify(v),key(k)))throw Error('圈 X 存储失败')}
function check(ok,msg='验证失败，请重新登录'){if(!ok)throw Error(msg)}
const form=obj=>Object.entries(obj).map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
async function call(url,fields={},bearer='',json=false,remainingMs){
  check([TOKEN,AUTH+'/.well-known/openid-configuration',AUTH+'/.well-known/jwks.json',AUTH+'/api/accounts/oauth/revoke',API+'/models',API+'/responses'].includes(url) || url.startsWith(AUTH+'/') && fields.token_type_hint==='refresh_token');
  check(!bearer || url===API+'/models'||url===API+'/responses');
  const post=Object.keys(fields).length>0;
  const headers={Accept:json?'text/event-stream':'application/json'};
  if(bearer)headers.Authorization='Bearer '+bearer;
  if(post)headers['Content-Type']=json?'application/json':'application/x-www-form-urlencoded';
  let r;
  const started=Date.now();
  const stage=url===API+'/responses'?(fields.tools?'联网请求':'普通问答'):url===API+'/models'?'模型列表':fields.grant_type==='refresh_token'?'授权续期':'账号服务';
  const request={url,headers,method:post?'POST':'GET',opts:{redirection:false},...(post?{body:json?JSON.stringify(fields):form(fields)}:{})};
  let timer;
  if(remainingMs){
    request.timeout=remainingMs();
    check(request.timeout>0,'已达到设置的最多等待时间，未发送模型请求');
  }
  try{
    const pending=$task.fetch(request);
    // A script deadline cannot override an earlier native transport timeout.
    r=remainingMs?await Promise.race([pending,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('timeout')),request.timeout)
    })]):await pending;
  }
  catch(e){
    // Never return raw transport errors: they may contain headers or the request body.
    const detail=[e?.error,e?.message,e?.code,typeof e==='string'?e:''].join(' ');
    const reason=/timed?\s*out|timeout|超时|-1001/i.test(detail)?'超时':
      /dns|resolve|找不到主机|-1003|-1006/i.test(detail)?'域名解析失败':
      /certificate|ssl|tls|证书|-120[0-6]/i.test(detail)?'安全连接失败':
      /reset|lost|断开|-1005/i.test(detail)?'连接中断':
      /offline|not connected|-1009/i.test(detail)?'网络离线':'未收到 HTTP 响应';
    const limit=remainingMs&&reason==='超时'?'，请求时限 '+request.timeout/1000+' 秒':'';
    throw Error(stage+reason+'（'+((Date.now()-started)/1000).toFixed(1)+' 秒'+limit+'）')
  }finally{if(timer!=null&&typeof clearTimeout==='function')clearTimeout(timer)}
  if(r.statusCode!==200){
    const status=Number(r.statusCode);
    if(json&&fields.tools&&[400,403,422].includes(status)){
      const param=String((()=>{try{return JSON.parse(r.body).error.param}catch{return ''}})());
      // Only retry an explicit parameter rejection. Never resubmit a timeout.
      if(status===400 && /^reasoning(?:\.|$)/.test(param)&&fields.reasoning){
        const {reasoning,...compatible}=fields;
        return call(url,compatible,bearer,json,remainingMs)
      }
      if(status===400&&param.endsWith('search_context_size')&&fields.tools[0]?.search_context_size){
        const tools=fields.tools.map(({search_context_size,...rest})=>rest);
        return call(url,{...fields,tools},bearer,json,remainingMs)
      }
      const field=/^tools/.test(param)?'搜索工具':/^tool_choice/.test(param)?'工具选择':/^reasoning/.test(param)?'推理设置':'请求';
      throw Error('联网'+field+'被拒绝（HTTP '+status+'）')
    }
    const err=Error(status===429?'已达到用量限制，请在 ChatGPT 管理用量':status===401?'授权已失效，请重新登录':'OpenAI 请求失败 HTTP '+status);
    err.invalid=status===400&&/invalid_grant/.test(r.body||''); throw err
  }
  if(json)return r.body;
  try{return r.body?JSON.parse(r.body):{}}catch{throw Error('OpenAI 响应格式异常')}
}
function credentials(t,old,renew){
  const scopes=typeof t.scope==='string'?t.scope.split(/\s+/):old?.scopes;
  check(scopes?.includes('chatgpt.tokens.use.direct')&&scopes.includes('resource.invoke'),'没有获得 ChatGPT 套餐权限');
  check(/^bearer$/i.test(t.token_type)&&typeof t.access_token==='string'&&t.access_token&&Number.isFinite(t.expires_in)&&t.expires_in>0);
  if(renew)check(typeof t.refresh_token==='string'&&t.refresh_token,'未获得续期凭证，请关闭自动续期后重试');
  return {scopes,access:t.access_token,expires:Date.now()+t.expires_in*1000,refresh:renew?t.refresh_token:null}
}
async function session(){
  const a=read('session');check(a?.access,'请先登录 ChatGPT');
  if(a.expires>Date.now()+30000)return a;
  check(a.refresh,'登录已到期，请重新登录');
  check(!(read('busy')>Date.now()),'正在续期，请稍后重试');
  save('busy',Date.now()+90000);
  try{
    check(read('session')?.access===a.access);
    const t=await call(TOKEN,{grant_type:'refresh_token',client_id:a.client,refresh_token:a.refresh,resource:API});
    const current=read('session');check(current?.access===a.access);
    const updated={...current,...credentials(t,a,true)};
    save('session',updated);return updated
  }catch(e){
    if(e.invalid&&read('session')?.access===a.access)save('session',null);
    throw e
  }finally{save('busy',0)}
}
// QX JavaScriptCore has no guaranteed Web Crypto. Strict RS256 verification of public OpenID signatures only.
function bytes(str){
  check(typeof str==='string'&&/^[A-Za-z0-9_-]+$/.test(str)&&str.length%4!==1);
  let x=0,n=0,out=[];
  for(const c of str){
    x=(x<<6)|'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c);n+=6;
    if(n>=8){n-=8;out.push((x>>>n)&255)}
  }
  check((x&((1<<n)-1))===0);return out
}
const hex=a=>a.map(v=>v.toString(16).padStart(2,'0')).join('');
function decode(str){return JSON.parse(decodeURIComponent(bytes(str).map(b=>'%'+hex([b])).join('')))}
function sha256(ascii){
  const a=Array.from(ascii,c=>c.charCodeAt(0)),bits=a.length*8;
  a.push(128);while(a.length%64!==56)a.push(0);
  a.push(0,0,0,0,bits>>>24,(bits>>>16)&255,(bits>>>8)&255,bits&255);
  const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const rot=(x,s)=>(x>>>s)|(x<<(32-s));
  for(let j=0;j<a.length;j+=64){
    let [A,B,C,D,E,F,G,I]=H,w=[];
    for(let i=0;i<64;i++){
      let p=j+i*4,x=w[i-15],y=w[i-2];
      w[i]=i<16?(a[p]<<24)|(a[p+1]<<16)|(a[p+2]<<8)|a[p+3]:
       (w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10)))|0;
      const t=I+(rot(E,6)^rot(E,11)^rot(E,25))+((E&F)^(~E&G))+K[i]+w[i];
      const u=(rot(A,2)^rot(A,13)^rot(A,22))+((A&B)^(B&C)^(A&C));
      [A,B,C,D,E,F,G,I]=[(t+u)|0,A,B,C,(D+t)|0,E,F,G]
    }
    ;[A,B,C,D,E,F,G,I].forEach((v,i)=>H[i]=(H[i]+v)|0)
  }
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')
}
async function identity(token,client,nonce){
  check(typeof token==='string'&&token.length<32768&&token.split('.').length===3);
  const [h,p,s]=token.split('.'),head=decode(h);
  check(head.alg==='RS256'&&typeof head.kid==='string'&&head.kid&&!head.crit);
  const keys=(await call(AUTH+'/.well-known/jwks.json')).keys.filter(k=>k.kid===head.kid);
  const k=keys[0];check(keys.length===1&&k.kty==='RSA'&&k.e==='AQAB'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')&&(!k.key_ops||k.key_ops.includes('verify')));
  const mod=bytes(k.n),sig=bytes(s);
  check(mod.length>=256&&mod.length<=1024&&mod[0]>=128&&sig.length===mod.length);
  const n=BigInt('0x'+hex(mod)),v=BigInt('0x'+hex(sig));check(v<n);
  let z=v;for(let i=0;i<16;i++)z=z*z%n;
  const digest='3031300d060960864801650304020105000420'+sha256(h+'.'+p);
  check((z*v%n).toString(16).padStart(mod.length*2,'0')==='0001'+'ff'.repeat(mod.length-3-digest.length/2)+'00'+digest);
  const t=decode(p),now=Date.now()/1000;
  check(t.iss===AUTH&&t.nonce===nonce&&typeof t.sub==='string'&&t.sub&&Number.isFinite(t.exp)&&t.exp>now&&Number.isFinite(t.iat)&&t.iat<=now+30&&(!t.nbf||t.nbf<=now+30));
  check((t.aud===client||Array.isArray(t.aud)&&t.aud.includes(client)&&(t.aud.length===1||t.azp===client))&&(!t.azp||t.azp===client));
  return t.sub
}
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

})();
