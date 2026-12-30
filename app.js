const $=id=>document.getElementById(id);
const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const shift=(s,n)=>{const d=new Date(s+'T12:00');d.setDate(d.getDate()+n);return iso(d)};
let today=iso(new Date());
const first=()=>'2027-01-01';
let sel=today<first()?first():today>'2027-12-31'?'2027-12-31':today;
let S={habits:[{id:'a',name:'Code 1 hour'},{id:'b',name:'Solve 1 problem'},{id:'c',name:'Exercise'},{id:'d',name:'Read'}],log:{},freeze:{},goals:{}};
let ref=null,fs=null,db=null,ready=false,queue=Promise.resolve();
const el=(t,p={})=>Object.assign(document.createElement(t),p);
const copy=o=>JSON.parse(JSON.stringify(o));
async function latest(){
  const snap=await fs.getDocFromServer(ref);
  return snap.exists()?{...S,...snap.data()}:copy(S);
}
// apply each change to the newest saved copy, so another device's entries are kept
function change(fn){
  if(!ready)return;
  fn(S);render();$('status').textContent='Saving…';
  queue=queue.then(async()=>{
    try{
      let next;
      await fs.runTransaction(db,async t=>{const snap=await t.get(ref);next=snap.exists()?{...copy(S),...snap.data()}:copy(S);fn(next);t.set(ref,copy(next))});
      S=next;render();$('status').textContent='Saved.';
    }catch(e){$('status').textContent='Save failed. Check your connection, reload and check your last entry.'}
  });
}
function newDay(){
  const now=iso(new Date());
  if(now===today)return false;
  today=now;mview=now.slice(0,7);if(now>=first()&&now<='2027-12-31')sel=now;
  render();return true;
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible'||!ready)return;
  newDay();
  queue=queue.then(async()=>{try{S=await latest();render();goals()}catch(e){$('status').textContent='Could not refresh. Reload the page.'}});
});
const has=(d,h)=>(S.log[d]||[]).includes(h);
const frozen=(d,h)=>((S.freeze||{})[d]||[]).includes(h);
const usedIn=(s,month,h)=>Object.keys(s.freeze||{}).filter(d=>d.startsWith(month)&&s.freeze[d].includes(h)).length;
function streaks(h){
  const end=today,kept=d=>d>=first()&&(has(d,h)||frozen(d,h));
  let d=kept(end)?end:shift(end,-1),cur=0;
  while(kept(d)){if(has(d,h))cur++;d=shift(d,-1)}
  let best=0,run=0,total=0;
  for(let x=first();x<='2027-12-31';x=shift(x,1)){if(has(x,h)){run++;total++;best=Math.max(best,run)}else if(!frozen(x,h))run=0}
  return [cur,best,total];
}
let audio,tab='',mview='';
$('msel').onchange=e=>{mview=e.target.value;render()};
setInterval(()=>{if(ready)newDay()},30000);
function beep(notes){
  try{
    audio||=new (window.AudioContext||window.webkitAudioContext)();audio.resume();
    notes.forEach((freq,i)=>{const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*.12;
      o.frequency.value=freq;v.gain.setValueAtTime(.2,t);v.gain.exponentialRampToValueAtTime(.001,t+.12);
      o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+.13)});
  }catch(e){}
}
let why_timer;
function pop(box,h){
  $('why')?.remove();clearTimeout(why_timer);
  const r=box.getBoundingClientRect(),b=el('div',{id:'why',textContent:h.why||'Add your reason with the \u270e button.'});
  b.style.left=Math.max(8,r.left-8)+'px';b.style.top=(r.bottom+scrollY+8)+'px';
  b.onclick=()=>b.remove();document.body.append(b);why_timer=setTimeout(()=>b.remove(),4000);
}
const MILESTONES=[20,50,100,150,200,250,300,365];
function celebrate(message){
  setTimeout(()=>beep([523,659,784,1047]),150);
  const party=el('div',{id:'party'});
  for(let i=0;i<40;i++){const c=el('span',{textContent:['\u{1F389}','\u2728','\u{1F38A}','\u2B50'][i%4]});c.style.left=Math.random()*95+'%';c.style.animationDelay=Math.random()+'s';party.append(c)}
  party.append(el('div',{textContent:message||'Congratulations! All habits done today \u{1F3C6}'}));
  party.onclick=()=>party.remove();document.body.append(party);setTimeout(()=>party.remove(),4000);
}
function render(){
  $('date').value=sel;
  $('missed').hidden=!S.habits.some(h=>{const y=shift(today,-1);return !has(today,h.id)&&y>=first()&&!has(y,h.id)&&!frozen(y,h.id)&&Object.keys(S.log).some(d=>d>=first()&&d<y&&has(d,h.id))});
  const locked=!ready||sel!==today;
  $('checks').replaceChildren(...S.habits.map(h=>{
    const row=el('div',{className:'row'}),lab=el('label'),box=el('input',{type:'checkbox',checked:has(sel,h.id),disabled:locked});
    box.onchange=()=>{if(newDay())return;const day=sel,on=box.checked;beep(on?[880]:[440]);if(on)pop(box,h);else $('why')?.remove();change(s=>{const set=new Set(s.log[day]||[]);on?set.add(h.id):set.delete(h.id);s.log[day]=[...set];if(on){s.freeze||={};s.freeze[day]=(s.freeze[day]||[]).filter(x=>x!==h.id)}});if(!on)return;
      const n=streaks(h.id)[0],key=h.id+':'+n;
      if(MILESTONES.includes(n)&&!(S.miles||{})[key]){change(s=>{s.miles||={};s.miles[key]=day});celebrate('New milestone! '+n+'-day streak: '+h.name+' \u{1F3C5}')}
      else if(S.habits.every(x=>has(day,x.id)))celebrate()};
    lab.append(box,' '+h.name);
    const del=el('button',{textContent:'×',className:'no',title:'Remove habit',disabled:!ready});
    del.onclick=()=>{if(del.textContent==='×'){del.textContent='Remove?';return}change(s=>{s.habits=s.habits.filter(x=>x.id!==h.id)})};
    const iced=frozen(sel,h.id),left=3-usedIn(S,sel.slice(0,7),h.id);
    const ice=el('button',{textContent:iced?'❄ Frozen':'❄ '+left+' left',title:iced?'Undo freeze':'Use a streak freeze for today',disabled:locked||has(sel,h.id)||(!iced&&left<=0)});
    ice.onclick=()=>{if(newDay())return;const day=sel,on=!iced;change(s=>{s.freeze||={};const set=new Set(s.freeze[day]||[]);if(!on)set.delete(h.id);else if(!(s.log[day]||[]).includes(h.id)&&usedIn(s,day.slice(0,7),h.id)<3)set.add(h.id);s.freeze[day]=[...set]})};
    const pen=el('button',{textContent:'\u270e',className:'no',title:'Edit reason',disabled:!ready});
    pen.onclick=()=>{const inp=el('input',{value:h.why||'',placeholder:'Why this habit?',maxLength:120}),ok=el('button',{textContent:'Save'});inp.style.cssText='flex:1;min-width:0';
      ok.onclick=()=>{const why=inp.value.trim();change(s=>{const x=s.habits.find(x=>x.id===h.id);if(x)x.why=why})};row.replaceChildren(inp,ok);inp.focus()};
    row.append(lab,pen,ice,del);return row}));
  const head=el('tr');['Habit','Current 🔥','Best','Days'].forEach(t=>head.append(el('th',{textContent:t})));
  $('stats').replaceChildren(head,...S.habits.map(h=>{const tr=el('tr');[h.name,...streaks(h.id)].forEach(v=>tr.append(el('td',{textContent:v})));return tr}));
  if(!S.habits.some(h=>h.id===tab))tab='';
  $('tabs').replaceChildren(...[{id:'',name:'All habits'},...S.habits].map(h=>{const t=el('button',{textContent:h.name,className:h.id===tab?'on':''});t.onclick=()=>{tab=h.id;render()};return t}));
  const shown=S.habits.filter(h=>!tab||h.id===tab);
  const year=today.slice(0,4),passed=year<'2027'?0:year>'2027'?365:Math.round((new Date(today+'T12:00')-new Date(2027,0,1,12))/864e5)+1;
  $('ycount').textContent=passed+' / 365 days';
  const months=[...(first()<'2027'?['2026-12']:[]),...M.map((m,i)=>'2027-'+String(i+1).padStart(2,'0'))];
  if(!months.includes(mview))mview=months.includes(today.slice(0,7))?today.slice(0,7):months[0];
  $('msel').replaceChildren(...months.map(k=>el('option',{value:k,textContent:M[+k.slice(5)-1]+' '+k.slice(0,4),selected:k===mview})));
  const vy=+mview.slice(0,4),vm=+mview.slice(5)-1,len=new Date(vy,vm+1,0).getDate(),now=today.slice(0,7);
  $('mcount').textContent=(now>mview?len:now<mview?0:+today.slice(8))+' / '+len+' days';
  const cal=['Su','Mo','Tu','We','Th','Fr','Sa'].map(t=>el('span',{textContent:t}));
  for(let i=new Date(vy,vm,1).getDay();i>0;i--)cal.push(el('span'));
  for(let i=1;i<=len;i++){
    const s=mview+'-'+String(i).padStart(2,'0'),n=shown.filter(h=>has(s,h.id)).length;
    const b=el('button',{className:s===sel?'sel':'',title:s+': '+n+' done'}),f=el('i');
    f.style.opacity=shown.length?n/shown.length:0;b.append(f,el('b',{textContent:i}));
    if(!n&&shown.some(h=>frozen(s,h.id)))b.style.background='#4a90d9';
    b.onclick=()=>{sel=s;render()};cal.push(b)}
  $('cal').replaceChildren(...cal);
  const cells=[el('span')];
  for(let i=1;i<=31;i++)cells.push(el('span',{textContent:i}));
  (first()<'2027'?[-1,...M.keys()]:[...M.keys()]).forEach(k=>{const yr=k<0?2026:2027,mi=k<0?11:k;cells.push(el('span',{textContent:k<0?'Test':M[mi]}));
    for(let i=1;i<=31;i++){
      const d=new Date(yr,mi,i,12);
      if(d.getMonth()!==mi){cells.push(el('span'));continue}
      const s=iso(d),n=shown.filter(h=>has(s,h.id)).length;
      const b=el('button',{className:'day'+(s===sel?' sel':''),title:s+': '+n+' done'}),f=el('i');
      f.style.opacity=shown.length?n/shown.length:0;b.append(f);
      if(!n&&shown.some(h=>frozen(s,h.id))){b.style.background='#4a90d9';b.title=s+': frozen'}
      b.onclick=()=>{sel=s;render()};cells.push(b)}});
  $('year').replaceChildren(...cells);
}
function extras(){
  const slots=[...(S.routine||[])].sort((a,b)=>a.time.localeCompare(b.time));
  $('routine').replaceChildren(...slots.map(r=>{
    const row=el('div',{className:'row'}),time=el('input',{type:'time',value:r.time}),task=el('input',{value:r.task,placeholder:'What to do',maxLength:80}),del=el('button',{textContent:'\u00d7',className:'no',title:'Remove slot'});
    time.setAttribute('aria-label','Time');task.style.cssText='flex:1;min-width:0';
    const upd=()=>{const t=time.value,w=task.value;change(s=>{const x=(s.routine||[]).find(x=>x.id===r.id);if(x){x.time=t;x.task=w}})};
    time.onchange=upd;task.onchange=upd;
    del.onclick=()=>{change(s=>{s.routine=(s.routine||[]).filter(x=>x.id!==r.id)});extras()};
    row.append(time,task,del);return row}));
  journal();
}
let jtimer,jflush=()=>{};
function journal(){
  const key=$('jkey').value;
  if(document.activeElement!==$('jtext'))$('jtext').value=(S.journal||{})[key]||'';
  $('jtext').disabled=!ready||!key;
  const full=['January','February','March','April','May','June','July','August','September','October','November','December'],keys=Object.keys(S.journal||{}).sort();
  $('jlist').replaceChildren(...[...new Set(keys.map(k=>k.slice(0,7)))].map(month=>{
    const group=el('div'),name=full[+month.slice(5)-1]+(month<'2027'?' '+month.slice(0,4):'');group.style.cssText='width:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center';
    group.append(el('strong',{textContent:name}));
    keys.filter(k=>k.startsWith(month)).forEach(k=>{const b=el('button',{textContent:k.length===7?'Month note':+k.slice(8)+' '+full[+month.slice(5)-1]});b.onclick=()=>{jflush();$('jtype').value=k.length===7?'month':'date';$('jkey').type=$('jtype').value;$('jkey').value=k;journal()};group.append(b)});
    return group}));
}
$('addslot').onclick=()=>{if(!ready)return;const id='r'+Date.now();change(s=>{s.routine||=[];if(!s.routine.some(x=>x.id===id))s.routine.push({id,time:'06:00',task:''})});extras()};
$('jkey').value=today.slice(0,7);
$('jtype').onchange=()=>{jflush();const t=$('jtype').value;$('jkey').type=t;$('jkey').value=t==='month'?today.slice(0,7):today;journal()};
$('jkey').onchange=()=>{jflush();journal()};
$('jtext').oninput=()=>{
  const key=$('jkey').value,text=$('jtext').value;clearTimeout(jtimer);
  jflush=()=>{clearTimeout(jtimer);jflush=()=>{};change(s=>{s.journal||={};if(text)s.journal[key]=text;else delete s.journal[key]})};
  jtimer=setTimeout(()=>{jflush();journal()},800);
};
$('jtext').onblur=()=>{jflush();journal()};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')jflush()});
function goals(){
  extras();
  $('goals').replaceChildren(...M.map((m,i)=>{const l=el('label',{textContent:m}),inp=el('input',{value:S.goals[i]||'',disabled:!ready,maxLength:80});
    inp.onchange=()=>{const v=inp.value;change(s=>{s.goals[i]=v})};l.append(inp);return l}));
}
$('date').onchange=e=>{const v=e.target.value;if(v>=first()&&v<='2027-12-31')sel=v;render()};
$('add').onclick=()=>{const name=$('new').value.trim(),why=$('newwhy').value.trim();if(!ready)return;if(!name||!why){$(name?'newwhy':'new').focus();return}const id='h'+Date.now();$('new').value='';$('newwhy').value='';change(s=>{if(!s.habits.some(h=>h.id===id))s.habits.push({id,name,why})})};
const ERRORS={'auth/invalid-credential':'Wrong email or password.','auth/email-already-in-use':'That email already has an account. Log in instead.','auth/weak-password':'Use at least 6 characters.','auth/invalid-email':'Enter a valid email.','auth/missing-password':'Enter your password.','auth/network-request-failed':'No internet connection.','auth/too-many-requests':'Too many tries. Wait a few minutes.'};
async function start(){
  const base='https://www.gstatic.com/firebasejs/13.5.1/';
  let A,auth,signup=false,newName='';
  try{
    const [app,a,f]=await Promise.all(['app','auth','firestore'].map(n=>import(base+'firebase-'+n+'.js')));
    A=a;fs=f;
    const fb=app.initializeApp({apiKey:'AIzaSyA7-qzuu3jT_qhOYjAnmyq6DPHdIDXjkFU',authDomain:'next365-b2df9.firebaseapp.com',projectId:'next365-b2df9',storageBucket:'next365-b2df9.firebasestorage.app',messagingSenderId:'179604065378',appId:'1:179604065378:web:5e7e80b78d549facd2153b'});
    auth=A.getAuth(fb);db=fs.getFirestore(fb);
  }catch(e){$('msg').textContent='Could not connect. Check your internet and reload.';return}
  const say=e=>$('msg').textContent=ERRORS[e.code]||'Something went wrong. Try again.';
  $('swap').onclick=()=>{signup=!signup;$('uname').hidden=!signup;$('forgot').hidden=signup;$('go').textContent=signup?'Create account':'Log in';$('swap').textContent=signup?'Have an account? Log in':'New here? Create an account';$('msg').textContent=''};
  $('go').onclick=async()=>{
    const email=$('email').value.trim(),pass=$('pass').value;
    $('msg').textContent='Please wait…';
    try{
      if(signup){
        newName=$('uname').value.trim();if(!newName){$('msg').textContent='Choose a username.';return}
        const c=await A.createUserWithEmailAndPassword(auth,email,pass);
        await A.updateProfile(c.user,{displayName:newName});$('who').textContent=newName;
      }else await A.signInWithEmailAndPassword(auth,email,pass);
    }catch(e){say(e)}
  };
  $('pass').onkeydown=e=>{if(e.key==='Enter')$('go').click()};
  $('forgot').onclick=async()=>{try{await A.sendPasswordResetEmail(auth,$('email').value.trim());$('msg').textContent='If that email has an account, a reset link is on its way.'}catch(e){say(e)}};
  $('out').onclick=async()=>{jflush();await queue;await A.signOut(auth);location.reload()};
  $('msg').textContent='';
  A.onAuthStateChanged(auth,async user=>{
    if(!user)return;
    $('auth').hidden=true;document.querySelector('main').hidden=false;
    $('who').textContent=user.displayName||newName;
    ref=fs.doc(db,'users',user.uid);window.session={A,auth,user};
    try{S=await latest();ready=true;$('status').textContent='Ready. Changes save automatically.'}
    catch(e){$('status').textContent='Could not load your data. Check your internet and Firestore rules, then reload.'}
    render();goals();
  });
}
start();
