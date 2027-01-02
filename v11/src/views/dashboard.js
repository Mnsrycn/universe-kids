
function money(value) {
  return Math.round(Number(value)||0).toLocaleString("fr-FR")+" د.ج";
}
function smartAnalysis(data) {
  const months=Array.isArray(data?.months)?data.months:[];
  if(!months.length)return "";
  const current=months[months.length-1];
  const latestCompleted=months.length>1?months[months.length-2]:null;
  const priorCompleted=months.length>2?months[months.length-3]:null;
  const currentNet=(Number(current.in)||0)-(Number(current.out)||0);
  const latestCompletedNet=latestCompleted?(Number(latestCompleted.in)||0)-(Number(latestCompleted.out)||0):null;
  const priorCompletedNet=priorCompleted?(Number(priorCompleted.in)||0)-(Number(priorCompleted.out)||0):null;
  const delta=latestCompleted&&priorCompleted?latestCompletedNet-priorCompletedNet:null;
  const attendance=Number(data.present)||0, absence=Number(data.absent)||0;
  const attendanceTotal=attendance+absence;
  const attendanceRate=attendanceTotal?Math.round(attendance/attendanceTotal*100):null;
  const advice=[];
  if(currentNet<0)advice.push("المصاريف والرواتب المسجلة تجاوزت التحصيل هذا الشهر؛ راجع تفاصيل المصاريف قبل اتخاذ قرار.");
  if(delta!==null&&delta<0)advice.push("صافي آخر شهر مكتمل أقل من الشهر المكتمل الذي قبله؛ راجع التحصيل والمصاريف المسجلة.");
  else if(delta!==null&&delta>0)advice.push("صافي آخر شهر مكتمل أعلى من الشهر المكتمل الذي قبله؛ تحقق من استمرار التحسن.");
  if(attendanceRate!==null&&attendanceRate<80)advice.push("نسبة الحضور من سجلات اليوم "+attendanceRate+"%؛ راجع الغيابات وأسبابها.");
  if(!advice.length)advice.push("لا تظهر إشارة استثنائية من المؤشرات المتاحة حالياً. استمر في تسجيل كل التحصيلات والمصاريف بانتظام.");
  const rows=[...months].reverse().map(m=>{
    const net=(Number(m.in)||0)-(Number(m.out)||0);
    return "<tr><td>"+escapeHtml(m.key)+"</td><td>"+money(m.in)+"</td><td>"+money(m.out)+"</td><td>"+money(net)+"</td></tr>";
  }).join("");
  return `
    <section class="dashboard-card smart-analysis">
      <div class="dashboard-card-head"><div><h3>مركز التحليل الذكي</h3><span>قراءة تلقائية للبيانات المالية والتشغيلية</span></div><span class="smart-analysis-badge">تحليل محلي</span></div>
      <div class="dashboard-metrics">
        <article class="dashboard-metric"><div class="dashboard-metric-top"><span class="dashboard-metric-label">صافي آخر شهر مكتمل</span></div><strong>${latestCompleted?money(latestCompletedNet):"غير متاح"}</strong><small>${latestCompleted?escapeHtml(latestCompleted.key):"لا توجد بيانات مكتملة"}</small></article>
        <article class="dashboard-metric"><div class="dashboard-metric-top"><span class="dashboard-metric-label">التغير عن الشهر المكتمل السابق</span></div><strong>${delta===null?"غير متاح":(delta>0?"+":"")+money(delta)}</strong><small>${delta===null?"تحتاج بيانات شهرين مكتملين":escapeHtml(priorCompleted.key)+" → "+escapeHtml(latestCompleted.key)}</small></article>
        <article class="dashboard-metric"><div class="dashboard-metric-top"><span class="dashboard-metric-label">نسبة حضور اليوم</span></div><strong>${attendanceRate===null?"—":attendanceRate+"%"}</strong><small>${attendanceTotal?attendance+" حاضر · "+absence+" غائب":"لا توجد سجلات حضور اليوم"}</small></article>
      </div>
      <div class="dashboard-card-head"><h3>استنتاجات وتوصيات</h3></div>
      <ul class="smart-advice">${advice.map(item=>"<li>"+escapeHtml(item)+"</li>").join("")}</ul>
      <details><summary>تفاصيل التحليل المالي لآخر 12 شهراً</summary><div class="table-wrap"><table><thead><tr><th>الشهر</th><th>التحصيل</th><th>المصاريف والرواتب</th><th>الصافي</th></tr></thead><tbody>${rows}</tbody></table></div></details>
      <p class="dashboard-footnote">الشهر الحالي حتى تاريخه؛ المقارنة الشهرية بين آخر شهرين مكتملين. هذه مؤشرات إرشادية مبنية على السجلات المتاحة فقط، وليست توقعاً مضموناً أو حكماً محاسبياً. لا تُرسل بيانات الروضة إلى أي خدمة خارجية.</p>
    </section>`;
}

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
  const notices = [];
  if (data) {
    if ((session.role==="admin"||session.role==="secretary") && Number(data.expired)>0) notices.push({text:"هناك "+Number(data.expired)+" اشتراك منتهٍ يحتاج إلى متابعة.",route:"finance"});
    if ((session.role==="admin"||session.role==="secretary") && Number(data.debt)>0) notices.push({text:"توجد ديون فترات مؤرشفة غير مسددة بقيمة "+money(data.debt)+".",route:"finance"});
    const expiring=(data.expiringChildren||[]).filter(row=>row.daysRemaining>=0);
    if ((session.role==="admin"||session.role==="secretary") && expiring.length) notices.push({text:"هناك "+expiring.length+" اشتراكاً سينتهي خلال الأيام السبعة القادمة.",route:"finance"});
    if (Number(data.present||0)+Number(data.absent||0)===0) notices.push({text:"لم تُسجل حالات حضور أو غياب لهذا اليوم بعد.",route:"attendance"});
  }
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
      ${data ? `
      <section class="dashboard-card" aria-label="التنبيهات">
        <div class="dashboard-card-head"><h3>🔔 التنبيهات</h3><span>${notices.length ? notices.length+" تنبيه" : "الحالة مستقرة"}</span></div>
        ${notices.length ? '<ul class="smart-advice">'+notices.map(item=>'<li>'+escapeHtml(item.text)+' <button class="quiet-btn" type="button" data-route="'+item.route+'">متابعة</button></li>').join("")+'</ul>' : '<p class="dashboard-footnote">لا توجد تنبيهات تتطلب إجراءً حالياً.</p>'}
      </section>` : ""}
      <section class="dashboard-metrics" aria-label="المؤشرات الرئيسية">
        ${items.map(([label,value,icon,note]) => `
          <article class="dashboard-metric">
            <div class="dashboard-metric-top"><span class="dashboard-metric-label">${label}</span><span class="dashboard-metric-icon" aria-hidden="true">${icon}</span></div>
            <strong>${["تحصيل الشهر","ديون الفترات","مصاريف الشهر","رواتب الشهر","صافي الشهر"].includes(label)?Number(value).toLocaleString("fr-FR")+" د.ج":Number(value).toLocaleString("ar-DZ")}</strong><small>${note}</small>
          </article>`).join("")}
        ${!data ? '<article class="dashboard-metric"><div class="dashboard-metric-top"><span class="dashboard-metric-label">حالة الاتصال</span><span class="dashboard-metric-icon">…</span></div><strong>—</strong><small>جارٍ جلب البيانات من Firebase</small></article>' : ""}
      </section>
      ${session.role === "admin" && data?.months ? smartAnalysis(data) : ""}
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
