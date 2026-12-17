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
patch('request','}go();})();','}\n{\n'+common+read('inference.js')+'\n}})();')
patch('web',r'title:"\u7EF4\u62A4"},te([Oe(',r'title:"\u7EF4\u62A4"},te([G({text:"ChatGPT 套餐登录与切换 ↗",onclick:()=>location.assign("http://127.0.0.1:9999/siri-llm/")}),Oe(')
patch('account','let t=$e(e),o=wt(t,t.ok?await ae(t):void 0);','let plan=globalThis.$prefs?.valueForKey("SiriLLM.QXLogin.v1.enabled")==="true",t=$e(e),o=plan?"ChatGPT · 套餐模式":wt(t,t.ok?await ae(t):void 0);')
(root/'dist/QXLogin.js').write_text('(()=>{"use strict";\nconst PAGE='+json.dumps(read('page.html'),ensure_ascii=False)+';\n'+common+read('verify.js')+read('controller.js')+'\n})();\n')
