export function dashboardView(session) {
  const title = session.role === "admin" ? "مركز مراقبة الروضة" : "مساحة العمل";
  return `
    <div class="page-heading">
      <div><h1>${title}</h1><p>مرحباً ${escapeHtml(session.label)}، هذه نقطة انطلاق النسخة الجديدة.</p></div>
    </div>
    <div class="metric-grid">
      <article class="metric"><span>الأطفال المسجلون</span><strong>—</strong></article>
      <article class="metric"><span>حضور اليوم</span><strong>—</strong></article>
      <article class="metric"><span>اشتراكات تحتاج متابعة</span><strong>—</strong></article>
      <article class="metric"><span>المدفوعات والديون</span><strong>—</strong></article>
    </div>
    <section class="panel"><h3>قاعدة العمل في V11</h3>
      <p class="notice">هذه واجهة تأسيسية جديدة. لن نعرض أرقاماً تقديرية على أنها بيانات حقيقية. ستظهر مؤشرات Firebase بعد ربط وحدات البيانات واختبار صلاحيات كل دور.</p>
    </section>
  `;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
