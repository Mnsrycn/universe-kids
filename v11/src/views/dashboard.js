export function dashboardView(session, data = null) {
  const title = session.role === "admin" ? "مركز مراقبة الروضة" : "مساحة العمل";
  const metrics = [["الأطفال المسجلون",data?.children],["طلاب الدعم",data?.tutoring],["حاضر اليوم",data?.present],["غائب اليوم",data?.absent],["اشتراكات منتهية",data?.expired]].filter(([,value]) => value !== null && value !== undefined);
  return `
    <div class="page-heading"><div><h1>${title}</h1><p>مرحباً ${escapeHtml(session.label)}، ملخص يوم ${escapeHtml(data?.date || "—")}.</p></div></div>
    <div class="metric-grid">${metrics.map(([label,value]) => `<article class="metric"><span>${label}</span><strong>${Number(value).toLocaleString("ar-DZ")}</strong></article>`).join("")}</div>
    <section class="panel"><h3>حالة لوحة المتابعة</h3><p class="notice">${data ? "تم تحميل المؤشرات المتاحة وفق صلاحيات حسابك. ستضاف المؤشرات المالية والاشتراكات التفصيلية بعد التحقق من مخطط بياناتها." : "جارٍ تحميل البيانات من Firebase…"}</p></section>
  `;
}
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char])); }
