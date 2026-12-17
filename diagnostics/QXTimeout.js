// Optional Quantumult X HTTP Backend diagnostic. Path ^/qx-timeout/ only.
// No model requests, credential access, configuration changes or stored results.
// Remove the temporary QXTimeout entry after testing. This is not a Siri rewrite.
(() => {
  'use strict';
  const host = '127.0.0.1:9999', origin = 'http://' + host, root = '/qx-timeout/';
  const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>圈 X 本机超时检测</title><style>
:root{color-scheme:light dark; font:16px/1.55 -apple-system,system-ui,sans-serif;--ink:#1661c4;--dim:#62656a;--line:#8885}
@media(prefers-color-scheme:dark){:root{--ink:#78b7ff;--dim:#b7bbc3}}
body{margin:6vh auto 0;max-width:440px;padding:0 22px 24px}
small{color:var(--ink);font-weight:650;letter-spacing:.08em}h1{margin:5px 0;font-size:26px}
p,footer{color:var(--dim);font-size:14px;margin:6px 0 18px}
section{padding:2px 15px;border-radius:16px;border:1px solid var(--line)}
div{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:15px 0;font-size:15px}
div+div{border-top:1px solid var(--line)}b{font-size:14px;text-align:right;font-variant-numeric:tabular-nums;color:var(--dim);font-weight:500}
[data-ok="true"]{color:#138755}[data-ok="false"]{color:#cf5b21}
@media(prefers-color-scheme:dark){[data-ok="true"]{color:#5bdf9c}[data-ok="false"]{color:#ffae64}}
aside{margin:18px 0;min-height:3.1em}button{border:0;background:CanvasText;color:Canvas;border-radius:14px;font:600 17px/1.5 system-ui;width:100%;padding:13px;margin-bottom:16px}
button:disabled{opacity:.55}[hidden]{display:none}
</style>
<small>SIRI-LLM　/　QUANTUMULT X</small><h1>本机超时检测</h1>
<p>在手机上模拟一个 15 秒后才回复的服务。检测不访问模型，不读取账号或聊天记录。</p>
<section><div>Safari 直接等待<b id="direct">待测</b></div>
<div>圈 X 即时请求<b id="ping">待测</b></div>
<div>圈 X 等待 15 秒<b id="slow">待测</b></div>
<div id="altRow" hidden>备用参数对照<b id="alt">待测</b></div></section>
<aside role="status" id="info">请保持此页在前台，通常需要 30 至 45 秒。</aside>
<button id="go">开始检测</button>
<footer>结果仅在本页显示。完成后可删除配置中的 QXTimeout 一行，保留 SiriLogin。</footer>
<script>
const el = id => document.getElementById(id);
const say = text => el('info').textContent = text;
let interrupted = false;
document.addEventListener('visibilitychange',()=>{ if(document.hidden) interrupted = true; });
async function test(id) {
  const label = el(id), started = Date.now(), controller = new AbortController();
  const timer = setTimeout(()=>controller.abort(),22000);
  label.textContent = '检测中…';
  let code = 'unavailable', ms;
  try {
    const r = await fetch('/qx-timeout/'+id, {
      method:'POST', mode:'same-origin', credentials:'omit', redirect:'error', cache:'no-store',
      signal:controller.signal, headers:{'X-QX-Probe':'page','Content-Type':'text/plain'},body:'test'
    });
    if (r.ok) {
      const result = await r.json();
      if (result.test === id && Number.isFinite(result.ms)) {
        ms = result.ms;
        code = result.code;
      }
    }
  } catch (_) { /* Never display raw error content. */ }
  finally { clearTimeout(timer); }
  if (!Number.isFinite(ms)) ms = Date.now() - started;
  if (code==='ok' && id!=='ping' && ms < 14500) code = 'short';
  const names = {ok:'通过',timeout:'超时',error:'连接失败',invalid:'响应异常',short:'提前返回'};
  label.dataset.ok = String(code==='ok');
  label.textContent = (names[code] || '未收到结果')+' · '+(ms/1000).toFixed(1)+' 秒';
  return {code,ms};
}
async function run() {
  const button = el('go');
  if(button.disabled) return;
  button.disabled = true;
  interrupted = false;
  button.textContent = '检测中…';
  el('altRow').hidden=true;
  for(const id of ['direct','ping','slow','alt']){
    el(id).textContent='待测';delete el(id).dataset.ok;
  }
  say('请保持页面在前台，正在等待本机服务回复。');
  try {
    const direct = await test('direct');
    const quick = await test('ping');
    if (direct.code!=='ok') return say('本机服务未完成 15 秒等待，暂时无法判断圈 X 请求时限。');
    if (quick.code!=='ok') return say('圈 X 无法完成对本机的即时请求，无法用此方法验证超时。');
    say('前两项已通过，正在用圈 X 请求同一个本机服务。');
    const slow = await test('slow');
    if (slow.code==='ok') return say('圈 X 本机请求等到了 15 秒。此处没有复现，仍需区分 Siri 重写环境和外部连接。');
    if(slow.code!=='timeout') return say('慢请求未能完成，没有收到明确的超时错误。');
    el('altRow').hidden = false;
    say('圈 X 报告超时，正在对照另一种时限参数写法。');
    const alt = await test('alt');
    if(alt.code==='ok') return say('备用参数等到了 15 秒，值得在 Siri 重写中进一步验证。');
    const near = r => r.code==='timeout' && Math.abs(r.ms-12000)<=1000;
    return say(near(slow)&&near(alt) ? '两种写法都在约 12 秒超时。本机就能复现，无需连接 OpenAI。' : '本机慢请求出现超时。请以各行实测时间为准。');
  } finally {
    if(interrupted) say('检测期间页面进入过后台，请保持页面在前台重新检测。');
    button.textContent='重新检测';button.disabled=false;
  }
}
el('go').onclick = run;
</script></html>`;
  const headers = Object.fromEntries(Object.entries($request.headers || {}).map(([k,v])=>[k.toLowerCase(),v]));
  const path = String($request.path || $request.url || '').replace(/^http:\/\/127\.0\.0\.1:9999/,'');
  const op = path.slice(root.length);
  const send = (status,type,body) => $done({
    status: 'HTTP/1.1 '+status, headers:{
      'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
      'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
    }, body
  });
  const deny = () => send('403 Forbidden','text/plain','');
  if ((headers.host || headers[':authority'])!==host || !path.startsWith(root)) return deny();
  if (headers.origin && headers.origin!==origin) return deny();
  if (!op && !$request.body) return send('200 OK','text/html',page);
  const began = Date.now();
  const result = code => send('200 OK','application/json',JSON.stringify({test:op,code,ms:Date.now()-began}));
  const marker = headers['x-qx-probe'];
  if (marker==='inner' && $request.body==='test' && (op==='now'||op==='wait')) {
    const finish = () => send('200 OK','text/event-stream','data: qx-probe-'+op+'\n\n');
    return op==='wait' ? setTimeout(finish,15000) : finish();
  }
  if (marker!=='page' || headers.origin!==origin || $request.body!=='test') return deny();
  if (op==='direct') return setTimeout(()=>result('ok'),15000);
  if (!['ping','slow','alt'].includes(op)) return deny();
  const target = op==='ping'?'now':'wait';
  const request = {
    url:origin+root+target,method:'POST',body:'test',
    headers:{'X-QX-Probe':'inner','Content-Type':'text/plain','Accept':'text/event-stream'},
    opts:{redirection:false,'auto-cookie':false}
  };
  // Alternate form is an experiment only, not an assumed client capability.
  if (op==='alt') request.opts.timeout=59000;
  else request.timeout=59000;
  async function launch() {
    let response;
    try { response=await $task.fetch(request); }
    catch (e) {
      const message=[e?.error,e?.message,e?.code,typeof e==='string'?e:''].join(' ');
      return result(/timed?\s*out|timeout|超时|-1001/i.test(message)?'timeout':'error');
    }
    result(response?.statusCode===200 && String(response.body).trim()==='data: qx-probe-'+target?'ok':'invalid');
  }
  launch();
})();
