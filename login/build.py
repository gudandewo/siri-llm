from pathlib import Path
import json
p=Path(__file__).resolve().parent
root=p.parent
import subprocess
def read(n):return (p/n).read_text()
common=read('session.js')
def patch(file,a,b):
 n='SiriLLM.'+file+'.js'
 s=subprocess.check_output(['git','show','575ca6de914c663b4dfba1ab7f11ad5b1488b8b0:dist/'+n],cwd=root).decode()
 assert s.count(a)==1
 (root/'dist'/n).write_text('// Modified by gudandewo for optional QX ChatGPT login. See LICENSE and NOTICE.\n'+s.replace(a,b))
patch('request','}_o();})();','}\n{\n' +common+read('verify.js').split('async function identity')[0]+read('usage.js')+read('inference.js')+'\n}})();')
# Keep all credentials inside the QX script. Only the local HTTP service receives the OAuth callback.
bridge='const planBridge=(()=>{\n'+common+read('verify.js')+read('controller.js').split('function reply(')[0]+read('usage.js')+read('panel-api.js')+'\n})();\n'
patch('web','var No={state:',bridge+'var No={plan:planBridge.handle,state:')
w=root/'dist/SiriLLM.web.js'
l=w.read_text()
def change(a,b):
 global l
 assert l.count(a)==1,a
 l=l.replace(a,b)
change('return{ok:!0,version:ji,values:a','return{plan:planBridge.summary(),ok:!0,version:ji,values:a')
change('function kn(e){"use strict";','function kn(e){"use strict";\n'+read('panel.js')+'\n')
change('cards:["hero","stats","takeover","history"]','cards:["plan","hero","stats","takeover","history"]')
change('ua={hero:Vn,stats:Gn,takeover:Wn,history:Zn','ua={plan:planCard,hero:()=>l.plan?.enabled?d("span",{}):Vn(),stats:()=>l.plan?.enabled?planStats():Gn(),takeover:Wn,history:Zn')
change('ma=()=>{if(!l.config.ok)', 'ma=()=>{if(l.plan?.enabled)return l.plan.expired&&!l.plan.renew?{text:"需登录",tone:"warn"}:{text:"套餐模式",tone:"good"};if(!l.config.ok)')
change('l.config.label?l.config.label+', 'l.plan?.enabled?"ChatGPT · "+(l.plan.model||"请登录"):l.config.label?l.config.label+')
change('if(!l||!l.status.balanceSupported)return','if(!l||l.plan?.enabled||!l.status.balanceSupported)return')
change('fetch("api/"+r,{method:"POST"', 'fetch("api/"+r,{redirect:"error",mode:"same-origin",referrerPolicy:"no-referrer",method:"POST"')
change('oa=()=>{let r=Vt();','oa=()=>{let r=l.plan?.enabled?{hint:"用于 Siri 对话和视觉智能"}:Vt();')
change('ae()})),d("div",{class:"explain"},','ae()})),l.plan?.enabled?d("div",{class:"explain"},d("p",{class:"summary"},c?"由当前模型决定是否搜索网页。写作不使用搜索。":"当前模型不会调用网页搜索。")):d("div",{class:"explain"},')
change('cards:["model","search","test","image"]','cards:["route","model","search","test","image"]')
change('model:Qn,search:oa','route:routeCard,model:Qn,search:oa')
change('function ga(){f=!0','function ga(){const changes=u;f=!0')
change('),Qt()}function ba(){u={}', '),Qt();await offerRoute(changes)}function ba(){u={}')
change('let r=l.history.slice(0,8)','let r=(l.plan?.enabled?l.plan.history:l.history).slice(0,8)')
change('async function sr(){','async function sr(){if(l.plan?.enabled)return clearPlanStats();')
change('r.model];return d("div",{class:"row log"}','r.model,r.tokens!=null?r.tokens+" tokens":"" ];return d("div",{class:"row log"}')
w.write_text(l)
patch('account','let t=Re(e),o=Ct(t,t.ok?await ce(t):void 0);','let plan=globalThis.$prefs?.valueForKey("SiriLLM.QXLogin.v1.enabled")==="true",t=Re(e),o=plan?"ChatGPT · 套餐模式":Ct(t,t.ok?await ce(t):void 0);')
(root/'dist/QXLogin.js').write_text('(()=>{"use strict";\nconst PAGE='+json.dumps(read('page.html'),ensure_ascii=False)+';\n'+common+read('verify.js')+read('controller.js')+'\n})();\n')
