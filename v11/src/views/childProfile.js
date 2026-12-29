import { childProfileSections } from "../services/childProfiles.js";
export function childProfileView(child,profile){
  return `
  <div class="page-heading"><div><h1>ملف الطفل</h1><p>${esc(child.name)} · ملف معلومات مستقل عن سجل الاشتراك.</p></div><button class="quiet-btn" type="button" data-back-children>عودة إلى الأطفال</button></div>
  <section class="panel"><form id="profile-form">
    ${childProfileSections.map(([title,fields])=>`<section class="profile-section"><h3>${title}</h3><div class="form-grid">${fields.map(([key,label,type])=>type==="textarea"?`<label class="field wide">${label}<textarea name="${key}" rows="3">${esc(profile[key]||"")}</textarea></label>`:`<label class="field">${label}<input name="${key}" type="${type||"text"}" value="${esc(profile[key]||"")}"></label>`).join("")}</div></section>`).join("")}
    <p class="notice">هذه البيانات الإضافية تظهر للمدير فقط. أدخل المعلومات الضرورية بموافقة ولي الطفل، وتجنب تسجيل تفاصيل غير لازمة.</p>
    <div class="actions"><button class="primary-btn" type="submit">حفظ الملف</button><p class="status" id="profile-status" role="status"></p></div>
  </form></section>`;
}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
