import { initializeFirebase } from "./core/firebase.js";
import { enablePushNotifications } from "./services/pushNotifications.js";
import { resolveSession, permissions } from "./core/session.js";
import { Router } from "./core/router.js";
import { dashboardView } from "./views/dashboard.js";
import { loadDashboard } from "./services/dashboard.js";
import { loadChildren, createChild, deleteChild, updateChild, archiveInactiveChildren, restoreArchivedChild } from "./services/children.js";
import { loadAttendance, markAttendance } from "./services/attendance.js";
import { childrenView, childrenRowsView, childEditView } from "./views/children.js";
import { attendanceView } from "./views/attendance.js";
import { loadChildProfile, loadChildProfileHistory, saveChildProfile } from "./services/childProfiles.js";
import { childProfileView } from "./views/childProfile.js";
import { loadPickupContacts, savePickupContact, togglePickupContact, loadPickupLogs, recordPickupHandover } from "./services/pickup.js";
import { pickupView } from "./views/pickup.js";
import { loadTutoring, loadTutoringHistory, createTutoring, updateTutoring, archiveTutoring } from "./services/tutoring.js";
import { tutoringView, tutoringEditView } from "./views/tutoring.js";
import { loadFinance, savePrices, recordPayment, addExpense, deleteExpense, createAttendanceDebt, settleAttendanceDebt } from "./services/finance.js";
import { financeView } from "./views/finance.js";
import { loadStaff, saveStaffMember, setStaffActive, recordStaffAttendance, savePayrollSettings, recordSalaryPayment, addStaffAdvance, settleStaffAdvance, addStaffLeave } from "./services/staff.js";
import { staffView, staffEditView } from "./views/staff.js";
import { loadOperations, saveOperation, archiveOperation, loadReports, createMonthlyArchive, loadMonthlyArchive } from "./services/operations.js";
import { operationsView } from "./views/operations.js";
import { reportsView, monthlyArchiveView } from "./views/reports.js";
import { createParentAccess, revokeParentAccess } from "./services/parentAccess.js";

const root = document.getElementById("uk-root");
const navigation = [
  ["dashboard","الرئيسية","⌂"],
  ["children","الأطفال","♧"],
  ["attendance","الحضور","✓"],
  ["tutoring","الدعم الخصوصي","✎"],
  ["finance","الاشتراكات والدفع","د"],
  ["staff","الموظفون","♙"],
  ["operations","الأنشطة","◇"],
  ["reports","التقارير","▤"]
];
const pageNames = Object.fromEntries(navigation.map(([id,label]) => [id,label]));

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}

async function imageFileData(file){
  if(!file||!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("اختر صورة JPG أو PNG أو WebP أقل من 8 MB.");
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const image=new Image();image.onerror=reject;image.onload=()=>{const scale=Math.min(1,900/Math.max(image.width,image.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/jpeg",.7);data.length>380000?reject(new Error("الصورة كبيرة بعد الضغط؛ اختر صورة أصغر.")):resolve(data);};image.src=reader.result;};reader.readAsDataURL(file);});
}

function renderLogin(message = "") {
  root.innerHTML = `
    <main class="login-wrap"><section class="login-card">
      <img class="brand-logo" src="./icons/universe-kids-logo.svg" alt="Universe Kids">
      <h1>Universe Kids</h1><p>نظام إدارة مؤسسة Universe Kids</p>
      <form id="login-form">
        <label class="field">البريد الإلكتروني<input name="email" type="email" autocomplete="username" required></label>
        <label class="field">كلمة المرور<input name="password" type="password" autocomplete="current-password" required></label>
        <button class="primary-btn full" type="submit">تسجيل الدخول</button>
        <button class="quiet-btn full" id="reset-password" type="button">نسيت كلمة المرور؟</button>
        <button class="quiet-btn full" id="resend-verification" type="button">إعادة إرسال رسالة التوثيق</button>
        <p class="status" id="login-status" role="status">${escapeHtml(message)}</p>
      </form>
    </section></main>`;
}
function renderWorkspace(session, db, route = "dashboard") {
  const allowed = permissions[session.role] || [];
  const visible = navigation.filter(([id]) => allowed.includes(id));
  root.innerHTML = `
    <div class="workspace">
      <aside class="sidebar">
        <div class="brand"><img class="brand-logo" src="./icons/universe-kids-logo.svg" alt="Universe Kids"><div><strong>Universe Kids</strong><small>نظام إدارة المؤسسة</small></div></div>
        <div class="nav-label">القائمة الرئيسية</div>
        <nav class="nav-list" aria-label="التنقل الرئيسي">
          ${visible.map(([id,label,icon]) => `<button class="nav-item" type="button" data-route="${id}"><span aria-hidden="true">${icon}</span><span>${label}</span></button>`).join("")}
        </nav>
        <div class="sidebar-foot">V11 · بيئة إعادة البناء</div>
      </aside>
      <div class="main-area">
        <header class="topbar"><h2 id="page-title">الرئيسية</h2>
          <div class="user-chip"><span class="avatar">${escapeHtml(session.label.slice(0,1))}</span><span>${escapeHtml(session.label)}</span><span class="user-email">${escapeHtml(session.user.email || "")}</span>
          <button id="enable-push" class="quiet-btn" type="button">تفعيل الإشعارات</button>
          <button id="logout" class="quiet-btn" type="button">خروج</button></div>
        </header>
        <main class="page-content" id="page-content"></main>
      </div>
    </div>`;
  let currentChildren = [];
  let currentAttendance = null;
  let currentPickupRows = [];
  let currentPickupLogs = [];
  let currentTutoringRows = [];
  let currentTutoringHistory = [];
  let currentFinance = null;
  let currentStaff = null;
  let currentOperations = null;
  let currentReport = null;
  let router;
  let receiptOpen = false;
  const restoreFinanceFromHistory = () => {
    if (!receiptOpen) return;
    receiptOpen = false;
    if (currentFinance) pageContent.innerHTML = financeView(currentFinance,session);
  };
  const openReceipt = receipt => {
    if (!receiptOpen) history.pushState({ universeKidsReceipt:true }, "", location.href);
    receiptOpen = true;
    pageContent.innerHTML = financeView(currentFinance,session,receipt);
  };
  window.addEventListener("popstate", restoreFinanceFromHistory);
  const pageContent = root.querySelector("#page-content");
  const showError = (element, error) => { if (element) element.textContent = error?.message || "تعذر تنفيذ العملية."; };
  pageContent.addEventListener("change", event => {
    if(event.target.id!=="expense-month"||!currentFinance)return;const list=pageContent.querySelector("#expense-list");if(!list)return;
    const month=event.target.value,rows=currentFinance.expenses.filter(e=>(e.date||"").slice(0,7)===month).sort((a,b)=>b.date.localeCompare(a.date)),total=rows.reduce((n,e)=>n+(Number(e.amount)||0),0);
    list.innerHTML='<p><strong>الإجمالي: '+total.toLocaleString("fr-FR")+' د.ج</strong></p>'+rows.map(e=>'<article class="expense-row"><div><strong>'+escapeHtml(e.name)+'</strong><small>'+escapeHtml(e.date)+' · '+escapeHtml(e.cat||"أخرى")+'</small></div><strong>'+Number(e.amount||0).toLocaleString("fr-FR")+' د.ج</strong><button class="quiet-btn danger-btn" type="button" data-delete-expense="'+escapeHtml(e.id)+'">حذف</button></article>').join("")||'<p class="muted">لا توجد مصاريف لهذا الشهر.</p>';
  });
  pageContent.addEventListener("change", async event => {
    if(event.target.id==="operation-kind"&&currentOperations){pageContent.innerHTML=operationsView(currentOperations,event.target.value);return;}
    if(event.target.id==="staff-date"){
      try{currentStaff=await loadStaff(db,session,event.target.value||undefined);if(router?.current==="staff")pageContent.innerHTML=staffView(currentStaff,session);}
      catch(error){showError(pageContent.querySelector("#staff-attendance-status"),error);}return;
    }
    if (event.target.id !== "attendance-date" || !currentAttendance) return;
    const date=event.target.value;
    try {
      currentAttendance=await loadAttendance(db,session,date,(router.current==="tutoring"||session.role==="tutoring")?"s":"k");
      if (["attendance","tutoring"].includes(router?.current)) pageContent.innerHTML=attendanceView(currentAttendance);
    } catch(error) { showError(pageContent.querySelector("#attendance-status"),error); }
  });
  pageContent.addEventListener("click", async event => {
    const payButton=event.target.closest("[data-pay-kind]");
    if(payButton){
      payButton.disabled=true;const status=pageContent.querySelector("#finance-status");if(status)status.textContent="جارٍ تسجيل الدفع…";
      try{
        const kind=payButton.dataset.payKind,id=payButton.dataset.payId;
        const result=await recordPayment(db,session,kind,id,currentFinance?.prices||{});
        const receipt=result.receipt;
        let qrWarning="";
        try{
          currentFinance=await loadFinance(db,session);
          const row=currentFinance.rows.find(x=>x.id===id&&x.kind===kind);
          if(row){
            receipt.groupName=({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[row.g]||"—");
            receipt.meal=!!row.meal;receipt.transport=!!row.transport;
            if(kind==="children"){
              if(!window.QRCode)throw new Error("تعذر تحميل مولد QR.");
              const access=await createParentAccess(db,session,row),host=document.createElement("div");
              new window.QRCode(host,{text:access.url,width:180,height:180,correctLevel:window.QRCode.CorrectLevel.M});
              receipt.qrImage=host.querySelector("canvas")?.toDataURL("image/png")||host.querySelector("img")?.src;
              if(!receipt.qrImage)throw new Error("تعذر إنشاء رمز الولي.");
              receipt.qrExpires=access.expires;receipt.month=access.month;
            }
          }
        }catch(error){qrWarning=" تم الدفع، لكن تعذر تحديث البيانات أو إنشاء رمز الولي: "+(error.message||"أعد فتح الحسابات.");}
        pageContent.innerHTML=financeView(currentFinance,session,receipt);
        pageContent.querySelector("#finance-status")?.replaceChildren(document.createTextNode("تم تسجيل الدفع."+qrWarning));
      }
      catch(error){if(status)status.textContent=error.message||"تعذر تسجيل الدفع.";payButton.disabled=false;}return;
    }
    const createDebtButton=event.target.closest("[data-create-attendance-debt]");
    if(createDebtButton&&session.role==="admin"){
      const id=createDebtButton.dataset.createAttendanceDebt,input=[...pageContent.querySelectorAll("[data-debt-amount]")].find(x=>x.dataset.debtAmount===id),amount=input?.value;
      createDebtButton.disabled=true;
      try{await createAttendanceDebt(db,session,id,amount);currentFinance=await loadFinance(db,session);pageContent.innerHTML=financeView(currentFinance,session);const status=pageContent.querySelector("#finance-status");if(status)status.textContent="تم اعتماد الدين وإضافته إلى دفتر المستحقات.";}
      catch(error){createDebtButton.disabled=false;const status=pageContent.querySelector("#finance-status");if(status)status.textContent=error.message||"تعذر إنشاء الدين.";}return;
    }
    const settleDebtButton=event.target.closest("[data-settle-attendance-debt]");
    if(settleDebtButton&&(session.role==="admin"||session.role==="secretary")){
      const id=settleDebtButton.dataset.settleAttendanceDebt,input=[...pageContent.querySelectorAll("[data-debt-settle-amount]")].find(x=>x.dataset.debtSettleAmount===id),amount=input?.value;
      settleDebtButton.disabled=true;
      try{await settleAttendanceDebt(db,session,id,amount);currentFinance=await loadFinance(db,session);pageContent.innerHTML=financeView(currentFinance,session);const status=pageContent.querySelector("#finance-status");if(status)status.textContent="تم تسجيل التسوية وتحديث الرصيد المتبقي.";}
      catch(error){settleDebtButton.disabled=false;const status=pageContent.querySelector("#finance-status");if(status)status.textContent=error.message||"تعذر تسجيل التسوية.";}return;
    }
    const printDocument=event.target.closest("[data-print-document]");
    if(printDocument&&currentFinance){
      const row=currentFinance.rows.find(x=>x.id+"_"+(x.start||"")===printDocument.dataset.printDocument&&x.kind===printDocument.dataset.documentKind);
      if(!row)return;
      const key=row.id+"_"+(row.start||""),payment=currentFinance.payments.find(x=>x.docId===key);
      const prices=currentFinance.prices||{},amount=row.kind==="tutoring"?(Number(prices.tut)||0):(Number(prices[row.plan==="half"?"half":"full"])||0)+(row.meal?(Number(prices.meal)||0):0)+(row.transport?(Number(prices.transport)||0):0);
      const receipt={id:payment?.docId||key,name:row.name,kind:row.kind,subject:row.subject||"",groupName:({inf:"الرضّع",tam:"التمهيدي",tah:"التحضيري"}[row.g]||"—"),plan:row.plan||"",meal:!!row.meal,transport:!!row.transport,start:payment?.start||row.start||"",periodEnd:payment?.periodEnd||row.end||"",amount:Number(payment?.amount??amount),at:payment?.at||"",status:payment?"مدفوع":"غير مدفوع"};
      if(row.kind==="children"){
        try{
          if(!window.QRCode)throw new Error("تعذر تحميل مولّد رمز QR. تحقق من الاتصال ثم أعد المحاولة.");
          const access=await createParentAccess(db,session,row),qrHost=document.createElement("div");
          new window.QRCode(qrHost,{text:access.url,width:180,height:180,correctLevel:window.QRCode.CorrectLevel.M});
          const qrCanvas=qrHost.querySelector("canvas"),qrImage=qrCanvas?.toDataURL("image/png")||qrHost.querySelector("img")?.src;
          if(!qrImage)throw new Error("تعذر إنشاء صورة رمز الولي.");
          receipt.qrImage=qrImage;receipt.qrExpires=access.expires;receipt.month=access.month;
        }catch(error){const status=pageContent.querySelector("#finance-status");if(status)status.textContent=error.message||"تعذر إنشاء رمز ولي الأمر.";return;}
      }
      openReceipt(receipt);return;
    }
    const backFinance=event.target.closest("[data-back-finance]");
    if(backFinance){if(receiptOpen)history.back();else if(currentFinance)pageContent.innerHTML=financeView(currentFinance,session);return;}
    const printReceipt=event.target.closest("[data-print-receipt]");
    if(printReceipt){
      if(printReceipt.disabled)return;
      printReceipt.disabled=true;
      const cleanup=()=>{document.body.classList.remove("print-receipt");printReceipt.disabled=false;};
      const status=pageContent.querySelector("#finance-status");
      document.body.classList.add("print-receipt");
      try{
        const native=window.Capacitor?.isNativePlatform?.()===true;
        if(native){
          const {Printer}=await import("@capgo/capacitor-printer");
          await Printer.printWebView({name:"Universe Kids - Invoice"});
          cleanup();
        }else if(typeof window.print==="function"){
          window.addEventListener("afterprint",cleanup,{once:true});
          window.print();
          cleanup();
        }else throw new Error("خدمة الطباعة غير متاحة على هذا الجهاز.");
      }catch(error){
        cleanup();
        if(status)status.textContent="تعذرت الطباعة: "+(error?.message||"يرجى إعادة المحاولة.");
      }
      return;
    }
    const expenseButton=event.target.closest("[data-delete-expense]");
    if(expenseButton&&session.role==="admin"){
      if(!window.confirm("تأكيد حذف سجل المصروف؟"))return;expenseButton.disabled=true;
      try{await deleteExpense(db,session,expenseButton.dataset.deleteExpense);currentFinance=await loadFinance(db,session);pageContent.innerHTML=financeView(currentFinance,session);}
      catch(error){expenseButton.disabled=false;const status=pageContent.querySelector("#finance-status");if(status)status.textContent=error.message||"تعذر حذف المصروف.";}return;
    }

    const editTutoringButton=event.target.closest("[data-edit-tutoring]");
    if(editTutoringButton&&(session.role==="admin"||session.role==="secretary")){
      const row=currentTutoringRows.find(x=>x.id===editTutoringButton.dataset.editTutoring);if(row){pageContent.dataset.editTutoringId=row.id;pageContent.innerHTML=tutoringEditView(row);}return;
    }
    const archiveTutoringButton=event.target.closest("[data-archive-tutoring]");
    if(archiveTutoringButton&&(session.role==="admin"||session.role==="secretary")){
      if(!window.confirm("أرشفة تسجيل هذا التلميذ؟ ستبقى الحصص والمدفوعات التاريخية محفوظة."))return;archiveTutoringButton.disabled=true;
      try{await archiveTutoring(db,session,archiveTutoringButton.dataset.archiveTutoring);currentTutoringRows=await loadTutoring(db);pageContent.innerHTML=tutoringView(currentTutoringRows,true);}
      catch(error){archiveTutoringButton.disabled=false;showError(pageContent.querySelector("#tutoring-status"),error);}return;
    }
    const backTutoring=event.target.closest("[data-back-tutoring]");if(backTutoring){router?.navigate("tutoring");return;}
    const parentQrButton=event.target.closest("[data-parent-qr]");
    if(parentQrButton&&(session.role==="admin"||session.role==="secretary")){
      const child=currentChildren.find(item=>item.id===parentQrButton.dataset.parentQr);if(!child)return;parentQrButton.disabled=true;
      try{
        const result=await createParentAccess(db,session,child);
        let panel=pageContent.querySelector("#parent-qr-panel");if(panel)panel.remove();
        pageContent.insertAdjacentHTML("afterbegin",'<section class="panel" id="parent-qr-panel"><div class="row-between"><div><h3>رمز دخول ولي الأمر</h3><p class="muted" id="parent-qr-expiry"></p></div><button type="button" class="quiet-btn" id="close-parent-qr">إغلاق</button></div><div id="parent-qr-code" style="display:grid;place-items:center;padding:18px"></div><p dir="ltr" style="overflow-wrap:anywhere" id="parent-qr-url"></p><button type="button" class="quiet-btn" id="copy-parent-qr">نسخ الرابط</button> <button type="button" class="quiet-btn danger-btn" id="revoke-parent-qr" data-token="">إلغاء الرابط</button></section>');
        pageContent.querySelector("#parent-qr-expiry").textContent="الرابط صالح حتى "+result.expires;
        pageContent.querySelector("#revoke-parent-qr").dataset.token=result.token;
        pageContent.querySelector("#parent-qr-url").textContent=result.url;
        const qrHost=pageContent.querySelector("#parent-qr-code");if(window.QRCode) new window.QRCode(qrHost,{text:result.url,width:220,height:220,correctLevel:window.QRCode.CorrectLevel.M});else qrHost.textContent="تعذر تحميل مولد QR؛ استخدم الرابط أدناه.";
        pageContent.querySelector("#close-parent-qr").onclick=()=>pageContent.querySelector("#parent-qr-panel")?.remove();
        pageContent.querySelector("#copy-parent-qr").onclick=()=>navigator.clipboard?.writeText(result.url);
      }catch(error){showError(pageContent.querySelector("#child-status"),error);}finally{parentQrButton.disabled=false;}return;
    }
    const revokeQr=event.target.closest("#revoke-parent-qr");
    if(revokeQr){
      if(!window.confirm("إلغاء هذا الرابط؟ لن يتمكن ولي الأمر من فتحه بعد الآن."))return;revokeQr.disabled=true;
      try{await revokeParentAccess(db,session,revokeQr.dataset.token);revokeQr.textContent="تم إلغاء الرابط";pageContent.querySelector("#parent-qr-code").textContent="هذا الرابط ملغى.";}
      catch(error){showError(pageContent.querySelector("#child-status"),error);revokeQr.disabled=false;}return;
    }
    const editOperationButton=event.target.closest("[data-edit-operation]");
    if(editOperationButton&&session.role==="admin"){
      const row=currentOperations?.rows.find(x=>x.id===editOperationButton.dataset.editOperation);
      if(!row)return;
      pageContent.innerHTML=operationsView(currentOperations,row.kind);
      const form=pageContent.querySelector("#operation-form");
      if(form){
        form.dataset.editId=row.id;
        for(const [key,value] of Object.entries(row)){
          const field=form.elements.namedItem(key);
          if(!field||field.type==="file"||value===null||value===undefined)continue;
          if(field.type==="checkbox")field.checked=!!value;
          else if(typeof field.value==="string")field.value=String(value);
        }
        const submit=form.querySelector('button[type="submit"]');if(submit)submit.textContent="حفظ التعديلات";
        const heading=pageContent.querySelector(".panel h3");if(heading)heading.textContent="تعديل سجل: "+row.name;
      }
      return;
    }
    const archiveOperationButton=event.target.closest("[data-archive-operation]");
    if(archiveOperationButton&&session.role==="admin"){
      if(!window.confirm("أرشفة هذا السجل مع الاحتفاظ به في قاعدة البيانات؟"))return;archiveOperationButton.disabled=true;
      try{await archiveOperation(db,session,archiveOperationButton.dataset.archiveOperation);currentOperations=await loadOperations(db,session);pageContent.innerHTML=operationsView(currentOperations,pageContent.querySelector("#operation-kind")?.value||"rewards");}
      catch(error){showError(pageContent.querySelector("#operation-status"),error);archiveOperationButton.disabled=false;}return;
    }
    const printReport=event.target.closest("[data-print-report]");
    if(printReport&&router?.current==="reports"){window.print();return;}
    const reloadReport=event.target.closest("[data-reload-report]");
    if(reloadReport&&session.role==="admin"){
      const month=pageContent.querySelector("#report-month")?.value;
      try{currentReport=await loadReports(db,session,month);pageContent.innerHTML=reportsView(currentReport);}
      catch(error){showError(pageContent.querySelector("#archive-status"),error);}return;
    }
    const openArchive=event.target.closest("[data-open-archive]");
    if(openArchive&&session.role==="admin"){
      openArchive.disabled=true;
      try{const archive=await loadMonthlyArchive(db,session,openArchive.dataset.openArchive);pageContent.innerHTML=monthlyArchiveView(archive);}
      catch(error){showError(pageContent.querySelector("#archive-status"),error);openArchive.disabled=false;}return;
    }
    const backReports=event.target.closest("[data-back-reports]");
    if(backReports){router?.navigate("reports");return;}
    const printArchive=event.target.closest("[data-print-archive]");
    if(printArchive){pageContent.querySelectorAll("details").forEach(item=>item.open=true);window.print();return;}
    const archiveButton=event.target.closest("[data-create-monthly-archive]");
    if(archiveButton&&session.role==="admin"){
      const month=pageContent.querySelector("#report-month")?.value||currentReport?.month;archiveButton.disabled=true;
      const status=pageContent.querySelector("#archive-status");if(status)status.textContent="جارٍ جمع السجلات وإنشاء الأرشيف…";
      try{const count=await createMonthlyArchive(db,session,month);if(status)status.textContent="تم حفظ الأرشيف. عدد السجلات: "+count;archiveButton.disabled=false;}
      catch(error){if(status)status.textContent=error.message||"تعذر إنشاء الأرشيف.";archiveButton.disabled=false;}return;
    }
    const exportButton=event.target.closest("[data-export-report]");
    if(exportButton&&currentReport&&session.role==="admin"){
      const rows=[["النوع","التاريخ","الاسم","المبلغ"],...currentReport.payments.map(x=>["تحصيل",x.at,x.name||x.id,x.amount]),...currentReport.expenses.map(x=>["مصروف",x.date,x.name,-Number(x.amount||0)]),...currentReport.salary.map(x=>["راتب",x.paidAt,x.name,-Number(x.net||0)]),...currentReport.advances.map(x=>["سلفة",x.date,x.name,-Number(x.amount||0)]),...currentReport.advanceRepayments.map(x=>["استرداد سلفة",x.date,x.name,Number(x.amount||0)]),...currentReport.debtRepayments.map(x=>["تحصيل دين حضور",x.date,x.name,Number(x.amount||0)])];
      const csv="\uFEFF"+rows.map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n"),url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="Universe-Kids-"+currentReport.month+".csv";a.click();URL.revokeObjectURL(url);return;
    }
    const staffAttendanceButton=event.target.closest("[data-staff-attendance]");
    if(staffAttendanceButton){
      const date=pageContent.querySelector("#staff-date")?.value||currentStaff?.today;
      staffAttendanceButton.disabled=true;
      try{await recordStaffAttendance(db,session,staffAttendanceButton.dataset.staffId,date,staffAttendanceButton.dataset.staffAttendance);currentStaff=await loadStaff(db,session,date);pageContent.innerHTML=staffView(currentStaff,session);}
      catch(error){showError(pageContent.querySelector("#staff-attendance-status"),error);staffAttendanceButton.disabled=false;}return;
    }
    const staffEdit=event.target.closest("[data-staff-edit]");
    if(staffEdit&&session.role==="admin"){
      const row=currentStaff?.staff.find(x=>x.id===staffEdit.dataset.staffEdit);
      if(row){pageContent.dataset.editStaffId=row.id;pageContent.innerHTML=staffEditView(row);}
      return;
    }
    const backStaff=event.target.closest("[data-back-staff]");
    if(backStaff){router?.navigate("staff");return;}
    const staffToggle=event.target.closest("[data-staff-toggle]");
    if(staffToggle&&session.role==="admin"){
      staffToggle.disabled=true;
      try{await setStaffActive(db,session,staffToggle.dataset.staffToggle,staffToggle.dataset.active!=="0");currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);}
      catch(error){showError(pageContent.querySelector("#staff-status"),error);staffToggle.disabled=false;}return;
    }
    const salaryButton=event.target.closest("[data-staff-pay]");
    if(salaryButton&&session.role==="admin"){
      salaryButton.disabled=true;const status=pageContent.querySelector("#salary-status");
      try{const result=await recordSalaryPayment(db,session,salaryButton.dataset.staffPay);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);const target=pageContent.querySelector("#salary-status");if(target)target.textContent="تم توثيق الصرف: "+result.net.toLocaleString("fr-FR")+" د.ج، بعد خصم "+result.absences+" غياب.";}
      catch(error){showError(status,error);salaryButton.disabled=false;}return;
    }
    const settleButton=event.target.closest("[data-advance-settle]");
    if(settleButton&&session.role==="admin"){
      const value=window.prompt("أدخل مبلغ التسوية بالدينار الجزائري:");if(value===null)return;
      settleButton.disabled=true;
      try{await settleStaffAdvance(db,session,settleButton.dataset.advanceSettle,value);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);}
      catch(error){showError(pageContent.querySelector("#advance-status"),error);settleButton.disabled=false;}return;
    }
    const restoreButton=event.target.closest("[data-restore-child]");
    if(restoreButton&&(session.role==="admin"||session.role==="secretary")){
      restoreButton.disabled=true;
      try{await restoreArchivedChild(db,session,restoreButton.dataset.restoreChild);currentChildren=await loadChildren(db,session);pageContent.innerHTML=childrenView(currentChildren,true,session.role==="admin"||session.role==="secretary");}
      catch(error){restoreButton.disabled=false;showError(pageContent.querySelector("#child-status"),error);}return;
    }
    const deleteButton=event.target.closest("[data-delete-child]");
    if(deleteButton&&(session.role==="admin"||session.role==="secretary")){
      const child=currentChildren.find(item=>item.id===deleteButton.dataset.deleteChild);
      if(!child)return;
      if(!window.confirm("تأكيد حذف سجل الطفل "+child.name+"؟ لن يحذف هذا الإجراء سجلات الحضور أو المدفوعات التاريخية."))return;
      deleteButton.disabled=true;
      try{
        await deleteChild(db,session,child.id);
        currentChildren=await loadChildren(db,session);
        deleteButton.closest("tr")?.remove();
        const heading=pageContent.querySelector(".row-between h3");
        if(heading)heading.textContent="الأطفال ("+currentChildren.length+")";
        const tbody=pageContent.querySelector("#children-rows");
        if(tbody&&!currentChildren.length)tbody.innerHTML='<tr><td colspan="7">لا توجد سجلات ظاهرة لهذا الحساب.</td></tr>';
      }catch(error){deleteButton.disabled=false;showError(pageContent.querySelector("#child-status"),error);}
      return;
    }
    const back=event.target.closest("[data-back-children]");
    if(back){router?.navigate("children");return;}
    const pickupButton=event.target.closest("[data-pickup]");
    if(pickupButton&&(session.role==="admin"||session.role==="secretary")){
      const child=currentChildren.find(item=>item.id===pickupButton.dataset.pickup);
      if(!child)return;
      pickupButton.disabled=true;
      try{
        currentPickupRows=await loadPickupContacts(db,child.id);
        currentPickupLogs=await loadPickupLogs(db,session,child.id);
        if(router?.current==="children"){pageContent.dataset.pickupChildId=child.id;pageContent.dataset.pickupContactId="";pageContent.innerHTML=pickupView(child,currentPickupRows,null,currentPickupLogs,session.role==="admin");}
      }catch(error){pickupButton.disabled=false;showError(pageContent.querySelector("#child-status"),error);}
      return;
    }
    const editPickup=event.target.closest("[data-pickup-edit]");
    if(editPickup){
      const child=currentChildren.find(item=>item.id===pageContent.dataset.pickupChildId);
      const row=currentPickupRows.find(item=>item.id===editPickup.dataset.pickupEdit);
      if(child&&row){pageContent.dataset.pickupContactId=row.id;pageContent.innerHTML=pickupView(child,currentPickupRows,row,currentPickupLogs,session.role==="admin");}
      return;
    }
    const togglePickup=event.target.closest("[data-pickup-toggle]");
    if(togglePickup){
      const child=currentChildren.find(item=>item.id===pageContent.dataset.pickupChildId);
      const row=currentPickupRows.find(item=>item.id===togglePickup.dataset.pickupToggle);
      if(!child||!row)return;
      togglePickup.disabled=true;
      try{await togglePickupContact(db,row.id,row.active);currentPickupRows=await loadPickupContacts(db,child.id);pageContent.innerHTML=pickupView(child,currentPickupRows,null,currentPickupLogs,session.role==="admin");}
      catch(error){togglePickup.disabled=false;showError(pageContent.querySelector("#pickup-status"),error);}
      return;
    }
    const editChildButton=event.target.closest("[data-edit-child]");
    if(editChildButton&&(session.role==="admin"||session.role==="secretary")){
      const child=currentChildren.find(item=>item.id===editChildButton.dataset.editChild);
      if(child){pageContent.dataset.editChildId=child.id;pageContent.innerHTML=childEditView(child);}
      return;
    }
    const profileButton=event.target.closest("[data-profile]");
    if(profileButton){
      if(session.role!=="admin"&&session.role!=="secretary")return;
      const child=currentChildren.find(item=>item.id===profileButton.dataset.profile);
      if(!child)return;
      profileButton.disabled=true;
      try{
        const [profile,history]=await Promise.all([loadChildProfile(db,child.id),loadChildProfileHistory(db,child.id)]);
        if(router?.current==="children"){pageContent.dataset.profileChildId=child.id;pageContent.innerHTML=childProfileView(child,profile,history);}
      }catch(error){profileButton.disabled=false;showError(pageContent.querySelector("#child-status"),error);}
      return;
    }
  });
  pageContent.addEventListener("submit", async event => {
    const form=event.target;
    if(form.id==="tutoring-edit-form"&&(session.role==="admin"||session.role==="secretary")){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#tutoring-edit-status"),values=Object.fromEntries(new FormData(form).entries());button.disabled=true;
      try{await updateTutoring(db,session,pageContent.dataset.editTutoringId,values);currentTutoringRows=await loadTutoring(db);router.navigate("tutoring");}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.id==="operation-form"&&session.role==="admin"){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#operation-status"),values=Object.fromEntries(new FormData(form).entries()),kind=form.dataset.kind;button.disabled=true;
      try{
        const file=form.querySelector('input[name="photo"]')?.files?.[0];
        if(!file)delete values.photo;
        if(file){if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>8*1024*1024)throw new Error("اختر صورة JPG أو PNG أو WebP أقل من 8 MB.");values.photo=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>{const image=new Image();image.onerror=reject;image.onload=()=>{const scale=Math.min(1,900/Math.max(image.width,image.height)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);const data=canvas.toDataURL("image/jpeg",.7);data.length>360000?reject(new Error("حجم الصورة بعد الضغط كبير جداً.")):resolve(data);};image.src=reader.result;};reader.readAsDataURL(file);});}
        await saveOperation(db,session,kind,values,form.dataset.editId||"");currentOperations=await loadOperations(db,session);pageContent.innerHTML=operationsView(currentOperations,kind);
      }catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.id==="staff-edit-form"&&session.role==="admin"){
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#staff-edit-status"),values=Object.fromEntries(new FormData(form).entries());
      values.active=!!form.elements.active?.checked;button.disabled=true;
      try{await saveStaffMember(db,session,values,pageContent.dataset.editStaffId);currentStaff=await loadStaff(db,session);router.navigate("staff");}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.id==="staff-form"&&session.role==="admin"){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#staff-status"),values=Object.fromEntries(new FormData(form).entries());button.disabled=true;
      try{await saveStaffMember(db,session,values);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.classList.contains("payroll-form")&&session.role==="admin"){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#payroll-status"),values=Object.fromEntries(new FormData(form).entries());button.disabled=true;
      try{await savePayrollSettings(db,session,form.dataset.staffId,values);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);const target=pageContent.querySelector("#payroll-status");if(target)target.textContent="تم حفظ إعدادات الأجر.";}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.id==="advance-form"&&session.role==="admin"){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#advance-status"),values=Object.fromEntries(new FormData(form).entries());button.disabled=true;
      try{await addStaffAdvance(db,session,values.staffId,values);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);const target=pageContent.querySelector("#advance-status");if(target)target.textContent="تم تسجيل السلفة.";}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(form.id==="leave-form"&&session.role==="admin"){
      event.preventDefault();const button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#leave-status"),values=Object.fromEntries(new FormData(form).entries());button.disabled=true;
      try{await addStaffLeave(db,session,values.staffId,values);currentStaff=await loadStaff(db,session);pageContent.innerHTML=staffView(currentStaff,session);const target=pageContent.querySelector("#leave-status");if(target)target.textContent="تم تسجيل الإجازة.";}
      catch(error){showError(status,error);button.disabled=false;}return;
    }
    if(!["prices-form","expense-form"].includes(form.id))return;event.preventDefault();
    const button=form.querySelector('button[type="submit"]'),status=form.querySelector(".status"),values=Object.fromEntries(new FormData(form).entries());
    button.disabled=true;if(status)status.textContent="جارٍ الحفظ…";
    try{if(form.id==="prices-form")await savePrices(db,session,values);else await addExpense(db,session,values);currentFinance=await loadFinance(db,session);pageContent.innerHTML=financeView(currentFinance,session);pageContent.querySelector("#finance-status")?.replaceChildren(document.createTextNode("تم حفظ العملية."));}
    catch(error){if(status)status.textContent=error.message||"تعذر الحفظ.";button.disabled=false;}
  });
  pageContent.addEventListener("submit", async event => {
    if(event.target.id==="child-edit-form"){
      event.preventDefault();if(session.role!=="admin"&&session.role!=="secretary")return;
      const form=event.target,button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#child-edit-status"),values=Object.fromEntries(new FormData(form).entries());
      values.meal=values.meal==="on";values.transport=values.transport==="on";const photo=form.querySelector('input[name="photo"]')?.files?.[0];if(photo)values.photo=await imageFileData(photo);button.disabled=true;if(status)status.textContent="جارٍ حفظ التعديلات…";
      try{await updateChild(db,session,pageContent.dataset.editChildId,values);currentChildren=await loadChildren(db,session);router.navigate("children");}
      catch(error){if(status)status.textContent=error.message||"تعذر تعديل بيانات الطفل.";button.disabled=false;}
      return;
    }
    if(event.target.id==="profile-form"){
      event.preventDefault();
      if(session.role!=="admin"&&session.role!=="secretary")return;
      const form=event.target, status=pageContent.querySelector("#profile-status"), button=form.querySelector('button[type="submit"]');
      const child=currentChildren.find(item=>item.id===pageContent.dataset.profileChildId);
      if(!child)return;
      const values=Object.fromEntries(new FormData(form).entries());
      button.disabled=true;status.textContent="جارٍ حفظ الملف…";
      try{await saveChildProfile(db,child.id,values,session);const [updated,history]=await Promise.all([loadChildProfile(db,child.id),loadChildProfileHistory(db,child.id)]);pageContent.innerHTML=childProfileView(child,updated,history);pageContent.querySelector("#profile-status").textContent="تم حفظ الملف وتحديث سجل النسخ.";}
      catch(error){showError(status,error);button.disabled=false;}
      return;
    }
    if(event.target.id==="pickup-log-form"){
      event.preventDefault();
      if(session.role!=="admin")return;
      const form=event.target,button=form.querySelector('button[type="submit"]'),status=pageContent.querySelector("#pickup-log-status"),values=Object.fromEntries(new FormData(form).entries()),child=currentChildren.find(item=>item.id===pageContent.dataset.pickupChildId);
      if(!child)return;
      if(values.verified!=="on"){showError(status,new Error("أكد التحقق من هوية المستلم."));return;}
      button.disabled=true;
      try{
        await recordPickupHandover(db,session,child.id,values.contactId,values.when,values.note);
        currentPickupLogs=await loadPickupLogs(db,session,child.id);
        pageContent.innerHTML=pickupView(child,currentPickupRows,null,currentPickupLogs,true);
      }catch(error){showError(status,error);button.disabled=false;}
      return;
    }
    if(event.target.id==="pickup-form"){
      event.preventDefault();
      if(session.role!=="admin"&&session.role!=="secretary")return;
      const form=event.target, status=pageContent.querySelector("#pickup-status"), button=form.querySelector('button[type="submit"]');
      const child=currentChildren.find(item=>item.id===pageContent.dataset.pickupChildId);
      if(!child)return;
      const values=Object.fromEntries(new FormData(form).entries());
      values.active=values.active==="on";
      const id=pageContent.dataset.pickupContactId||"";
      button.disabled=true;status.textContent="جارٍ حفظ التخويل…";
      try{
        await savePickupContact(db,child.id,values,id);
        currentPickupRows=await loadPickupContacts(db,child.id);
        pageContent.dataset.pickupContactId="";
        currentPickupLogs=await loadPickupLogs(db,session,child.id);pageContent.innerHTML=pickupView(child,currentPickupRows,null,currentPickupLogs,session.role==="admin");
      }catch(error){showError(status,error);button.disabled=false;}
    }
  });
  pageContent.addEventListener("click", async event => {
    const button=event.target.closest("[data-mark]");
    if(!button||!currentAttendance)return;
    const student=currentAttendance.students.find(item=>item.id===button.dataset.id);
    if(!student)return;
    const status=pageContent.querySelector("#attendance-status");
    button.disabled=true;
    if(status)status.textContent="جارٍ حفظ الحضور…";
    try {
      await markAttendance(db,session,student,button.dataset.mark,currentAttendance.date,currentAttendance.tutoring?"s":"k");
      currentAttendance=await loadAttendance(db,session,currentAttendance.date,currentAttendance.tutoring?"s":"k");
      if(["attendance","tutoring"].includes(router?.current))pageContent.innerHTML=attendanceView(currentAttendance);
    } catch(error) { showError(status,error);button.disabled=false; }
  });
  router = new Router(root, async next => {
    if (!allowed.includes(next)) return;
    document.getElementById("page-title").textContent = pageNames[next] || "مساحة العمل";
    const content = document.getElementById("page-content");
    if (next === "dashboard") {
      content.innerHTML = dashboardView(session);
      loadDashboard(db, session).then(data => {
        if (router.current === "dashboard") content.innerHTML = dashboardView(session, data);
      }).catch(() => {
        if (router.current === "dashboard") content.innerHTML = dashboardView(session) +
          '<p class="toast-error">تعذر تحميل بعض المؤشرات. تحقق من اتصال Firebase وصلاحيات الحساب.</p>';
      });
      return;
    }
    if (next === "children") {
      content.innerHTML = '<section class="panel"><p class="muted">جارٍ تحميل ملفات الأطفال…</p></section>';
      try {
        currentChildren = await loadChildren(db, session);
        if (router.current !== "children") return;
        const canManage = session.role === "admin" || session.role === "secretary";
        content.innerHTML = childrenView(currentChildren, canManage, session.role === "admin"||session.role === "secretary");
        const startInput = content.querySelector('input[name="start"]');
        if (startInput) startInput.value = new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
        content.querySelector("#child-search")?.addEventListener("input", event => {
          const q=event.target.value.trim().toLocaleLowerCase("ar");
          const filtered=currentChildren.filter(row=>String(row.name||"").toLocaleLowerCase("ar").includes(q));
          const body=content.querySelector("#children-rows");
          if(!body)return;
          body.innerHTML=childrenRowsView(filtered,canManage,session.role==="admin"||session.role==="secretary");
        });
        content.querySelector("#child-form")?.addEventListener("submit", async event => {
          event.preventDefault();
          const form=event.currentTarget, button=form.querySelector("button"), status=content.querySelector("#child-status");
          const data=new FormData(form);
          button.disabled=true;status.textContent="جارٍ حفظ التسجيل…";
          try {
            const payload={name:data.get("name"),group:data.get("group"),start:data.get("start"),phone:data.get("phone"),plan:data.get("plan"),meal:data.get("meal")==="on",transport:data.get("transport")==="on"};const photo=form.querySelector('input[name="photo"]')?.files?.[0];if(photo)payload.photo=await imageFileData(photo);await createChild(db,payload);
            currentChildren=await loadChildren(db,session);
            content.querySelector("#children-rows").innerHTML=childrenRowsView(currentChildren,canManage,session.role==="admin"||session.role==="secretary");
            content.querySelector(".row-between h3").textContent="الأطفال ("+currentChildren.length+")";
            form.reset();
            const nextStart=form.querySelector('input[name="start"]');
            if(nextStart)nextStart.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
            status.textContent="تم تسجيل الطفل بنجاح.";button.disabled=false;
          } catch(error){showError(status,error);button.disabled=false;}
        });
      } catch(error) {
        if(router.current==="children")content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل الملفات.")+'</p></section>';
      }
      return;
    }
    if (next === "tutoring") {
      content.innerHTML = '<section class="panel"><p class="muted">جارٍ تحميل تلاميذ الدعم…</p></section>';
      try {
        currentTutoringRows=await loadTutoring(db);
        if(router.current!==next)return;
        const canManage=session.role==="admin"||session.role==="secretary";
        currentTutoringHistory=canManage?await loadTutoringHistory(db,session):[];
        content.innerHTML=tutoringView(currentTutoringRows,canManage,currentTutoringHistory);
        const initialStart=content.querySelector('input[name="start"]');
        if(initialStart)initialStart.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
        content.querySelector("#tutoring-search")?.addEventListener("input",event=>{
          const q=event.target.value.trim().toLocaleLowerCase("ar");
          const filtered=currentTutoringRows.filter(row=>(row.name+" "+row.subject+" "+row.year).toLocaleLowerCase("ar").includes(q));
          content.querySelector("#tutoring-rows").innerHTML=filtered.map(row=>`<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(row.subject)}</td><td>${escapeHtml(row.year)}</td><td>${row.sessions} / ${Math.max(1,Number(row.target)||8)}</td><td>${escapeHtml(row.start||"—")}</td><td dir="ltr">${escapeHtml(row.phone||"—")}</td>${canManage?`<td><button class="quiet-btn" type="button" data-edit-tutoring="${escapeHtml(row.id)}">تعديل</button> <button class="quiet-btn danger-btn" type="button" data-archive-tutoring="${escapeHtml(row.id)}">أرشفة</button></td>`:""}</tr>`).join("")||'<tr><td colspan="6">لا توجد نتائج.</td></tr>';
        });
        content.querySelector("#tutoring-form")?.addEventListener("submit",async event=>{
          event.preventDefault();
          const form=event.currentTarget,button=form.querySelector("button"),status=content.querySelector("#tutoring-status"),data=new FormData(form);
          button.disabled=true;status.textContent="جارٍ حفظ التسجيل…";
          try{
            await createTutoring(db,{name:data.get("name"),subject:data.get("subject"),year:data.get("year"),start:data.get("start"),target:data.get("target"),phone:data.get("phone")});
            currentTutoringRows=await loadTutoring(db);currentTutoringHistory=canManage?await loadTutoringHistory(db,session):[];
            content.querySelector("#tutoring-rows").innerHTML=currentTutoringRows.map(row=>'<tr><td>'+escapeHtml(row.name)+'</td><td>'+escapeHtml(row.subject)+'</td><td>'+escapeHtml(row.year)+'</td><td>'+row.sessions+' / '+Math.max(1,Number(row.target)||8)+'</td><td>'+escapeHtml(row.start||"—")+'</td><td dir="ltr">'+escapeHtml(row.phone||"—")+'</td></tr>').join("");
            content.querySelector(".row-between h3").textContent="التلاميذ ("+currentTutoringRows.length+")";
            form.reset();
            const startInput=form.querySelector('input[name="start"]');
            if(startInput)startInput.value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
            status.textContent="تم تسجيل التلميذ بنجاح.";button.disabled=false;
          }catch(error){showError(status,error);button.disabled=false;}
        });
      }catch(error){if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل تلاميذ الدعم.")+'</p></section>';}
      return;
    }
    if(next==="operations"){
      content.innerHTML='<section class="panel"><p class="muted">جارٍ تحميل الأدوات الإدارية…</p></section>';
      try{currentOperations=await loadOperations(db,session);if(router.current===next)content.innerHTML=operationsView(currentOperations);}
      catch(error){if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل الأدوات.")+'</p></section>';}
      return;
    }
    if(next==="reports"){
      content.innerHTML='<section class="panel"><p class="muted">جارٍ إعداد التقرير الشهري والأرشيف…</p></section>';
      try{
        const d=new Date(),month=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,7);
        currentReport=await loadReports(db,session,month);
        if(session.role==="admin"){
          const previous=new Date(d.getFullYear(),d.getMonth()-1,1),previousMonth=previous.getFullYear()+"-"+String(previous.getMonth()+1).padStart(2,"0");
          if(!(currentReport.archives||[]).some(x=>x.period===previousMonth&&x.status==="closed")){
            try{await createMonthlyArchive(db,session,previousMonth);currentReport=await loadReports(db,session,month);}
            catch(archiveError){console.warn("Monthly archive",archiveError);}
          }
        }
        if(router.current===next)content.innerHTML=reportsView(currentReport);
      }catch(error){if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل التقارير.")+'</p></section>';}
      return;
    }
    if(next==="staff"){
      content.innerHTML='<section class="panel"><p class="muted">جارٍ تحميل ملف الموظفين والدوام…</p></section>';
      try{currentStaff=await loadStaff(db,session);if(router.current===next)content.innerHTML=staffView(currentStaff,session);}
      catch(error){if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل الموظفين.")+'</p></section>';}
      return;
    }
    if(next==="finance"){
      content.innerHTML='<section class="panel"><p class="muted">جارٍ تحميل الحسابات المالية…</p></section>';
      try{currentFinance=await loadFinance(db,session);if(router.current===next)content.innerHTML=financeView(currentFinance,session);}
      catch(error){if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل الحسابات المالية.")+'</p></section>';}
      return;
    }
    if (next === "attendance") {
      content.innerHTML = '<section class="panel"><p class="muted">جارٍ تحميل سجل الحضور…</p></section>';
      try {
        currentAttendance=await loadAttendance(db,session,undefined,session.role==="tutoring"?"s":"k");
        if(router.current===next)content.innerHTML=attendanceView(currentAttendance);
      } catch(error) {
        if(router.current===next)content.innerHTML='<section class="panel"><p class="toast-error">'+escapeHtml(error.message||"تعذر تحميل سجل الحضور.")+'</p></section>';
      }
      return;
    }
    content.innerHTML = '<div class="page-heading"><div><h1>'+escapeHtml(pageNames[next]||"مساحة العمل")+'</h1><p>يجري بناء هذه الوحدة وربطها ببياناتها ضمن مراحل V11.</p></div></div><section class="panel"><p class="notice">هذه الوحدة لم تُفعّل للقراءة أو الكتابة بعد. بياناتك الحالية لم تتغير.</p></section>';
  });
  root.querySelector("#enable-push").addEventListener("click", async event => {
    const button=event.currentTarget;
    button.disabled=true;
    button.textContent="جارٍ التفعيل…";
    try {
      await enablePushNotifications(db,session);
      button.textContent="الإشعارات مفعّلة";
      button.title="هذا الجهاز مسجل لاستقبال إشعارات Universe Kids.";
    } catch(error) {
      button.disabled=false;
      button.textContent="تفعيل الإشعارات";
      window.alert(error.message||"تعذر تفعيل الإشعارات.");
    }
  });
  root.querySelector("#logout").addEventListener("click", async () => {
    await window.UK_AUTH.signOut();
    location.reload();
  });
  router.navigate(allowed.includes(route) ? route : (visible[0]?.[0] || "dashboard"));
}
async function start() {
  try {
    if("serviceWorker" in navigator && location.protocol==="https:") navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("V11 PWA",error));
    const { auth, db, adminEmail } = await initializeFirebase();
    window.UK_AUTH = auth;
    const user = await new Promise((resolve,reject) => {
      const off = auth.onAuthStateChanged(value => { off(); resolve(value); },reject);
    });
    if (!user) {
      renderLogin();
      root.querySelector("#reset-password").addEventListener("click", async event => {
        const emailInput = root.querySelector('input[name="email"]');
        const status = root.querySelector("#login-status");
        const email = String(emailInput.value || "").trim();
        if (!email) {
          status.textContent = "أدخل بريدك الإلكتروني أولاً.";
          emailInput.focus();
          return;
        }
        const button = event.currentTarget;
        button.disabled = true;
        try {
          await auth.sendPasswordResetEmail(email);
          status.textContent = "إذا كان البريد مرتبطاً بحساب، ستصلك رسالة إعادة تعيين كلمة المرور.";
        } catch (error) {
          status.textContent = error.code === "auth/invalid-email"
            ? "تحقق من صيغة البريد الإلكتروني."
            : "تعذر إرسال الرسالة الآن. حاول مرة أخرى لاحقاً.";
        } finally {
          button.disabled = false;
        }
      });
      root.querySelector("#resend-verification").addEventListener("click", async event => {
        const emailInput = root.querySelector('input[name="email"]');
        const passwordInput = root.querySelector('input[name="password"]');
        const status = root.querySelector("#login-status");
        const email = String(emailInput.value || "").trim();
        const password = String(passwordInput.value || "");
        if (!email || !password) {
          status.textContent = "أدخل بريد المدير وكلمة المرور أولاً.";
          emailInput.focus();
          return;
        }
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const credential = await auth.signInWithEmailAndPassword(email, password);
          await credential.user.reload();
          if (String(credential.user.email || "").toLowerCase() !== String(adminEmail).toLowerCase()) {
            await auth.signOut();
            status.textContent = "تعذر إرسال رسالة التوثيق لهذا الحساب.";
            return;
          }
          if (credential.user.emailVerified === true) {
            await auth.signOut();
            status.textContent = "بريد المدير موثق بالفعل. سجّل الدخول مرة أخرى.";
            return;
          }
          await credential.user.sendEmailVerification();
          await auth.signOut();
          status.textContent = "أرسلنا رسالة توثيق جديدة. افتح بريد المدير واضغط رابط التوثيق ثم سجّل الدخول.";
        } catch (error) {
          status.textContent = error.code === "auth/invalid-credential"
            ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
            : "تعذر إرسال رسالة التوثيق الآن. حاول مرة أخرى لاحقاً.";
        } finally {
          button.disabled = false;
        }
      });
      root.querySelector("#login-form").addEventListener("submit", async event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const status = root.querySelector("#login-status");
        const button = event.currentTarget.querySelector("button");
        button.disabled = true; status.textContent = "جارٍ التحقق…";
        try {
          const credential = await auth.signInWithEmailAndPassword(String(form.get("email")).trim(),String(form.get("password")));
          await credential.user.reload();
          if (String(credential.user.email || "").toLowerCase() === String(adminEmail).toLowerCase() && credential.user.emailVerified !== true) {
            await auth.signOut();
            status.textContent = "بريد المدير غير موثق بعد. اضغط «إعادة إرسال رسالة التوثيق» لإرسال رابط جديد.";
            button.disabled = false;
            return;
          }
          await start();
        } catch (error) {
          status.textContent = error.code === "auth/invalid-credential" ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : "تعذر تسجيل الدخول. تحقق من الاتصال والحساب.";
          button.disabled = false;
        }
      });
      return;
    }
    const session = await resolveSession(auth,db,adminEmail);
    if (!session) return renderLogin();
    if(session.role==="admin"){try{await archiveInactiveChildren(db,session);}catch(error){console.warn("Automatic child archival",error);}}
    renderWorkspace(session, db);
  } catch (error) {
    root.innerHTML = `<main class="login-wrap"><section class="login-card"><div class="brand-mark">UK</div><h1>تعذر تشغيل النظام</h1><p class="status">${escapeHtml(error.message || "حدث خطأ غير متوقع.")}</p><button class="quiet-btn" onclick="location.reload()">إعادة المحاولة</button></section></main>`;
  }
}
start();
