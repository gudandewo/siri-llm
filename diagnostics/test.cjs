// Offline tests for the temporary QX diagnostic. No credentials or external calls.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(__dirname+'/QXTimeout.js','utf8');
const host='127.0.0.1:9999', origin='http://'+host, root='/qx-timeout/';
const clock={now:()=>now};
let now=0, mode='', count=0;
const run = (path, headers={Host:host},body='')=> new Promise((resolve,reject)=>{
  const script = new vm.Script(source);
  script.runInNewContext({
    $request:{path, headers, body}, Date:clock,
    $task:{fetch:async r=>{
      count++;
      assert.ok([origin+root+'now',origin+root+'wait'].includes(r.url));
      assert.deepEqual(Object.keys(r.headers).sort(),['Accept','Content-Type','X-QX-Probe']);
      assert.equal(r.opts.redirection,false);assert.equal(r.opts['auto-cookie'],false);
      assert.equal(r.timeout??r.opts.timeout,59000);
      assert.equal(r.body,'test');assert.equal(r.method,'POST');
      if(mode==='blocked') throw {error:'connection refused, suppress-this'};
      if(r.url.endsWith('/wait')&&(mode==='timeout'||mode==='alternate'&&!r.opts.timeout)){
        now+=12000;
        throw {error:'The request timed out. suppress-this'};
      }
      const response = await run(r.url,{host,...r.headers},r.body);
      return {statusCode:parseInt(response.status.split(' ')[1]),body:response.body};
    }},
    $done:r=>{assert.ok(!r.body.includes('suppress-this'));resolve(r)},
    setTimeout:(fn,t)=>{
      assert.equal(t,15000);
      if(mode==='direct-failed'){now+=11000;reject(Error('simulated local backend cancellation'));return}
      now+=t; fn();
    }
  },{timeout:1000});
});
async function check(scenario, n, note) {
  mode=scenario; now=count=0;
  const output = await run(root);
  assert.equal(output.status,'HTTP/1.1 200 OK');
  assert.equal(output.headers['Cache-Control'],'no-store');
  const markup = output.body;
  const elements={};
  for (const [,id] of markup.matchAll(/id="(\w+)"/g))elements[id]={dataset:{}};
  const getElementById=id=>elements[id];
  const fetch = async (path, options)=>{
    assert.ok(path.startsWith(root));assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');assert.equal(options.mode,'same-origin');
    const r = await run(path,{Host:host,Origin:origin,...options.headers},options.body);
    return {ok:r.status==='HTTP/1.1 200 OK',json:()=>JSON.parse(r.body)};
  };
  vm.runInNewContext(markup.split('<script>')[1].split('</script>')[0],{
    fetch,document:{getElementById,addEventListener(){}},Date:clock,AbortController,setTimeout,clearTimeout
  },{timeout:1000});
  assert.equal(count,0);
  await elements.go.onclick();
  assert.equal(count,n);
  assert.match(elements.info.textContent,note);
  assert.equal(elements.go.disabled,false);
  assert.equal(elements.altRow.hidden,n!==3);
  console.log('PASS',scenario,now/1000,'s',elements.info.textContent);
}
(async()=>{
  assert.doesNotMatch(source,/\$prefs|console\.|https:\/\/|localStorage|sessionStorage|sendBeacon|XMLHttpRequest|\beval\s*\(/);
  for(const [path,headers,body] of [
    [root,{host:'other.test:9999'}],[root+'wait',{host},'test'],[root+'slow',{host,'x-qx-probe':'page',origin:'https://other.test'},'test'],
    [root+'slow',{host,'x-qx-probe':'page',origin},'bad'],[root+'slow?url=anything',{host,'x-qx-probe':'page',origin},'test'],
    ['/siri-llm/',{host}],[root+'wait',{host,'x-qx-probe':'inner',origin:'https://other.test'},'test']
  ]) assert.equal((await run(path,headers,body)).status,'HTTP/1.1 403 Forbidden');
  assert.equal(count,0);assert.equal(now,0);
  await check('normal',2,/没有复现/);
  await check('timeout',3,/约 12 秒/);
  await check('alternate',3,/备用参数等到/);
  await check('blocked',1,/即时请求/);
  await check('direct-failed',1,/未完成 15 秒/);
})().catch(e=>{console.error(e);process.exitCode=1});
