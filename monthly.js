// Immutable monthly archive: Firestore snapshot + PDF export (administrator only).
(()=>{
'use strict';
if(typeof db==='undefined'||typeof auth==='undefined')return;
const style=document.createElement('style');
style.textContent=`.uk-archive-dialog{width:min(900px,96vw);max-height:92vh;overflow:auto;border:0;border-radius:22px;padding:22px;color:#24345b;background:#fff;box-shadow:0 24px 80px #14213d33}.uk-archive-dialog::backdrop{background:#10182799}.uk-archive-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}.uk-archive-card{border:1px solid #dbe4ef;border-radius:16px;padding:14px;background:#f8fafc}.uk-archive-dialog input{padding:10px;border:1px solid #cbd5e1;border-radius:10px;font:inherit}.uk-archive-dialog button{margin:4px}.uk-archive-muted{color:#64748b;font-size:13px}.uk-archive-status{min-height:24px;font-weight:600;color:#176b57;white-space:pre-wrap}`;
document.head.append(style);
const dlg=document.createElement('dialog');dlg.className='uk-archive-dialog';dlg.id='ukArchiveDialog';
dlg.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><div><h2 style="margin:0">الأرشيف الشهري الذكي</h2><p class="uk-archive-muted">نسخ ثابتة محفوظة في قاعدة البيانات، مستقلة عن السجلات الحالية.</p></div><button class="secondary" id="ukArchiveClose">إغلاق</button></div>
<div class="uk-archive-card"><h3>إغلاق شهر وحفظ أرشيفه</h3><label>الشهر المراد إغلاقه <input type="month" id="ukArchiveMonth"></label><p class="uk-archive-muted">سيتم حفظ بيانات الشهر في سجل مستقل. لا تُضمّن صور الملفات لتجنب تضخم الأرشيف.</p><button class="go" id="ukArchiveCreate">إنشاء الأرشيف وإغلاق الشهر</button><div class="uk-archive-status" id="ukArchiveCreateStatus" role="status"></div></div>
<h3>الأشهر المؤرشفة</h3><div id="ukArchiveList" class="uk-archive-grid">جار التحميل…</div>
<div class="uk-archive-card" id="ukArchiveDetail" hidden></div>`;
document.body.append(dlg);
const $id=id=>document.getElementById(id);
const monthNow=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const prevMonth=()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
const escA=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isMonth=v=>typeof v==='string'&&/^\d{4}-\d{2}/.test(v);
const monthOf=v=>isMonth(v)?v.slice(0,7):'';
const clean=(obj)=>{const o={};Object.entries(obj||{}).forEach(([k,v])=>{if(k==='photoData'||k==='photo'||k==='imageData'||k==='createdAt'&&v&&typeof v.toDate==='function')return;if(v&&typeof v.toDate==='function')o[k]=v.toDate().toISOString();else if(v!==undefined)o[k]=v;});return o;};
async function readCollection(name){const snap=await db.collection(name).get({source:'server'});return snap.docs.map(d=>({id:d.id,...d.data()}));}
async function collect(month){
 const names=['children','tutoring','attendance','payments','childProfiles','periodHistory','meta','settings'];
 const vals=await Promise.all(names.map(readCollection));const data={};names.forEach((n,i)=>data[n]=vals[i]);
 const inMonth=v=>monthOf(v)===month;
 const children=data.children.filter(r=>monthOf(r.start)<=month);
 const tutoring=data.tutoring.filter(r=>monthOf(r.start)<=month);
 const sections=[
  ['children','أطفال الروضة',children],
  ['tutoring','تلاميذ دروس الدعم',tutoring],
  ['childProfiles','الملفات الإلكترونية',data.childProfiles.filter(r=>children.some(c=>c.id===r.id||c.id===r.childId))],
  ['attendance','الحضور والغياب',data.attendance.filter(r=>inMonth(r.date))],
  ['payments','المدفوعات',data.payments.filter(r=>inMonth(r.at))],
  ['periodHistory','الفترات المؤرشفة',data.periodHistory.filter(r=>inMonth(r.end))],
  ['expenses','المصاريف',data.meta.filter(r=>r.type==='expense'&&inMonth(r.date))],
  ['pickupLogs','سجل استلام الأطفال',data.meta.filter(r=>r.type==='pickupLog'&&inMonth(r.when))],
  ['extras','الأنشطة والسجلات الشهرية',data.meta.filter(r=>r.type==='nurseryExtra'&&(inMonth(r.date)||inMonth(r.end)))],
  ['settings','الأسعار والإعدادات',data.settings]
 ];
 const count=(key)=>sections.find(x=>x[0]===key)?.[2].length||0;
 const received=sections.find(x=>x[0]==='payments')[2].reduce((a,r)=>a+(Number(r.amount)||0),0);
 const expenses=sections.find(x=>x[0]==='expenses')[2].reduce((a,r)=>a+(Number(r.amount)||0),0);
 const attendance=sections.find(x=>x[0]==='attendance')[2];
 const summary={children:children.length,tutoring:tutoring.length,present:attendance.filter(r=>r.status==='p').length,absent:attendance.filter(r=>r.status==='a').length,unmarked:0,paymentCount:count('payments'),received,expenseCount:count('expenses'),expenses,net:received-expenses};
 return {sections,summary};
}
async function createArchive(month){
 if(!auth.currentUser||auth.currentUser.email!==ADMIN_EMAIL)throw Error('هذه العملية متاحة للمدير فقط.');
 if(!/^\d{4}-\d{2}$/.test(month)||month>monthNow())throw Error('اختر شهراً صحيحاً لا يتجاوز الشهر الحالي.');
 const root=db.collection('monthlyArchives').doc(month);
 await db.runTransaction(async tx=>{const s=await tx.get(root);if(s.exists)throw Error(s.data().status==='closed'?'هذا الشهر مؤرشف مسبقاً.':'يوجد أرشيف قيد الإنشاء لهذا الشهر؛ لا تعاود العملية قبل مراجعة المدير.');tx.set(root,{period:month,status:'building',createdAt:firebase.firestore.FieldValue.serverTimestamp(),createdBy:auth.currentUser.uid,createdByEmail:auth.currentUser.email||'',version:1});});
 try{
  const {sections,summary}=await collect(month);
  const records=[];sections.forEach(([key,label,rows])=>rows.forEach(row=>records.push({section:key,label,sourceId:row.id||'',data:clean(row)})));
  for(let i=0;i<records.length;i+=400){const batch=db.batch();records.slice(i,i+400).forEach((r,j)=>batch.set(root.collection('records').doc(String(i+j).padStart(7,'0')),{...r}));await batch.commit();}
  await root.update({status:'closed',summary,sections:sections.map(([key,label,rows])=>({key,label,count:rows.length})),recordCount:records.length,closedAt:firebase.firestore.FieldValue.serverTimestamp()});
  return summary;
 }catch(e){try{await root.update({status:'error',error:String(e.message||e).slice(0,300),failedAt:firebase.firestore.FieldValue.serverTimestamp()});}catch(_){}throw e;}
}
async function listArchives(){
 const snap=await db.collection('monthlyArchives').orderBy('period','desc').get({source:'server'});
 return snap.docs.map(d=>({id:d.id,...d.data()}));
}
function money(n){return (Number(n)||0).toLocaleString('fr-FR')+' دج';}
function renderList(rows){
 $id('ukArchiveList').innerHTML=rows.length?rows.map(r=>`<div class="uk-archive-card"><b>${escA(r.period)}</b><p>${r.status==='closed'?'أرشيف مغلق ومحفوظ':r.status==='building'?'قيد الإنشاء':'تعذر اكتمال الأرشيف'}</p><p class="uk-archive-muted">${r.summary?`الروضة: ${r.summary.children} · الدعم: ${r.summary.tutoring}<br>المقبوض: ${money(r.summary.received)} · المصاريف: ${money(r.summary.expenses)}`:escA(r.error||'')}</p>${r.status==='closed'? `<button class="go" data-open="${escA(r.id)}">عرض التفاصيل</button><button class="secondary" data-pdf="${escA(r.id)}">طباعة PDF</button>`:r.status==='error'? `<button class="secondary" data-clean="${escA(r.id)}">حذف النسخة غير المكتملة</button>`:''}</div>`).join(''):'<p>لا توجد أشهر مؤرشفة بعد.</p>';
}
async function loadRecords(month){
 const snap=await db.collection('monthlyArchives').doc(month).collection('records').orderBy(firebase.firestore.FieldPath.documentId()).get({source:'server'});
 return snap.docs.map(d=>d.data());
}
function detailHtml(archive,records){
 const groups={};records.forEach(r=>(groups[r.section]??=[]).push(r.data));
 const names={children:'أطفال الروضة',tutoring:'تلاميذ دروس الدعم',childProfiles:'الملفات الإلكترونية',attendance:'الحضور والغياب',payments:'المدفوعات',periodHistory:'الفترات المؤرشفة',expenses:'المصاريف',pickupLogs:'استلام الأطفال',extras:'الأنشطة والسجلات',settings:'الأسعار والإعدادات'};
 const s=archive.summary||{};
 return `<div dir="rtl" style="font-family:Arial;line-height:1.8;color:#17213a"><h1>Universe Kids — الأرشيف الشهري</h1><h2>شهر ${escA(archive.period)}</h2><p>نسخة محفوظة بتاريخ ${archive.closedAt?.toDate?archive.closedAt.toDate().toLocaleString('ar-DZ'):''}</p><div class="uk-archive-grid">${[['أطفال الروضة',s.children],['تلاميذ الدعم',s.tutoring],['الحضور',s.present],['الغياب',s.absent],['عدد المدفوعات',s.paymentCount],['المقبوض',money(s.received)],['المصاريف',money(s.expenses)],['الصافي المسجل',money(s.net)]].map(([a,b])=>`<div class="uk-archive-card"><b>${a}</b><div>${escA(b??0)}</div></div>`).join('')}</div>${Object.entries(groups).map(([key,rows])=>`<h2>${names[key]||key} (${rows.length})</h2>${rows.map(r=>`<article style="border:1px solid #dbe4ef;border-radius:8px;padding:8px;margin:6px 0;break-inside:avoid">${Object.entries(r).filter(([k,v])=>!['id','photoData','photo'].includes(k)&&v!==''&&v!==null&&typeof v!=='object').map(([k,v])=>`<div><b>${escA(k)}:</b> ${escA(typeof v==='boolean'?(v?'نعم':'لا'):v)}</div>`).join('')}</article>`).join('')||'<p>لا توجد سجلات.</p>'}`).join('')}</div>`;
}
async function showArchive(month,pdf=false){
 const a=(await db.collection('monthlyArchives').doc(month).get({source:'server'}));if(!a.exists||a.data().status!=='closed')throw Error('الأرشيف غير مكتمل أو غير موجود.');
 const records=await loadRecords(month),html=detailHtml({period:month,...a.data()},records);
 const w=window.open('','_blank');if(!w)throw Error('اسمح بالنوافذ المنبثقة لعرض التقرير.');
 w.document.write('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>أرشيف '+escA(month)+'</title><style>body{font-family:Arial;padding:24px}.uk-archive-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.uk-archive-card{border:1px solid #ddd;padding:10px;border-radius:8px}button{padding:10px;margin:10px}@media print{button{display:none}}</style>'+html+'<button onclick="window.print()">طباعة / حفظ PDF</button></html>');w.document.close();if(pdf)setTimeout(()=>w.print(),500);
}
async function refresh(){try{renderList(await listArchives());}catch(e){$id('ukArchiveList').textContent='تعذر تحميل الأرشيف: '+e.message;}}
$id('ukArchiveClose').onclick=()=>dlg.close();
$id('ukArchiveCreate').onclick=async()=>{const m=$id('ukArchiveMonth').value,st=$id('ukArchiveCreateStatus'),b=$id('ukArchiveCreate');if(!m)return; if(!confirm('تأكيد إغلاق شهر '+m+' وحفظ نسخة ثابتة؟ لن يتم تعديل هذا الأرشيف بعد اكتماله.'))return;b.disabled=true;st.textContent='جار جمع السجلات وحفظ النسخة…';try{const sum=await createArchive(m);st.textContent='تم حفظ الأرشيف بنجاح. عدد أطفال الروضة: '+sum.children+'، الدعم: '+sum.tutoring+'، المقبوض: '+money(sum.received)+'.';await refresh();}catch(e){st.textContent='لم يكتمل الحفظ: '+e.message;}finally{b.disabled=false;}};
$id('ukArchiveList').addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;const m=b.dataset.open||b.dataset.pdf||b.dataset.clean;if(!m)return;try{if(b.dataset.clean){if(!confirm('حذف النسخة غير المكتملة فقط؟ لن تُحذف بيانات الأطفال أو المدفوعات.'))return;const ref=db.collection('monthlyArchives').doc(m),snap=await ref.collection('records').get({source:'server'});for(let i=0;i<snap.docs.length;i+=400){const batch=db.batch();snap.docs.slice(i,i+400).forEach(d=>batch.delete(d.ref));await batch.commit();}await ref.delete();await refresh();return;}await showArchive(m,!!b.dataset.pdf);}catch(err){alert(err.message);}});
const nav=document.createElement('button');nav.id='ukArchiveNav';nav.className='secondary';nav.textContent='الأرشيف الشهري الذكي';nav.hidden=true;nav.onclick=async()=>{if(!auth.currentUser||auth.currentUser.email!==ADMIN_EMAIL)return;$id('ukArchiveMonth').value=prevMonth();$id('ukArchiveCreateStatus').textContent='';$id('ukArchiveDetail').hidden=true;dlg.showModal();await refresh();};
const anchor=document.getElementById('n7');if(anchor)anchor.after(nav);
auth.onAuthStateChanged(u=>{nav.hidden=!u||u.email!==ADMIN_EMAIL;});
})();