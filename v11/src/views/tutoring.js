export function tutoringView(rows,canManage,history=[]){
  return `
  <div class="page-heading"><div><h1>إدارة الدعم الخصوصي</h1><p>متابعة التلاميذ والمواد وعدد الحصص المسجلة.</p></div><button class="quiet-btn" type="button" data-route="attendance">فتح سجل الحصص</button></div>
  ${canManage?`<section class="panel"><h3>إضافة تلميذ للدعم</h3><form id="tutoring-form" class="form-grid">
    <label class="field">اسم التلميذ<input name="name" maxlength="100" required></label>
    <label class="field">المادة<input name="subject" maxlength="80" required></label>
    <label class="field">السنة الدراسية<input name="year" maxlength="20" placeholder="مثال: 2026/2027" required></label>
    <label class="field">بداية الحصص<input name="start" type="date" max="${today()}" required></label>
    <label class="field">عدد الحصص المستهدف<input name="target" type="number" min="1" max="30" value="8" required></label>
    <label class="field">هاتف الولي<input name="phone" type="tel" dir="ltr"></label>
    <button class="primary-btn" type="submit">حفظ تسجيل التلميذ</button><p class="status" id="tutoring-status" role="status"></p>
  </form></section>`:''}
  <section class="panel"><div class="row-between"><h3>التلاميذ (${rows.length})</h3><input id="tutoring-search" class="search-input" placeholder="ابحث بالاسم أو المادة"></div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>التلميذ</th><th>المادة</th><th>السنة</th><th>الحصص</th><th>البداية</th><th>الهاتف</th>${canManage?"<th>إجراء</th>":""}</tr></thead><tbody id="tutoring-rows">${rows.map(r=>rowHtml(r,canManage)).join("")||'<tr><td colspan="6">لا توجد تسجيلات دعم ظاهرة.</td></tr>'}</tbody></table></div></section>
  ${canManage?`<section class="panel"><h3>سجل دورات الدعم السابقة</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>التلميذ</th><th>المادة</th><th>الدورة</th><th>الحصص</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>${history.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.subject)}</td><td>${esc(x.start||"—")} → ${esc(x.end||"—")}</td><td>${Number(x.present||0)} / ${Number(x.target||8)}</td><td>${Number(x.amount||0).toLocaleString("fr-FR")} د.ج</td><td>${x.paid?"مدفوعة":"غير مسددة"}</td></tr>`).join("")||"<tr><td colspan=\"6\">لا توجد دورات مؤرشفة بعد.</td></tr>"}</tbody></table></div></section>`:""}`;
}
function rowHtml(r,canManage){const target=Math.max(1,Number(r.target)||8),count=Number(r.sessions)||0;return `<tr><td>${esc(r.name)}</td><td>${esc(r.subject)}</td><td>${esc(r.year)}</td><td>${count} / ${target}</td><td>${esc(r.start||"—")}</td><td dir="ltr">${esc(r.phone||"—")}</td>${canManage?`<td><button class="quiet-btn" type="button" data-edit-tutoring="${esc(r.id)}">تعديل</button> <button class="quiet-btn danger-btn" type="button" data-archive-tutoring="${esc(r.id)}">أرشفة</button></td>`:""}</tr>`;}
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

export function tutoringEditView(row){
 return `<div class="page-heading"><div><h1>تعديل بيانات تلميذ الدعم</h1><p>تعديل بيانات التسجيل دون تغيير تاريخ بداية الدورة أو سجل الحصص.</p></div></div>
 <section class="panel"><form id="tutoring-edit-form" class="form-grid">
 <label class="field">اسم التلميذ<input name="name" required value="${esc(row.name)}"></label>
 <label class="field">المادة<input name="subject" required value="${esc(row.subject)}"></label>
 <label class="field">السنة الدراسية<input name="year" required value="${esc(row.year)}"></label>
 <label class="field">عدد الحصص المستهدف<input name="target" type="number" min="1" max="30" required value="${Math.max(1,Number(row.target)||8)}"></label>
 <label class="field">هاتف الولي<input name="phone" dir="ltr" value="${esc(row.phone||"")}"></label>
 <div class="field"><span>بداية الدورة</span><strong>${esc(row.start||"—")}</strong></div>
 <div class="row"><button class="primary-btn" type="submit">حفظ التعديلات</button><button class="quiet-btn" type="button" data-back-tutoring>إلغاء</button></div><p id="tutoring-edit-status" class="status" role="status"></p>
 </form></section>`;
}
