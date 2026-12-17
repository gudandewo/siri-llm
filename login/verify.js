// QX JavaScriptCore has no guaranteed Web Crypto. Strict RS256 verification of public OpenID signatures only.
function bytes(str){
  check(typeof str==='string'&&/^[A-Za-z0-9_-]+$/.test(str)&&str.length%4!==1);
  let x=0,n=0,out=[];
  for(const c of str){
    x=(x<<6)|'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c);n+=6;
    if(n>=8){n-=8;out.push((x>>>n)&255)}
  }
  check((x&((1<<n)-1))===0);return out
}
const hex=a=>a.map(v=>v.toString(16).padStart(2,'0')).join('');
function decode(str){return JSON.parse(decodeURIComponent(bytes(str).map(b=>'%'+hex([b])).join('')))}
function sha256(ascii){
  const a=Array.from(ascii,c=>c.charCodeAt(0)),bits=a.length*8;
  a.push(128);while(a.length%64!==56)a.push(0);
  a.push(0,0,0,0,bits>>>24,(bits>>>16)&255,(bits>>>8)&255,bits&255);
  const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  const rot=(x,s)=>(x>>>s)|(x<<(32-s));
  for(let j=0;j<a.length;j+=64){
    let [A,B,C,D,E,F,G,I]=H,w=[];
    for(let i=0;i<64;i++){
      let p=j+i*4,x=w[i-15],y=w[i-2];
      w[i]=i<16?(a[p]<<24)|(a[p+1]<<16)|(a[p+2]<<8)|a[p+3]:
       (w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10)))|0;
      const t=I+(rot(E,6)^rot(E,11)^rot(E,25))+((E&F)^(~E&G))+K[i]+w[i];
      const u=(rot(A,2)^rot(A,13)^rot(A,22))+((A&B)^(B&C)^(A&C));
      [A,B,C,D,E,F,G,I]=[(t+u)|0,A,B,C,(D+t)|0,E,F,G]
    }
    ;[A,B,C,D,E,F,G,I].forEach((v,i)=>H[i]=(H[i]+v)|0)
  }
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')
}
async function identity(token,client,nonce){
  check(typeof token==='string'&&token.length<32768&&token.split('.').length===3);
  const [h,p,s]=token.split('.'),head=decode(h);
  check(head.alg==='RS256'&&typeof head.kid==='string'&&head.kid&&!head.crit);
  const keys=(await call(AUTH+'/.well-known/jwks.json')).keys.filter(k=>k.kid===head.kid);
  const k=keys[0];check(keys.length===1&&k.kty==='RSA'&&k.e==='AQAB'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')&&(!k.key_ops||k.key_ops.includes('verify')));
  const mod=bytes(k.n),sig=bytes(s);
  check(mod.length>=256&&mod.length<=1024&&mod[0]>=128&&sig.length===mod.length);
  const n=BigInt('0x'+hex(mod)),v=BigInt('0x'+hex(sig));check(v<n);
  let z=v;for(let i=0;i<16;i++)z=z*z%n;
  const digest='3031300d060960864801650304020105000420'+sha256(h+'.'+p);
  check((z*v%n).toString(16).padStart(mod.length*2,'0')==='0001'+'ff'.repeat(mod.length-3-digest.length/2)+'00'+digest);
  const t=decode(p),now=Date.now()/1000;
  check(t.iss===AUTH&&t.nonce===nonce&&typeof t.sub==='string'&&t.sub&&Number.isFinite(t.exp)&&t.exp>now&&Number.isFinite(t.iat)&&t.iat<=now+30&&(!t.nbf||t.nbf<=now+30));
  check((t.aud===client||Array.isArray(t.aud)&&t.aud.includes(client)&&(t.aud.length===1||t.azp===client))&&(!t.azp||t.azp===client));
  return t.sub
}
