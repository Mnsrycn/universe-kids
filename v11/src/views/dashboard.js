export function dashboardView(session, data = null) {
  const title = session.role === "admin" ? "مركز مراقبة الروضة" : "مساحة العمل";
  const items = [
    ["الأطفال المسجلون",data?.children,"♧","عدد الملفات المسجلة"],
    ["طلاب الدعم",data?.tutoring,"✎","الدعم الخصوصي"],
    ["حاضر اليوم",data?.present,"✓","سجل الحضور اليومي"],
    ["غائب اليوم",data?.absent,"−","سجل الغياب اليومي"],
    ["اشتراكات منتهية",data?.expired,"!","تحتاج إلى متابعة"],
    ["حاضر من الطاقم",data?.staffPresent,"♙","دوام الموظفين اليوم"],
    ["غائب من الطاقم",data?.staffAbsent,"−","دوام الموظفين اليوم"],
    ["تحصيل الشهر",data?.revenue,"د.ج","المدفوعات المسجلة"],
    ["ديون الفترات",data?.debt,"د.ج","فترات مؤرشفة غير مسددة"],
    ["مصاريف الشهر",data?.expenses,"د.ج","المدير فقط"],
    ["رواتب الشهر",data?.payroll,"د.ج","المدير فقط"],
    ["صافي الشهر",data?.net,"د.ج","بعد المصاريف والرواتب"]
  ].filter(([,value]) => value !== null && value !== undefined);
  const present = Math.max(0,Number(data?.present)||0);
  const absent = Math.max(0,Number(data?.absent)||0);
  const total = present + absent;
  const presentWidth = total ? Math.round(present / total * 100) : 0;
  const expired = Math.max(0,Number(data?.expired)||0);
  const shortcuts = [
    ["children","إدارة ملفات الأطفال","♧"],
    ["attendance","تسجيل الحضور والغياب","✓"],
    ["tutoring","الدعم الخصوصي","✎"],
    ["finance","الاشتراكات والدفع","د"],
    ["staff","إدارة الموظفين","♙"],
    ["reports","التقارير والأرشيف","▤"]
  ].filter(([route]) => (permissionsFor(session.role)).includes(route));
  return `
    <div class="dashboard-shell">
      <section class="dashboard-hero">
        <div class="dashboard-hero-copy">
          <p class="dashboard-eyebrow">UNIVERSE KIDS · ADMIN WORKSPACE</p>
          <h1>${title}</h1>
          <p>مرحباً ${escapeHtml(session.label)}، إليك ملخص العمل اليومي.</p>
        </div>
        <div class="dashboard-date"><b>◷</b><span>${escapeHtml(data?.date || "جارٍ تحميل التاريخ…")}</span></div>
      </section>
      <section class="dashboard-metrics" aria-label="المؤشرات الرئيسية">
        ${items.map(([label,value,icon,note]) => `
          <article class="dashboard-metric">
            <div class="dashboard-metric-top"><span class="dashboard-metric-label">${label}</span><span class="dashboard-metric-icon" aria-hidden="true">${icon}</span></div>
            <strong>${["تحصيل الشهر","ديون الفترات","مصاريف الشهر","رواتب الشهر","صافي الشهر"].includes(label)?Number(value).toLocaleString("fr-FR")+" د.ج":Number(value).toLocaleString("ar-DZ")}</strong><small>${note}</small>
          </article>`).join("")}
        ${!data ? '<article class="dashboard-metric"><div class="dashboard-metric-top"><span class="dashboard-metric-label">حالة الاتصال</span><span class="dashboard-metric-icon">…</span></div><strong>—</strong><small>جارٍ جلب البيانات من Firebase</small></article>' : ""}
      </section>
      <section class="dashboard-lower">
        <article class="dashboard-card">
          <div class="dashboard-card-head"><h3>ملخص الحضور اليومي</h3><span>${total ? total.toLocaleString("ar-DZ")+" سجل" : "لا توجد سجلات بعد"}</span></div>
          <div class="attendance-summary">
            <div class="attendance-stat"><span>الحضور</span><strong>${present.toLocaleString("ar-DZ")}</strong><div class="progress-track"><div class="progress-fill" style="width:${presentWidth}%"></div></div></div>
            <div class="attendance-stat"><span>الغياب</span><strong>${absent.toLocaleString("ar-DZ")}</strong><div class="progress-track"><div class="progress-fill warning" style="width:${total ? 100-presentWidth : 0}%"></div></div></div>
          </div>
          <p class="dashboard-footnote">تعرض هذه المؤشرات السجلات التي تم تحميلها من قاعدة البيانات وفق صلاحيات حسابك.</p>
        </article>
        <article class="dashboard-card">
          <div class="dashboard-card-head"><h3>متابعة الاشتراكات</h3><span>مؤشر المتابعة</span></div>
          <div class="attendance-stat"><span>اشتراكات منتهية</span><strong>${data && data.expired !== null ? expired.toLocaleString("ar-DZ") : "—"}</strong><div class="progress-track"><div class="progress-fill warning" style="width:${expired ? 100 : 0}%"></div></div></div>
          <p class="dashboard-footnote">انتهاء الاشتراك لا ينبغي أن يمنع تسجيل الحضور؛ ستُربط مستحقات الدين بوحدة المالية ضمن استكمالها.</p>
        </article>
      </section>
      ${Array.isArray(data?.expiringChildren) && data.expiringChildren.length ? `
      <section class="dashboard-card subscription-alerts">
        <div class="dashboard-card-head">
          <div><h3>تنبيهات انتهاء الاشتراكات</h3><span>اشتراكات منتهية أو ستنتهي خلال 7 أيام</span></div>
          <strong>${data.expiringChildren.length}</strong>
        </div>
        <div class="subscription-alert-list">
          ${data.expiringChildren.map(row=>`
            <article class="subscription-alert-row">
              <div><strong>${escapeHtml(row.name)}</strong><small>تاريخ الانتهاء: ${escapeHtml(row.end)}</small></div>
              <span class="${row.daysRemaining<0?"status-overdue":row.daysRemaining===0?"status-overdue":"status-unpaid"}">${row.daysRemaining<0?"منتهٍ منذ "+Math.abs(row.daysRemaining)+" يوم":row.daysRemaining===0?"ينتهي اليوم":"متبقٍ "+row.daysRemaining+" يوم"}</span>
              <button class="quiet-btn" type="button" data-route="finance">فتح الدفع</button>
            </article>`).join("")}
        </div>
      </section>` : data ? `
      <section class="dashboard-card subscription-alerts">
        <div class="dashboard-card-head"><h3>تنبيهات انتهاء الاشتراكات</h3></div>
        <p class="dashboard-footnote">لا توجد اشتراكات منتهية أو ستنتهي خلال الأيام السبعة القادمة.</p>
        <button class="quiet-btn" type="button" data-route="finance">فتح الاشتراكات والدفع</button>
      </section>` : ""}
      <section class="dashboard-card">
        <div class="dashboard-card-head"><h3>الوصول السريع</h3><span>الأقسام المتاحة لحسابك</span></div>
        <div class="dashboard-shortcuts">${shortcuts.map(([route,label,icon])=>`<button class="dashboard-shortcut" type="button" data-route="${route}"><i aria-hidden="true">${icon}</i><span>${label}</span></button>`).join("")}</div>
      </section>
    </div>
  `;
}
function permissionsFor(role) {
  return {
    admin:["children","attendance","tutoring","finance","staff","reports"],
    secretary:["children","attendance","tutoring","finance","staff"],
    infant:["children","attendance"],
    preschool:["children","attendance"],
    preparatory:["children","attendance"],
    tutoring:["attendance","tutoring"]
  }[role] || [];
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
