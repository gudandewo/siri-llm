// Inserted into the existing settings page. Only display metadata, never OAuth tokens.
let planBusy=false,planOptions=[],planRenew=false;
function planRefresh(){
  C("plan");C("hero");C("stats");C("history");Wo()
}
async function planAction(op,extra={}){
  if(planBusy)return;
  if(op==="logout"&&!await Nt("退出 ChatGPT？","会清除本机登录凭证并恢复 API Key 模式。",{confirm:"退出",danger:true}))return;
  if(op==="start"&&Object.keys(u).length){he("请先保存当前修改","bad");return}
  planBusy=true;C("plan");
  try{
    if(op==="start"){
      const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,"0")).join("");
      extra={...extra,uuid:crypto.randomUUID(),state:random(),nonce:random(),verifier:random(),renew:planRenew}
    }
    const res=await F("plan",{op,...extra});
    if(!res.ok){he(res.error||"操作失败，请重新打开面板","bad");return}
    if(op==="start"){
      const args=res.params;
      if(args.redirect_uri!=="http://127.0.0.1:9999/siri-llm/callback"||args.state!==extra.state||args.resource!=="https://api.openai.com/v1")throw Error();
      args.code_challenge=btoa(String.fromCharCode(...res.challenge.match(/../g).map(n=>parseInt(n,16)))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
      location.assign("https://auth.openai.com/api/accounts/authorize?"+new URLSearchParams(args));return
    }
    s.plan=res.plan;
    planOptions=op==="models"?res.list:[];
    if(op==="logout")planRenew=false;
    if(op!=="status")he(res.message||({enable:"已启用 ChatGPT 套餐",disable:"已切回 API Key",models:"请选择模型",logout:"已退出"})[op])
  }catch{he("请打开本机登录页重试","bad")}
  finally{planBusy=false;if(s)planRefresh()}
}
function planCard(){
  const p=s.plan;if(!p)return null;
  const btn=(text,onclick,primary=false)=>G({text,onclick,primary,disabled:planBusy});
  const rows=[Se("当前模式",p.enabled?"ChatGPT 套餐":"API Key")];
  if(p.signed){
    rows.push(le("套餐联网搜索",Fo(p.search!==false,"套餐联网搜索",enabled=>planAction("search",{enabled}))));
    rows.push(ke("开启后，新闻、热搜和明确要求联网的提问会调用 OpenAI 网页搜索。关闭后套餐不调用搜索。"));
    if(p.search)rows.push(Se("联网模型",p.searchModel||"跟随套餐模型"));
    if(p.model)rows.push(Se("套餐模型",p.model));
    rows.push(Se("访问凭证",p.expired?(p.renew?"待续期":"已过期"):new Date(p.expires).toLocaleString()));
    if(!p.expired||p.renew){
      if(planOptions.length){
        const pick=d("select",{"aria-label":"ChatGPT 模型",style:"width:100%;font:inherit;color:inherit;background:transparent;border:0"},...planOptions.map(([id,name])=>d("option",{value:id,selected:id===p.model},name)));
        rows.push(le(pick),Oe(btn("启用所选模型",()=>planAction("enable",{model:pick.value}),true)))
        if(p.search){
          const search=d("select",{"aria-label":"联网模型",style:"width:100%;font:inherit;color:inherit;background:transparent;border:0"},...[["","跟随套餐模型"],...planOptions].map(([id,name])=>d("option",{value:id,selected:id===(p.searchModel||"")},name)));
          rows.push(ke("仅用于新闻、热搜和明确要求联网的文字提问。"),le(search),Oe(btn("保存联网模型",()=>planAction("searchModel",{model:search.value}))))
        }
      }else rows.push(Oe(btn(p.model?"更换套餐或联网模型":"获取可用模型",()=>planAction("models"),!p.enabled)));
      if(!p.enabled&&p.model&&!planOptions.length)rows.push(Oe(btn("启用 ChatGPT 套餐",()=>planAction("enable",{model:p.model}),true)))
    }
    if(p.enabled)rows.push(Oe(btn("切回 API Key 模式",()=>planAction("disable"))));
    rows.push(Oe(G({text:"退出 ChatGPT",danger:true,disabled:planBusy,onclick:()=>planAction("logout")})))
  }else{
    rows.push(le(d("label",{},d("input",{type:"checkbox",checked:planRenew,onchange:event=>{planRenew=event.target.checked}})," 保存续期凭证，到期按需续期")));
    rows.push(Oe(btn("Continue with ChatGPT",()=>planAction("start"),true)));
    if(p.known)rows.push(Oe(btn("使用其他账号",()=>planAction("start",{fresh:true}))))
  }
  return oe({title:"ChatGPT 账号",hint:planBusy?"处理中…":p.signed?"已登录":"未登录 · 可选用符合条件的套餐额度",action:G({text:"刷新",small:true,disabled:planBusy,onclick:()=>planAction("status")})},
    te(rows),ke(p.signed?(p.expired&&!p.renew?"请退出后重新授权。":"套餐模式仅接管 Siri、写作和识图。原版模型测试仍使用 API Key。"):"请先启用本机 HTTP Backend。凭证保存在圈 X 共享脚本存储中，仅在信任其他脚本时登录。"),
    d("a",{href:"http://127.0.0.1:9999/siri-llm/",class:"link",rel:"noreferrer"},"打开本机登录页 ↗"))
}
window.addEventListener("pageshow",ev=>{if(ev.persisted&&s)planAction("status")});
