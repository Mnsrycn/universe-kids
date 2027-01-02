export function childrenView(rows,canManage,isAdmin=false){
  return `
  <div class="page-heading"><div><h1>ملفات الأطفال</h1><p>قائمة الأطفال المسجلين حسب صلاحية الحساب.</p></div></div>
  ${canManage?'<section class="panel"><h3>تسجيل طفل جديد</h3><form id="child-form" class="form-grid"><label class="field">اسم الطفل<input name="name" required maxlength="100"></label><label class="field">القسم<select name="group"><option value="inf">الرضّع</option><option value="tam">التمهيدي</option><option value="tah">التحضيري</option></select></label><label class="field">بداية الاشتراك<input name="start" type="date" max="${today()}" required></label><label class="field">هاتف الولي<input name="phone" type="tel" dir="ltr"></label><label class="field">صورة الطفل<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label><label class="field">نظام الدوام<select name="plan"><option value="full">دوام كامل</option><option value="half">نصف يوم</option></select></label><label class="check-field"><input name="meal" type="checkbox"> وجبة الفطور</label><label class="check-field"><input name="transport" type="checkbox"> مشترك في النقل</label><button class="primary-btn" type="submit">حفظ تسجيل الطفل</button><p class="status" id="child-status" role="status"></p></form></section>':''}
  <section class="panel"><div class="row-between"><h3>الأطفال (${rows.length})</h3><input id="child-search" class="search-input" placeholder="ابحث باسم الطفل" aria-label="ابحث باسم الطفل"></div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>الاسم</th><th>القسم</th><th>بداية الاشتراك</th><th>نهاية الاشتراك</th><th>الهاتف</th><th>الحالة</th>${canManage?"<th>إجراءات</th>":""}</tr></thead><tbody id="children-rows">${childrenRowsView(rows,canManage,isAdmin)}</tbody></table></div></section>`;
}
function today(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
function groupName(g){return ({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[g]||"غير محدد");}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

export function childEditView(row){
 return `
 <div class="page-heading"><div><h1>تعديل بيانات الطفل</h1><p>تعديل المعلومات الأساسية دون تغيير فترة الاشتراك أو سجل المدفوعات.</p></div></div>
 <section class="panel"><form id="child-edit-form" class="form-grid">
 <label class="field">اسم الطفل<input name="name" required maxlength="100" value="${esc(row.name)}"></label>
 <label class="field">القسم<select name="group"><option value="inf" ${row.g==="inf"?"selected":""}>الرضّع</option><option value="tam" ${row.g==="tam"?"selected":""}>التمهيدي</option><option value="tah" ${row.g==="tah"?"selected":""}>التحضيري</option></select></label>
 <label class="field">هاتف الولي<input name="phone" type="tel" dir="ltr" value="${esc(row.phone||"")}"></label><label class="field">تحديث صورة الطفل<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>${row.photo?`<div class="field"><span>الصورة الحالية</span><img src="${esc(row.photo)}" alt="صورة الطفل" style="width:90px;height:90px;object-fit:cover;border-radius:14px"></div>`:""}
 <label class="field">نظام الدوام<select name="plan"><option value="full" ${row.plan!=="half"?"selected":""}>دوام كامل</option><option value="half" ${row.plan==="half"?"selected":""}>نصف يوم</option></select></label>
 <label class="field">الهدف / الحصص الشهرية<input name="target" type="number" min="1" max="100" value="${Math.max(1,Number(row.target)||24)}"></label>
 <label class="check-field"><input name="meal" type="checkbox" ${row.meal?"checked":""}> وجبة الفطور</label><label class="check-field"><input name="transport" type="checkbox" ${row.transport?"checked":""}> مشترك في النقل</label>
 <div class="field"><span>بداية الاشتراك</span><strong>${esc(row.start||"—")}</strong></div><div class="field"><span>نهاية الاشتراك</span><strong>${esc(row.end||"—")}</strong></div>
 <div class="row"><button class="primary-btn" type="submit">حفظ التعديلات</button><button class="quiet-btn" type="button" data-back-children>إلغاء</button></div><p class="status" id="child-edit-status" role="status"></p>
 </form></section>`;
}

export function childrenRowsView(rows,canManage,canViewProfile=false){
 return rows.map(r=>`<tr class="${r.archived?"archived-row":""}"><td>${r.photo?`<img src="${esc(r.photo)}" alt="" style="width:34px;height:34px;object-fit:cover;border-radius:10px;vertical-align:middle;margin-left:8px">`:""}${esc(r.name)}</td><td>${groupName(r.g)}</td><td>${esc(r.start||"—")}</td><td>${esc(r.end||"—")}</td><td dir="ltr">${esc(r.phone||"—")}</td><td>${r.archived?'<span class="status-overdue">مؤرشف</span>':'<span class="status-paid">نشط</span>'}</td>${canManage?`<td><button class="quiet-btn" type="button" data-pickup="${esc(r.id)}">المخولون</button> ${canViewProfile?`<button class="quiet-btn" type="button" data-profile="${esc(r.id)}">الملف الإلكتروني</button>`:""} <button class="quiet-btn" type="button" data-edit-child="${esc(r.id)}">تعديل</button> ${r.archived?`<button class="quiet-btn" type="button" data-restore-child="${esc(r.id)}">إعادة تفعيل</button>`:`<button class="quiet-btn danger-btn" type="button" data-delete-child="${esc(r.id)}">حذف</button> <button class="quiet-btn" type="button" data-parent-qr="${esc(r.id)}">QR الولي</button>`}</td>`:""}</tr>`).join("")||`<tr><td colspan="${canManage?7:6}">لا توجد سجلات ظاهرة لهذا الحساب.</td></tr>`;
}
