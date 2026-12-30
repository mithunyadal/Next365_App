// Settings panel: profile and daily reminder
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
const say=t=>$('smsg').textContent=t;
const reminder=()=>S.remind||'21:00';
$('gear').onclick=()=>{
  $('settings').hidden=!$('settings').hidden;say('');
  const u=window.session.user;$('pname').value=u.displayName||'';$('pemail').textContent=u.email||'';$('rtime').value=reminder();
};
$('psave').onclick=async()=>{
  const name=$('pname').value.trim(),{A,user}=window.session;
  if(!name)return say('Enter a username.');
  try{await A.updateProfile(user,{displayName:name});$('who').textContent=name;say('Name saved.')}catch(e){say('Could not save the name.')}
};
$('preset').onclick=async()=>{
  const {A,auth,user}=window.session;
  try{await A.sendPasswordResetEmail(auth,user.email);say('Password reset link sent to your email.')}catch(e){say('Could not send the email.')}
};
$('rtime').onchange=()=>{const t=$('rtime').value;if(!t)return;change(s=>{s.remind=t});localStorage.removeItem('notified');say('Reminder time saved.')};
async function notify(){
  const reg=await navigator.serviceWorker.ready;
  reg.showNotification('Next365',{body:'Time to log your habits.',icon:'icon-192.png',tag:'daily'});
}
$('allow').onclick=async()=>{
  if(!('Notification' in window))return say('This browser does not support notifications. Use the calendar reminder.');
  const p=await Notification.requestPermission();
  if(p!=='granted')return say('Notifications are blocked. Allow them in your browser settings.');
  say('Notifications allowed. A test one is on its way.');notify();
};
setInterval(()=>{
  if(!ready||!('Notification' in window)||Notification.permission!=='granted')return;
  const d=new Date(),day=iso(d),time=d.toTimeString().slice(0,5);
  if(time>=reminder()&&localStorage.getItem('notified')!==day){localStorage.setItem('notified',day);notify()}
},30000);
// calendar reminder, repeating every day from today or 1 January 2027
function slot(){
  const day=(today>'2027-01-01'?today:'2027-01-01').replaceAll('-','');
  const [h,m]=reminder().split(':'),end=m>='45'?h+'59':h+String(+m+15).padStart(2,'0');
  return [day+'T'+h+m+'00',day+'T'+end+'00'];
}
$('gcal').onclick=()=>{
  const [a,b]=slot();
  window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text='+encodeURIComponent('Log my habits in Next365')+'&dates='+a+'/'+b+'&recur=RRULE:FREQ%3DDAILY&details='+encodeURIComponent(location.href),'_blank');
};
$('ics').onclick=()=>{
  const [a,b]=slot();
  const text=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Next365//EN','BEGIN:VEVENT','UID:next365-daily','DTSTAMP:20270101T000000Z','DTSTART:'+a,'DTEND:'+b,'RRULE:FREQ=DAILY','SUMMARY:Log my habits in Next365','BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:Log my habits','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
  const link=Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([text],{type:'text/calendar'})),download:'next365-reminder.ics'});link.click();
};
// install button
let installer=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installer=e});
$('install').onclick=async()=>{
  if(installer){installer.prompt();installer=null;return}
  say('Open your browser menu and choose "Add to Home screen" or "Install app". On iPhone, use Share in Safari. It may already be installed.');
};
