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
