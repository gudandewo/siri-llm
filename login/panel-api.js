function summary(){
  const a=read('session');
  return {search:read('search')!==false,enabled:!!read('enabled'),signed:!!a,known:!!read('registration'),model:a?.model,searchModel:a?.searchModel,expires:a?.expires,expired:!!a&&a.expires<=Date.now()+30000,renew:!!a?.refresh}
}
async function handle(b){
  // Code exchange is restricted to the existing loopback callback.
  if(!['searchModel','search','status','models','enable','disable','start','logout'].includes(b.op))return {ok:false,error:'不支持的操作'};
  try{
    if(b.op==='searchModel'){
      const a=read('session');
      check(a?.access && typeof b.model==='string' && (b.model===''||read('catalog')?.includes(b.model)),'请先刷新模型列表');
      save('session',{...a,searchModel:b.model});
      return {ok:true,plan:summary(),message:'已保存联网模型'}
    }
    if(b.op==='search'){
      check(typeof b.enabled==='boolean');
      save('search',b.enabled);return {ok:true,plan:summary(),message:b.enabled?'已开启套餐联网搜索':'已关闭套餐联网搜索'}
    }
    const result=await action(b.op,b);
    return {ok:true,...result,plan:summary()}
  }catch(e){
    return {ok:false,error:/^[\u4e00-\u9fff]|^OpenAI 请求失败 HTTP \d+$/.test(e.message)?e.message:'请检查本机登录状态'}
  }
}
return {summary,handle}
