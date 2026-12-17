function summary(){
  const a=read('session');
  return {enabled:!!read('enabled'),signed:!!a,known:!!read('registration'),model:a?.model,expires:a?.expires,expired:!!a&&a.expires<=Date.now()+30000,renew:!!a?.refresh}
}
async function handle(b){
  // Code exchange is restricted to the existing loopback callback.
  if(!['status','models','enable','disable','start','logout'].includes(b.op))return {ok:false,error:'不支持的操作'};
  try{
    const result=await action(b.op,b);
    return {ok:true,...result,plan:summary()}
  }catch(e){
    return {ok:false,error:/^[\u4e00-\u9fff]|^OpenAI 请求失败 HTTP \d+$/.test(e.message)?e.message:'请检查本机登录状态'}
  }
}
return {summary,handle}
