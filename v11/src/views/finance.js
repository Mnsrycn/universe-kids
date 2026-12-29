export function financeView(data,session,receipt=null){
 const admin=session.role==="admin",today=localDate(),month=today.slice(0,7);
 const current=data.rows.map(r=>{const key=r.id+"_"+(r.start||"");const payment=data.payments.find(p=>p.docId===key);const amount=r.kind==="tutoring"?(Number(data.prices.tut)||0):(Number(data.prices[r.plan==="half"?"half":"full"])||0)+(r.meal?(Number(data.prices.meal)||0):0)+(r.transport?(Number(data.prices.transport)||0):0);const expired=r.kind==="children"&&today>(r.end||addDays(r.start,30));const cycleComplete=r.kind==="tutoring"&&r.sessions>=Math.max(1,Number(r.target)||8);return {...r,payment,amount,key,expired,renewRequired:expired||cycleComplete};});
 const paidMonth=data.payments.filter(p=>(p.at||"").slice(0,7)===month).reduce((n,p)=>n+(Number(p.amount)||0),0);
 const unpaid=current.filter(r=>!r.payment&&r.amount>0);
 const debts=data.history.filter(r=>!r.paid&&Number(r.amount)>0);
 const debtTotal=debts.reduce((n,r)=>n+(Number(r.amount)||0),0);
 const expenses=data.expenses.filter(e=>(e.date||"").slice(0,7)===month);
 const expenseTotal=expenses.reduce((n,e)=>n+(Number(e.amount)||0),0);
 return `
 <div class="page-heading"><div><h1>المالية والمدفوعات</h1><p>متابعة الاشتراكات، التحصيل، الديون والمصاريف.</p></div></div>
 ${receipt?`<section class="panel receipt-panel" id="receipt-panel"><div class="row-between"><div><h3>${receipt.status==="مدفوع"?"وصل دفع":"فاتورة اشتراك"}</h3><p class="muted">Universe Kids · روضة النجاح</p></div><strong>${esc(receipt.status||"غير مدفوع")}</strong></div><div class="receipt-grid"><div><small>الطفل / التلميذ</small><strong>${esc(receipt.name||"—")}</strong></div><div><small>رقم المستند</small><strong dir="ltr">${esc(receipt.id||"—")}</strong></div><div><small>الفترة</small><strong>${esc(receipt.start||"—")} ${receipt.periodEnd?"→ "+esc(receipt.periodEnd):""}</strong></div><div><small>تاريخ الدفع</small><strong>${esc(receipt.at||"غير مدفوع")}</strong></div><div><small>النوع</small><strong>${receipt.kind==="tutoring"?"الدعم الخصوصي":"الروضة"}</strong></div><div><small>الخدمات</small><strong>${receipt.kind==="tutoring"?"حصص الدعم":(receipt.plan==="half"?"نصف يوم":"دوام كامل")+(receipt.meal?" · وجبة":"")+(receipt.transport?" · نقل":"")}</strong></div><div><small>المبلغ</small><strong>${money(receipt.amount)}</strong></div></div><button class="primary-btn" type="button" data-print-receipt>طباعة المستند / حفظ PDF</button></section>`:""}
 <section class="dashboard-metrics finance-metrics">
 <article class="dashboard-metric"><span class="dashboard-metric-label">تحصيلات هذا الشهر</span><strong>${money(paidMonth)}</strong><small>حسب المدفوعات المسجلة</small></article>
 <article class="dashboard-metric"><span class="dashboard-metric-label">اشتراكات غير مدفوعة</span><strong>${unpaid.length}</strong><small>${money(unpaid.reduce((n,r)=>n+r.amount,0))} مستحقات حالية</small></article>
 <article class="dashboard-metric"><span class="dashboard-metric-label">ديون الفترات المؤرشفة</span><strong>${money(debtTotal)}</strong><small>${debts.length} فترة غير مسددة</small></article>
 ${admin?'<article class="dashboard-metric"><span class="dashboard-metric-label">مصاريف الشهر</span><strong>'+money(expenseTotal)+'</strong><small>صافي التحصيل: '+money(paidMonth-expenseTotal)+'</small></article>':''}
 </section>
 <section class="panel"><div class="row-between"><h3>الاشتراكات والمدفوعات</h3><span class="muted">${current.length} مشترك</span></div>
 <div class="table-wrap"><table class="data-table"><thead><tr><th>الاسم</th><th>النوع</th><th>الفترة الحالية</th><th>المبلغ</th><th>الحالة</th><th>الإجراء</th></tr></thead><tbody>
 ${current.map(r=>'<tr><td>'+esc(r.name)+(r.subject?' · '+esc(r.subject):'')+'</td><td>'+(r.kind==="children"?"الروضة":"الدعم")+'</td><td>'+esc(r.start||"—")+(r.kind==="children"?" → "+esc(r.end||"—"):"")+'</td><td>'+money(r.payment?.amount??r.amount)+'</td><td>'+(r.payment?'<span class="status-paid">مدفوع</span>':r.expired?'<span class="status-overdue">منتهٍ · غير مدفوع</span>':'<span class="status-unpaid">غير مدفوع</span>')+'</td><td>'+(r.renewRequired&&(admin||session.role==="secretary")?'<button class="primary-btn finance-pay" type="button" data-pay-kind="'+r.kind+'" data-pay-id="'+esc(r.id)+'">تجديد الاشتراك</button>':r.payment?'<span class="muted">مسجل</span>':(admin||session.role==="secretary")?'<button class="primary-btn finance-pay" type="button" data-pay-kind="'+r.kind+'" data-pay-id="'+esc(r.id)+'">تسجيل الدفع</button>':'—')+' <button class="quiet-btn" type="button" data-print-document="'+esc(r.key)+'" data-document-kind="'+r.kind+'">'+(r.payment?'طباعة الوصل':'طباعة الفاتورة')+'</button></td></tr>').join("")||'<tr><td colspan="6">لا توجد اشتراكات.</td></tr>'}
 </tbody></table></div><p class="status" id="finance-status" role="status"></p></section>
 ${data.debtReview?.length?'<section class="panel"><h3>حضور بعد انتهاء الاشتراك — يحتاج مراجعة مالية</h3><p class="muted">هذه سجلات حضور سمح النظام بتسجيلها بعد نهاية الاشتراك. لا يُفترض مبلغ دين تلقائياً قبل مراجعة الفترة والأسعار.</p><div class="table-wrap"><table class="data-table"><thead><tr><th>الطفل</th><th>القسم</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody>'+data.debtReview.map(x=>{const child=data.rows.find(r=>r.id===x.childId&&r.kind==="children");return '<tr><td>'+esc(child?.name||x.childId)+'</td><td>'+({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[x.group]||"—")+'</td><td>'+esc(x.date)+'</td><td>'+(x.status==="p"?"حضور":"غياب")+'</td></tr>';}).join("")+'</tbody></table></div></section>':''}
 ${debts.length?'<section class="panel"><h3>ديون الفترات السابقة</h3><div class="table-wrap"><table class="data-table"><thead><tr><th>الاسم</th><th>الفترة</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>'+debts.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.start||"—")+' → '+esc(r.end||"—")+'</td><td>'+money(r.amount)+'</td><td>غير مسدد</td></tr>').join("")+'</tbody></table></div></section>':''}
 ${admin?adminSections(data,expenses,month):''}`;
}
function adminSections(data,expenses,month){
 const p=data.prices||{};
 return `
 <section class="panel"><h3>إعدادات الأسعار</h3><form id="prices-form" class="form-grid">
 ${priceField("full","دوام كامل",p.full)}${priceField("half","نصف يوم",p.half)}${priceField("meal","وجبة الفطور",p.meal)}${priceField("transport","النقل",p.transport)}${priceField("tut","الدعم الخصوصي",p.tut)}
 <button class="primary-btn" type="submit">حفظ الأسعار</button><p class="status" id="prices-status" role="status"></p></form></section>
 <section class="panel"><h3>تسجيل مصروف</h3><form id="expense-form" class="form-grid">
 <label class="field">بيان المصروف<input name="name" required maxlength="120"></label><label class="field">التاريخ<input name="date" type="date" value="${today()}" required></label>
 <label class="field">المبلغ بالدينار<input name="amount" type="number" min="1" step="1" required></label><label class="field">الفئة<select name="category"><option>رواتب</option><option>إيجار</option><option>مستلزمات</option><option>كهرباء وماء</option><option>أخرى</option></select></label>
 <button class="primary-btn" type="submit">حفظ المصروف</button><p class="status" id="expense-status" role="status"></p></form>
 <div class="row-between"><h3>مصاريف الشهر</h3><label class="field compact">الشهر<input id="expense-month" type="month" value="${month}"></label></div><div id="expense-list">${expenseRows(expenses,month)}</div></section>`;
}
function expenseRows(rows,month){const list=rows.filter(e=>(e.date||"").slice(0,7)===month).sort((a,b)=>b.date.localeCompare(a.date));return '<p><strong>الإجمالي: '+money(list.reduce((n,e)=>n+(Number(e.amount)||0),0))+'</strong></p>'+list.map(e=>'<article class="expense-row"><div><strong>'+esc(e.name)+'</strong><small>'+esc(e.date)+' · '+esc(e.cat||"أخرى")+'</small></div><strong>'+money(e.amount)+'</strong><button class="quiet-btn danger-btn" type="button" data-delete-expense="'+esc(e.id)+'">حذف</button></article>').join("")||'<p class="muted">لا توجد مصاريف لهذا الشهر.</p>';}
function priceField(name,label,value){return '<label class="field">'+label+'<input name="'+name+'" type="number" min="0" step="1" value="'+esc(value??0)+'" required></label>';}
function money(value){return Math.round(Number(value)||0).toLocaleString("fr-FR")+" د.ج";}
function addDays(value,n){if(!value)return "";const [y,m,d]=value.split("-").map(Number);const x=new Date(Date.UTC(y,m-1,d+n));return x.toISOString().slice(0,10);}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function localDate(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);}
