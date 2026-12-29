export function pickupView(child,rows,editing=null,logs=[],isAdmin=false){
  return `
  <div class="page-heading"><div><h1>المخولون باستلام الطفل</h1><p>${esc(child.name)} · لا يتم التسليم إلا بعد التحقق من هوية المستلم.</p></div><button class="quiet-btn" type="button" data-back-children>عودة إلى الأطفال</button></div>
  <section class="panel"><h3>قائمة الأشخاص المخولين (${rows.length})</h3>
  <div class="pickup-list">${rows.map(row=>{const valid=row.active&&(!row.until||row.until>=today());return `<article class="pickup-card"><div><strong>${esc(row.name)}</strong><span class="pickup-state ${valid?"valid":"invalid"}">${valid?"مخول حالياً":"غير ساري"}</span><p>${esc(row.relation)} · ${esc(row.phone||"دون هاتف")}</p>${row.until?`<small>صالح إلى: ${esc(row.until)}</small>`:""}${row.notes?`<p>${esc(row.notes)}</p>`:""}</div><div class="pickup-actions"><button class="quiet-btn" type="button" data-pickup-edit="${esc(row.id)}">تعديل</button><button class="quiet-btn" type="button" data-pickup-toggle="${esc(row.id)}" data-active="${row.active?"true":"false"}">${row.active?"إيقاف":"تفعيل"}</button></div></article>`;}).join("")||'<p class="muted">لا يوجد أشخاص مخولون مسجلون.</p>'}</div></section>
  ${isAdmin?`<section class="panel"><h3>سجل استلام الطفل</h3><form id="pickup-log-form" class="form-grid"><label class="field">الشخص المخول<select name="contactId" required><option value="">اختر المخول</option>${rows.filter(r=>r.active&&(!r.until||r.until>=today())).map(r=>`<option value="${esc(r.id)}">${esc(r.name)} — ${esc(r.relation)}</option>`).join("")}</select></label><label class="field">تاريخ ووقت الاستلام<input name="when" type="datetime-local" required value="${localDateTime()}" max="${localDateTime()}"></label><label class="field wide">ملاحظة<input name="note" maxlength="500"></label><label class="check-field"><input name="verified" type="checkbox" required> أؤكد التحقق شخصياً من هوية المستلم وصلاحية التخويل</label><button class="primary-btn" type="submit">تسجيل الاستلام</button><p id="pickup-log-status" class="status" role="status"></p></form><div class="attendance-list">${logs.map(x=>`<article class="attendance-row"><div><strong>${esc(x.person)}</strong><small>${esc(x.relation)} · ${esc((x.when||"").replace("T"," "))}</small><p>${esc(x.note||"")}</p></div><span class="status-paid">تم التحقق</span></article>`).join("")||'<p class="muted">لا توجد عمليات استلام مسجلة.</p>'}</div></section>`:""}
  <section class="panel"><h3>${editing?"تعديل شخص مخول":"إضافة شخص مخول"}</h3><form id="pickup-form" class="form-grid">
    <label class="field">الاسم الكامل<input name="name" maxlength="100" required value="${esc(editing?.name||"")}"></label>
    <label class="field">صلة القرابة أو الصفة<input name="relation" maxlength="80" required value="${esc(editing?.relation||"")}"></label>
    <label class="field">رقم الهاتف<input name="phone" type="tel" maxlength="30" value="${esc(editing?.phone||"")}"></label>
    <label class="field">صالح إلى (اختياري)<input name="until" type="date" value="${esc(editing?.until||"")}"></label>
    <label class="check-field"><input name="active" type="checkbox" ${editing?.active===false?"":"checked"}> مخول حالياً</label>
    <label class="field wide">ملاحظات أو شروط الاستلام<textarea name="notes" rows="2" maxlength="500">${esc(editing?.notes||"")}</textarea></label>
    <button class="primary-btn" type="submit">حفظ الشخص</button><p class="status" id="pickup-status" role="status"></p>
  </form></section>`;
}
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function localDateTime(){const d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16);}
