from pathlib import Path
import json
p=Path(__file__).resolve().parent
root=p.parent
import subprocess
def read(n):return (p/n).read_text()
common=read('session.js')
def patch(file,a,b):
 n='SiriLLM.'+file+'.js'
 s=subprocess.check_output(['git','show','6ec17cc78da92356b36da034aa24fb8ee168b3fc:dist/'+n],cwd=root).decode()
 assert s.count(a)==1
 (root/'dist'/n).write_text('// Modified by gudandewo for optional QX ChatGPT login. See LICENSE and NOTICE.\n'+s.replace(a,b))
patch('request','}go();})();','}\n{\n' +common+read('verify.js').split('async function identity')[0]+read('usage.js')+read('inference.js')+'\n}})();')
# Keep all credentials inside the QX script. Only the local HTTP service receives the OAuth callback.
bridge='const planBridge=(()=>{\n'+common+read('verify.js')+read('controller.js').split('function reply(')[0]+read('usage.js')+read('panel-api.js')+'\n})();\n'
patch('web','var Oo={state:',bridge+'var Oo={plan:planBridge.handle,state:')
w=root/'dist/SiriLLM.web.js'
s=w.read_text()
def change(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b)
change('return{ok:!0,version:wi,values:n','return{plan:planBridge.summary(),ok:!0,version:wi,values:n')
change('function ca(e){"use strict";','function ca(e){"use strict";\n'+read('panel.js')+'\n')
change('cards:["hero","stats","takeover","history"]','cards:["plan","hero","stats","takeover","history"]')
change('Ja={hero:La,stats:Ma,takeover:Ca,history:Na','Ja={plan:planCard,hero:()=>s.plan?.enabled?d("span",{}):La(),stats:()=>s.plan?.enabled?planStats():Ma(),takeover:Ca,history:Na')
change('$a=()=>{if(!s.config.ok)', '$a=()=>{if(s.plan?.enabled)return s.plan.expired&&!s.plan.renew?{text:"需登录",tone:"warn"}:{text:"套餐模式",tone:"good"};if(!s.config.ok)')
change('s.config.label?s.config.label+', 's.plan?.enabled?"ChatGPT · "+(s.plan.model||"请登录"):s.config.label?s.config.label+')
change('if(!s||!s.status.balanceSupported)return','if(!s||s.plan?.enabled||!s.status.balanceSupported)return')
change('fetch("api/"+r,{method:"POST"', 'fetch("api/"+r,{redirect:"error",mode:"same-origin",referrerPolicy:"no-referrer",method:"POST"')
change('Ha=()=>{let r=Bt();','Ha=()=>{let r=s.plan?.enabled?{hint:"仅用于 Siri 对话"}:Bt();')
change('re()})),d("div",{class:"explain"},','re()})),s.plan?.enabled?d("div",{class:"explain"},d("p",{class:"summary"},c?"由当前模型决定是否搜索网页。写作和识图不使用搜索。":"当前模型不会调用网页搜索。")):d("div",{class:"explain"},')
change('cards:["model","search","test","image"]','cards:["route","model","search","test","image"]')
change('model:Da,search:Ha','route:routeCard,model:Da,search:Ha')
change('function tn(){f=!0','function tn(){const changes=u;f=!0')
change('),Vt()}function on(){u={}', '),Vt();await offerRoute(changes)}function on(){u={}')
change('let r=s.history.slice(0,8)','let r=(s.plan?.enabled?s.plan.history:s.history).slice(0,8)')
change('async function Jo(){','async function Jo(){if(s.plan?.enabled)return clearPlanStats();')
change('r.model];return d("div",{class:"row log"}','r.model,r.tokens!=null?r.tokens+" tokens":"" ];return d("div",{class:"row log"}')
w.write_text(s)
patch('account','let t=$e(e),o=wt(t,t.ok?await ae(t):void 0);','let plan=globalThis.$prefs?.valueForKey("SiriLLM.QXLogin.v1.enabled")==="true",t=$e(e),o=plan?"ChatGPT · 套餐模式":wt(t,t.ok?await ae(t):void 0);')
(root/'dist/QXLogin.js').write_text('(()=>{"use strict";\nconst PAGE='+json.dumps(read('page.html'),ensure_ascii=False)+';\n'+common+read('verify.js')+read('controller.js')+'\n})();\n')
