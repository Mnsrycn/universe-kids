export async function enablePushNotifications(db, session) {
  if (!("Notification" in window)) throw new Error("هذا المتصفح لا يدعم إشعارات النظام.");
  if (!("serviceWorker" in navigator)) throw new Error("هذا الجهاز لا يدعم Service Worker.");
  if (!window.UK_FIREBASE_VAPID_KEY) throw new Error("مفتاح إشعارات VAPID غير مضبوط.");
  if (!window.firebase?.messaging) throw new Error("مكوّن Firebase Messaging لم يُحمّل. حدّث الصفحة وحاول مجدداً.");
  if (Notification.permission === "denied") throw new Error("الإشعارات محظورة من إعدادات المتصفح. اسمح بها للموقع ثم أعد المحاولة.");
  const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") throw new Error("لم تمنح إذن إرسال الإشعارات.");
  const supported = await window.firebase.messaging.isSupported();
  if (!supported) throw new Error("إشعارات الويب غير مدعومة في بيئة التشغيل الحالية. جرّب تثبيت التطبيق كـ PWA من Chrome.");
  const registration = await navigator.serviceWorker.ready;
  const messaging = window.firebase.messaging();
  const token = await messaging.getToken({ vapidKey: window.UK_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
  if (!token) throw new Error("لم يتمكن Firebase من إنشاء رمز هذا الجهاز.");
  const uid = session.user.uid;
  await db.collection("users").doc(uid).collection("pushTokens").doc(encodeURIComponent(token)).set({
    token,
    role: session.role,
    platform: /Android/i.test(navigator.userAgent) ? "android-web" : "web",
    updatedAt: window.firebase.firestore.FieldValue.serverTimestamp(),
    createdAt: window.firebase.firestore.FieldValue.serverTimestamp()
  }, { merge: true });
  if (!window.__UK_PUSH_FOREGROUND_LISTENER__) {
    messaging.onMessage(payload => {
      const notice = payload.notification || {};
      if (Notification.permission === "granted") registration.showNotification(notice.title || "Universe Kids", {
        body: notice.body || "لديك إشعار جديد من المؤسسة.",
        icon: "./icons/icon-192.png",
        data: { url: payload.data?.url || "./index.html" }
      });
    });
    window.__UK_PUSH_FOREGROUND_LISTENER__ = true;
  }
  return { tokenSaved: true };
}
