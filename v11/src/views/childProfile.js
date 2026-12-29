import { childProfileSections } from "../services/childProfiles.js";
export function childProfileView(child,profile,history=[]){
  return `
  <div class="page-heading"><div><h1>ملف الطفل</h1><p>${esc(child.name)} · ملف معلومات مستقل عن سجل الاشتراك.</p></div><button class="quiet-btn" type="button" data-back-children>عودة إلى الأطفال</button></div>
  <section class="panel"><form id="profile-form">
    ${childProfileSections.map(([title,fields])=>`<section class="profile-section"><h3>${title}</h3><div class="form-grid">${fields.map(([key,label,type])=>type==="textarea"?`<label class="field wide">${label}<textarea name="${key}" rows="3">${esc(profile[key]||"")}</textarea></label>`:`<label class="field">${label}<input name="${key}" type="${type||"text"}" value="${esc(profile[key]||"")}"></label>`).join("")}</div></section>`).join("")}
    <p class="notice">هذه البيانات الإضافية تظهر للمدير فقط. أدخل المعلومات الضرورية بموافقة ولي الطفل، وتجنب تسجيل تفاصيل غير لازمة.</p>
    <div class="actions"><button class="primary-btn" type="submit">حفظ الملف</button><p class="status" id="profile-status" role="status"></p></div>
  </form></section>
  <section class="panel"><h3>سجل نسخ الملف السابقة</h3><p class="muted">تُحفظ نسخة من الملف قبل كل تعديل لاحق، للرجوع إلى المعلومات السابقة عند الحاجة.</p><div class="attendance-list">${history.map(item=>`<article class="attendance-row"><div><strong>${esc((item.changedAt||"").replace("T"," ").slice(0,16))}</strong><small>نسخة محفوظة قبل التعديل · ${esc(item.changedBy||"المدير")}</small></div><details><summary>عرض النسخة</summary><div class="profile-history-values">${Object.entries(item.snapshot||{}).filter(([key,value])=>key!=="type"&&key!=="childId"&&String(value||"").trim()).map(([key,value])=>`<p><strong>${esc(key)}:</strong> ${esc(value)}</p>`).join("")||"<p>لا توجد تفاصيل إضافية.</p>"}</div></details></article>`).join("")||'<p class="muted">لا توجد تعديلات سابقة محفوظة.</p>'}</div></section>`;
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
