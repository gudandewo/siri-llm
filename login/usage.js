// Account-specific, on-device counters. No text, URLs, keys or raw error details.
function usageKey(a){
  return 'usage.'+sha256(encodeURIComponent(a.sub||a.client))
}
function usageFor(a){
  try{return a&&read(usageKey(a))||{}}catch{return {}}
}
function recordUsage(a,event){
  try{
    if(!a||usageKey(read('session'))!==usageKey(a))return;
    const old=usageFor(a),cost=event.tokens;
    const measured=Number.isSafeInteger(cost)&&cost>=0;
    save(usageKey(a),{
      ok:(old.ok||0)+Number(event.ok),fail:(old.fail||0)+Number(!event.ok),
      tokens:(old.tokens||0)+(measured?cost:0),reported:(old.reported||0)+Number(measured),
      history:[{...event,tokens:measured?cost:null},...(old.history||[])].slice(0,20)
    })
  }catch{} // A full local store must not discard a model reply.
}
