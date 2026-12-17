// Exercise the actual local HTML's handlers without a browser or live OpenAI access.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const code=fs.readFileSync(__dirname+'/page.html','utf8').split('<script>')[1].split('</script>')[0];
const fields={},doc={getElementById:id=>fields[id]??={replaceChildren(...v){this.value=v[0]?.value}}};
let auth,query='',signed=false,enabled=false;
async function fetch(url,opts){
 const b=JSON.parse(opts.body);assert.equal(url,'/siri-llm/api');assert.equal(opts.redirect,'error');
 let x={};
 if(b.op==='status')x={signed,enabled,model:'demo',expires:1893456000000};
 if(b.op==='start'){
   assert.equal(b.renew,undefined);
   x={params:{state:b.state},challenge:crypto.createHash('sha256').update(b.verifier).digest('hex')}
 }
 if(b.op==='finish'){assert.equal(b.state,auth.searchParams.get('state'));signed=true}
 if(b.op==='models')x={list:[['demo','Demo']]};
 if(b.op==='enable'){assert.equal(b.model,'demo');enabled=true}
 if(b.op==='logout'){signed=false;enabled=false}
 return {ok:true,json:async()=>x}
}
const open=async()=>{
 vm.runInNewContext(code,{crypto,document:doc,fetch,URLSearchParams,btoa,Option:class{constructor(name,value){this.value=value}},history:{replaceState(){query=''}},location:{pathname:query?'/siri-llm/callback':'/siri-llm/',search:query,assign(url){auth=new URL(url)}}});
 await new Promise(r=>setImmediate(r))
};
(async()=>{
 await open();await fields.start.onclick();assert.equal(auth.origin,'https://auth.openai.com');assert.equal(auth.searchParams.get('code_challenge').length,43);
 query='?code=fake&state='+auth.searchParams.get('state');await open();assert.ok(!query&&signed);
 await fields.models.onclick();await fields.enable.onclick();assert.match(fields.state.textContent,/套餐模式 · demo/);
 await fields.logout.onclick();assert.ok(!signed&&!enabled);console.log('PASS simulated UI actions')
})()
