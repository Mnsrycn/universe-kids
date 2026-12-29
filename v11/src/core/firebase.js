const waitForFirebase = async () => {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (window.firebase?.apps && window.UK_FIREBASE_CONFIG) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("تعذر تحميل إعدادات Firebase. تحقق من الاتصال وملف config.js.");
};

export async function initializeFirebase() {
  await waitForFirebase();
  if (!window.firebase.apps.length) window.firebase.initializeApp(window.UK_FIREBASE_CONFIG);
  return {
    auth: window.firebase.auth(),
    db: window.firebase.firestore(),
    adminEmail: window.UK_ADMIN_EMAIL || "mansouriy499@gmail.com"
  };
}
