// Inserted into the existing settings page. Only display metadata, never OAuth tokens.
let planBusy=false,planOptions=[],planRenew=false;
function planStats(){
  const r=l.plan.stats,total=r.ok+r.fail,rate=total?Math.round(100*r.ok/total):null;
  return ne({title:"数据",hint:"本机 · ChatGPT 套餐",action:be("刷新",()=>planAction("status"))},
    d("div",{class:"stats"},
      it("成功率",rate===null?"—":rate+"%",total?"成功 "+r.ok+" 次 · 失败 "+r.fail+" 次":"还没有请求",rate===null?null:U(rate,rate>=90?"good":rate>=60?"warn":"bad")),
      it("请求",String(total),"本机累计"),
      it("Token 用量",r.reported?r.tokens.toLocaleString():"—",r.reported?"已返回用量的 "+r.reported+" 次":"等待接口返回用量"),
      it("平均耗时",r.average,"最近成功的请求")))
}
async function clearPlanStats(){
  if(await Kt("清除套餐统计？","仅清除当前账号在本机的请求统计和记录。官方用量及 API Key 记录不变。",{confirm:"清除",danger:true}))await planAction("clearUsage")
}
function planPicker(p){
  if(!p.signed||p.expired&&!p.renew)return [];
  const button=(text,onclick,primary=false)=>W({text,onclick,primary,disabled:planBusy});
  if(!planOptions.length)return [Ee(button(planBusy?"处理中…":p.model?"切换 ChatGPT 模型":"获取可用模型",()=>planAction("models"),true))];
  const pick=d("select",{"aria-label":"ChatGPT 模型",disabled:planBusy,style:"width:100%;min-width:0;font:inherit;color:inherit;background:transparent;border:0"},
    ...planOptions.map(([id,name])=>d("option",{value:id,selected:id===p.model},name)));
  return [oe(pick),Ee(button("取消",()=>{planOptions=[];planRefresh()}),
    button(p.enabled?"确认切换":"启用所选模型",()=>planAction("enable",{model:pick.value}),true))];
}
function routeCard(){
  const p=l.plan,c=l.config;
  if(!p?.signed&&!p?.enabled)return null;
  const current=p.enabled?"ChatGPT · "+(p.model||"需登录"):c.ok?c.label+" · "+c.model:"API Key 未配置";
  const canResume=p.signed&&p.model&&(!p.expired||p.renew);
  const target=p.enabled?c.ok&&c.label:canResume&&"ChatGPT";
  return ne({title:"当前使用",hint:current},
    ...planPicker(p),
    target&&!planOptions.length?Ee(W({text:"切换到 "+target,primary:true,disabled:planBusy,onclick:()=>switchRoute(p.enabled)})):null,
    Oe(p.enabled?"下方是 API Key 配置。修改后请先保存，切换时会保留 ChatGPT 登录。":"下方配置用于当前问答。可在概览管理 ChatGPT 账号。"))
}
async function switchRoute(toAPI){
  if(Object.keys(u).length){Ae("请先保存或撤销修改","bad");return}
  if(toAPI&&!l.config.ok){Ae("请先配置服务商和密钥","bad");return}
  await planAction(toAPI?"disable":"enable",toAPI?{}:{model:l.plan.model})
}
async function offerRoute(changes){
  if(!l.plan?.enabled||!l.config.ok)return;
  const provider=Fe();
  if(!["Provider",ze(provider),rt(provider),"RelayURL"].some(k=>Object.hasOwn(changes,k)))return;
  if(await Kt("切换到 "+l.config.label+"？","已保存 "+l.config.model+"。切换后使用该服务商的 API Key，保留 ChatGPT 登录。",{confirm:"切换"}))await switchRoute(true)
}
function planRefresh(){
  if(h.page==="models"){tr();ae();return}
  C("plan");C("hero");C("stats");C("history");tr()
}
async function planAction(op,extra={}){
  if(planBusy)return;
  if(op==="logout"&&!await Kt("退出 ChatGPT？","会清除本机登录凭证并恢复 API Key 模式。",{confirm:"退出",danger:true}))return;
  if(["start","enable","disable"].includes(op)&&Object.keys(u).length){Ae("请先保存当前修改","bad");return}
  planBusy=true;C("plan");C("route");
  try{
    if(op==="start"){
      const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");
      extra={...extra,uuid:crypto.randomUUID(),state:random(),nonce:random(),verifier:random(),renew:planRenew}
    }
    const res=await F("plan",{op,...extra});
    if(!res.ok){Ae(res.error||"操作失败，请重新打开面板","bad");return}
    if(op==="start"){
      const args=res.params;
      if(args.redirect_uri!=="http://127.0.0.1:9999/siri-llm/callback"||args.state!==extra.state||args.resource!=="https://api.openai.com/v1")throw Error();
      args.code_challenge=btoa(String.fromCharCode(...res.challenge.match(/../g).map(n=>parseInt(n,16)))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
      location.assign("https://auth.openai.com/api/accounts/authorize?"+new URLSearchParams(args));return
    }
    l.plan=res.plan;
    planOptions=op==="models"?res.list:[];
    if(op==="logout")planRenew=false;
    if(op!=="status")Ae(res.message||({enable:"已启用 ChatGPT 套餐",disable:l.config?.ok?"已切换到 "+l.config.label:"已切回 API Key",models:"请选择模型",logout:"已退出"})[op])
  }catch{Ae("请打开本机登录页重试","bad")}
  finally{planBusy=false;if(l)planRefresh()}
}
function planCard(){
  const p=l.plan;if(!p)return null;
  const btn=(text,onclick,primary=false)=>W({text,onclick,primary,disabled:planBusy});
  const rows=[Te("当前模式",p.enabled?"ChatGPT 套餐":"API Key")];
  if(p.signed){
    if(p.model)rows.push(Te("套餐模型",p.model));
    if(p.enabled&&p.model){
      const effort=d("select",{"aria-label":"套餐思考强度",disabled:planBusy,style:"font:inherit;color:inherit;background:transparent;border:0",onchange:event=>planAction("effort",{model:p.model,effort:event.target.value})},
        ...[["auto","自动"],["low","低"],["medium","中"],["high","高"]].map(([value,label])=>d("option",{value,selected:value===p.effort},label)));
      rows.push(Te("套餐思考强度",effort))
    }
    rows.push(Te("访问凭证",p.expired?(p.renew?"待续期":"已过期"):new Date(p.expires).toLocaleString()));
    if(!p.expired||p.renew){
      rows.push(...planPicker(p));
      if(!p.enabled&&p.model&&!planOptions.length)rows.push(Ee(btn("启用 ChatGPT 套餐",()=>planAction("enable",{model:p.model}),true)))
    }
    if(p.enabled)rows.push(Ee(btn(l.config?.ok?"切换到 "+l.config.label+"（API Key）":"切回 API Key 模式",()=>planAction("disable"))));
    rows.push(Ee(W({text:"退出 ChatGPT",danger:true,disabled:planBusy,onclick:()=>planAction("logout")})))
  }else{
    rows.push(oe(d("label",{},d("input",{type:"checkbox",checked:planRenew,onchange:event=>{planRenew=event.target.checked}})," 保存续期凭证，到期按需续期")));
    rows.push(Ee(btn("Continue with ChatGPT",()=>planAction("start"),true)));
    if(p.known)rows.push(Ee(btn("使用其他账号",()=>planAction("start",{fresh:true}))))
  }
  return ne({title:"ChatGPT 账号",hint:planBusy?"处理中…":p.signed?"已登录":"未登录 · 可选用符合条件的套餐额度",action:W({text:"刷新",small:true,disabled:planBusy,onclick:()=>planAction("status")})},
    re(rows),Oe(p.signed?(p.expired&&!p.renew?"请退出后重新授权。":"套餐模式仅接管 Siri、写作和识图。原版模型测试仍使用 API Key。"):"请先启用本机 HTTP Backend。凭证保存在圈 X 共享脚本存储中，仅在信任其他脚本时登录。"),
    d("a",{href:"http://127.0.0.1:9999/siri-llm/",class:"link",rel:"noreferrer"},"打开本机登录页 ↗"))
}
window.addEventListener("pageshow",ev=>{if(ev.persisted&&l)planAction("status")});
