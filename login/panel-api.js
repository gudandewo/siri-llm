function summary(){
  const a=read('session');
  const usage=usageFor(a),records=usage.history||[];
  const recent=records.filter(x=>x.ok);
  const stats={ok:usage.ok||0,fail:usage.fail||0,tokens:usage.tokens||0,reported:usage.reported||0,
    average:recent.length?(recent.reduce((n,x)=>n+x.ms,0)/recent.length/1000).toFixed(1)+' 秒':'—'};
  const history=records.map(x=>({...un(x),tokens:x.tokens}));
  return {effort:a?.model&&read("effort."+a.model)||"auto",stats,history,enabled:!!read('enabled'),signed:!!a,known:!!read('registration'),model:a?.model,expires:a?.expires,expired:!!a&&a.expires<=Date.now()+30000,renew:!!a?.refresh}
}
async function handle(b){
  // Code exchange is restricted to the existing loopback callback.
  if(!['effort','clearUsage','status','models','enable','disable','start','logout'].includes(b.op))return {ok:false,error:'不支持的操作'};
  try{
    if(b.op==='effort'){
      const a=read('session');
      check(a?.model&&a.model===b.model&&read('enabled'),'请先启用当前套餐模型');
      check(['auto','low','medium','high'].includes(b.effort),'无效的思考强度');
      save('effort.'+a.model,b.effort);
      return {ok:true,plan:summary(),message:'已保存套餐思考强度'}
    }
    if(b.op==='clearUsage'){
      const a=read('session');check(a&&read('enabled'),'请先启用套餐');
      save(usageKey(a),null);
      return {ok:true,plan:summary(),message:'已清除本机套餐统计'}
    }
    const result=await action(b.op,b);
    return {ok:true,...result,plan:summary()}
  }catch(e){
    return {ok:false,error:/^[\u4e00-\u9fff]|^OpenAI 请求失败 HTTP \d+$/.test(e.message)?e.message:'请检查本机登录状态'}
  }
}
return {summary,handle}
