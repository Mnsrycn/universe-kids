// Monthly PDF: generated on an administrator's browser, not a background server job.
(()=>{
const dlg=document.createElement('dialog');dlg.id='ukMonthDlg';dlg.style.cssText='width:min(620px,94vw);border:0;border-radius:20px;padding:22px;color:#253263;max-height:90vh;overflow:auto;background:white';dlg.innerHTML=`<h2>الأرشيف الشهري PDF</h2><p>تصدير سجلات الروضة إلى ملف PDF. يُنشأ تلقائياً عند فتح حساب المدير في شهر جديد، إذا سمح المتصفح بالتنزيل.</p><div class="uk-panel"><label>الشهر المطلوب<input id="ukMonth" type="month" required></label><button class="go" id="ukExport">إنشاء PDF</button><p id="ukMonthStatus" role="status"></p></div><p>يشمل السجلات المتاحة وقت التصدير؛ بيانات الملفات الحالية ليست نسخة تاريخية من نهاية الشهر. احفظ الملف في مكان آمن.</p><button class="secondary" id="ukMonthClose">إغلاق</button>`;document.body.append(dlg);
const prev=()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
let busy=false,loading;
function lib(){if(window.html2pdf)return Promise.resolve();if(!loading)loading=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';s.onload=()=>window.html2pdf?resolve():reject(Error('تعذر تحميل مكتبة PDF'));s.onerror=()=>reject(Error('تعذر تحميل مكتبة PDF'));document.head.append(s);}).catch(e=>{loading=null;throw e});return loading;}
const labels={name:'الاسم',g:'القسم',num:'الرقم',target:'الهدف / عدد الحصص',start:'البداية',end:'النهاية',phone:'الهاتف',plan:'النظام',meal:'الوجبة',dob:'الميلاد',birthplace:'مكان الميلاد',address:'العنوان',parent1:'الأب',parent2:'الأم',emergencyName:'جهة الطوارئ',emergencyPhone:'هاتف الطوارئ',pickup:'المخولون',allergies:'الحساسية',healthNotes:'ملاحظات صحية',vaccines:'التلقيحات',doctor:'الطبيب',healthUpdated:'تحديث الصحة',language:'اللغة',motor:'الحركة',social:'التفاعل',learning:'التعلم',notes:'ملاحظات',reviewDate:'التقييم',date:'التاريخ',amount:'المبلغ',at:'تاريخ الدفع',status:'الحالة',childId:'معرف الطفل',child:'الطفل',type:'النوع',kind:'الفئة',person:'المستلم',relation:'القرابة',when:'وقت الاستلام',note:'ملاحظة',active:'نشط',until:'صالح إلى',points:'النجوم',qty:'الكمية',minimum:'الحد الأدنى',paid:'مدفوع',present:'حضور',absent:'غياب',year:'السنة',subject:'المادة',category:'الفئة',cat:'الفئة',verified:'تم التحقق',recordedBy:'المسجل',contactId:'معرف المخول',photo:'الصورة',id:'المعرف'};
function val(k,v){if(k==='photo')return '';if(v===null||v===undefined)return '';if(typeof v==='object')return '';return typeof v==='boolean'?(v?'نعم':'لا'):String(v);}
function section(title,rows){return `<h2>${esc(title)} (${rows.length})</h2>`+(rows.length?rows.map(r=>`<article>${Object.entries(r).filter(([k,v])=>val(k,v)!=='').map(([k,v])=>`<div><b>${esc(labels[k]||k)}:</b> ${esc(val(k,v))}</div>`).join('')}${typeof r.photo==='string'&&/^data:image\/(jpeg|png|webp);base64,/.test(r.photo)?`<img style="max-width:140px;max-height:100px" src="${r.photo}">`:''}</article>`).join(''):'<p>لا توجد سجلات.</p>');}
async function collect(month) {
  if (!/^\\d{4}-\\d{2}$/.test(month)) throw new Error('الشهر المحدد غير صالح');

  const names = ['children','tutoring','attendance','payments','periodHistory','meta','settings'];
  const snaps = await Promise.all(names.map(n => db.collection(n).get({ source:'server' })));
  const data = {};
  names.forEach((n,i) => {
    data[n] = snaps[i].docs.map(d => ({ id:d.id, ...d.data() }));
  });

  const [year, monthNumber] = month.split('-').map(Number);
  const monthStart = month + '-01';
  const monthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0,10);
  const inMonth = value =>
    typeof value === 'string' &&
    /^\\d{4}-\\d{2}-\\d{2}/.test(value) &&
    value.slice(0,7) === month;

  const overlapsMonth = (startValue, endValue) => {
    if (typeof startValue !== 'string' || typeof endValue !== 'string') return false;
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(startValue) ||
        !/^\\d{4}-\\d{2}-\\d{2}$/.test(endValue)) return false;
    return startValue <= monthEnd && endValue >= monthStart;
  };

  const monthlyExtras = data.meta.filter(r => {
    if (r.type !== 'nurseryExtra') return false;
    if (r.kind === 'stock') return false;
    if (r.kind === 'staff') return overlapsMonth(r.date, r.end || r.date);
    return inMonth(r.date);
  });

  return [
    ['الأطفال — البيانات الحالية', data.children],
    ['التلاميذ — البيانات الحالية', data.tutoring],
    ['ملفات الأطفال — البيانات الحالية', data.meta.filter(r => r.type === 'childProfile')],
    ['الأشخاص المخولون — الوضع الحالي', data.meta.filter(r => r.type === 'pickupContact')],
    ['الحضور والغياب', data.attendance.filter(r => inMonth(r.date))],
    ['المدفوعات', data.payments.filter(r => inMonth(r.at))],
    ['المصاريف', data.meta.filter(r => r.type === 'expense' && inMonth(r.date))],
    ['استلام الأطفال', data.meta.filter(r => r.type === 'pickupLog' && inMonth(r.when))],
    ['أرشيف الفترات', data.periodHistory.filter(r => inMonth(r.end))],
    ['أنشطة وسجلات الشهر', monthlyExtras],
    ['المخزون الحالي — لقطة وقت التصدير وليست رصيداً تاريخياً', data.meta.filter(r => r.type === 'nurseryExtra' && r.kind === 'stock')],
    ['المهام الإدارية الحالية', data.meta.filter(r => r.type === 'adminTask')],
    ['الأسعار الحالية', data.settings]
  ];}
async function generate(month,automatic=false){if(!isAdmin||!/^\d{4}-\d{2}$/.test(month)||busy)return;busy=true;const status=$('ukMonthStatus');status.textContent='جار جمع البيانات وإنشاء PDF…';let host;try{const [sections]=await Promise.all([collect(month),lib()]);if(!isAdmin)throw Error('انتهت جلسة المدير');host=document.createElement('div');host.dir='rtl';host.lang='ar';host.style.cssText='position:absolute;left:-10000px;top:0;width:760px;background:white;color:#17213a;font:14px Arial,Tahoma,sans-serif;line-height:1.7;padding:16px;box-sizing:border-box';host.innerHTML=`<style>.uk-pdf article{border:1px solid #cbd5e1;padding:8px;margin:7px 0;break-inside:avoid;overflow-wrap:anywhere}.uk-pdf h2{font-size:18px;color:#253263;break-after:avoid}.uk-pdf div{white-space:pre-wrap}</style><div class="uk-pdf"><h1>Universe Kids</h1><h2>أرشيف شهر ${esc(month)}</h2><p>تاريخ الإنشاء: ${esc(today())} — بيانات متاحة وقت التصدير</p>${sections.map(([t,r])=>section(t,r)).join('')}</div>`;document.body.append(host);await window.html2pdf().set({margin:8,filename:'Universe-Kids-'+month+'.pdf',image:{type:'jpeg',quality:.95},html2canvas:{scale:1.5,useCORS:true},jsPDF:{unit:'mm',format:'a4',orientation:'portrait'},pagebreak:{mode:['css','legacy']}}).from(host).save();status.textContent='تم طلب تنزيل PDF. تحقق من مجلد التنزيلات.';if(automatic)localStorage.setItem('uk-pdf-'+auth.currentUser.uid+'-'+month,'requested');}catch(e){status.textContent='تعذر إنشاء PDF: '+e.message;}finally{if(host)host.remove();busy=false;}}
const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='الأرشيف الشهري PDF';b.onclick=()=>{$('ukMonth').value=prev();$('ukMonthStatus').textContent='';dlg.showModal();};
// Add a dashboard entry point once, independent of dashboard re-rendering.
const nav=document.createElement('button');nav.id='ukMonthNav';nav.hidden=true;nav.className='secondary';nav.textContent='أرشيف PDF';nav.onclick=b.onclick;const n=$('n7');n.after(nav);
$('ukMonthClose').onclick=()=>dlg.close();$('ukExport').onclick=()=>generate($('ukMonth').value);
let lastUid='';auth.onAuthStateChanged(async u=>{nav.hidden=!u||u.email!==ADMIN_EMAIL;if(!u||u.email!==ADMIN_EMAIL){lastUid='';return;}if(lastUid===u.uid)return;lastUid=u.uid;const month=prev(),key='uk-pdf-'+u.uid+'-'+month;try{if(localStorage.getItem(key))return;await generate(month,true);}catch(e){console.warn('Monthly PDF',e);}});
})();
