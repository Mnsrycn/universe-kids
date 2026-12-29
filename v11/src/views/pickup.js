export function pickupView(child,rows,editing=null){
  return `
  <div class="page-heading"><div><h1>المخولون باستلام الطفل</h1><p>${esc(child.name)} · لا يتم التسليم إلا بعد التحقق من هوية المستلم.</p></div><button class="quiet-btn" type="button" data-back-children>عودة إلى الأطفال</button></div>
  <section class="panel"><h3>قائمة الأشخاص المخولين (${rows.length})</h3>
  <div class="pickup-list">${rows.map(row=>{const valid=row.active&&(!row.until||row.until>=today());return `<article class="pickup-card"><div><strong>${esc(row.name)}</strong><span class="pickup-state ${valid?"valid":"invalid"}">${valid?"مخول حالياً":"غير ساري"}</span><p>${esc(row.relation)} · ${esc(row.phone||"دون هاتف")}</p>${row.until?`<small>صالح إلى: ${esc(row.until)}</small>`:""}${row.notes?`<p>${esc(row.notes)}</p>`:""}</div><div class="pickup-actions"><button class="quiet-btn" type="button" data-pickup-edit="${esc(row.id)}">تعديل</button><button class="quiet-btn" type="button" data-pickup-toggle="${esc(row.id)}" data-active="${row.active?"true":"false"}">${row.active?"إيقاف":"تفعيل"}</button></div></article>`;}).join("")||'<p class="muted">لا يوجد أشخاص مخولون مسجلون.</p>'}</div></section>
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
