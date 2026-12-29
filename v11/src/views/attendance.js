export function attendanceView(data){
  return `
  <div class="page-heading"><div><h1>${data.tutoring?"متابعة حصص الدعم":"تسجيل الحضور والغياب"}</h1><p>تاريخ السجل: ${esc(data.date)} · ${data.students.length} سجل</p></div><label class="field compact">التاريخ<input id="attendance-date" type="date" value="${esc(data.date)}" max="${today()}"></label></div>
  <section class="panel"><div class="attendance-list">${data.students.map((s,i)=>{const status=data.byId[s.id]?.status;return `<article class="attendance-row"><div><strong>${esc(s.name)}</strong><small>${data.tutoring?esc(s.subject||"دعم خصوصي")+" · "+esc(s.year||""):"رقم "+esc(s.num||i+1)+" · "+groupName(s.g)}</small></div><div class="attendance-actions"><button class="status-btn present ${status==="p"?"selected":""}" data-mark="p" data-id="${esc(s.id)}">${status==="p"?"✓ حاضر":"حاضر"}</button><button class="status-btn absent ${status==="a"?"selected":""}" data-mark="a" data-id="${esc(s.id)}">${status==="a"?"✓ غائب":"غائب"}</button></div></article>`;}).join("")||'<p class="muted">لا توجد أسماء مسجلة في هذا النطاق.</p>'}</div><p class="status" id="attendance-status" role="status"></p></section>`;
}
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function groupName(g){return ({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[g]||"");}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
