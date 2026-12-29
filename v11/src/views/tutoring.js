export function tutoringView(rows,canManage){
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
  <div class="table-wrap"><table class="data-table"><thead><tr><th>التلميذ</th><th>المادة</th><th>السنة</th><th>الحصص</th><th>البداية</th><th>الهاتف</th></tr></thead><tbody id="tutoring-rows">${rows.map(r=>rowHtml(r)).join("")||'<tr><td colspan="6">لا توجد تسجيلات دعم ظاهرة.</td></tr>'}</tbody></table></div></section>`;
}
function rowHtml(r){const target=Math.max(1,Number(r.target)||8),count=Number(r.sessions)||0;return `<tr><td>${esc(r.name)}</td><td>${esc(r.subject)}</td><td>${esc(r.year)}</td><td>${count} / ${target}</td><td>${esc(r.start||"—")}</td><td dir="ltr">${esc(r.phone||"—")}</td></tr>`;}
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
