export async function resolveSession(auth, db, adminEmail) {
  return new Promise((resolve, reject) => {
    const unsubscribe = auth.onAuthStateChanged(async user => {
      unsubscribe();
      if (!user) return resolve(null);
      const email = String(user.email || "").toLowerCase();
      if (email === String(adminEmail).toLowerCase()) {
        if (user.emailVerified !== true) {
          await auth.signOut();
          return reject(new Error("يلزم توثيق بريد المدير قبل الدخول."));
        }
        return resolve({ user, role: "admin", active: true, label: "المدير" });
      }
      try {
        const snapshot = await db.collection("users").doc(user.uid).get();
        if (!snapshot.exists) {
          await auth.signOut();
          return reject(new Error("هذا الحساب غير مرتبط بدور في نظام الروضة."));
        }
        const profile = snapshot.data() || {};
        if (profile.active !== true) {
          await auth.signOut();
          return reject(new Error("الحساب غير مفعل. يرجى مراجعة المدير."));
        }
        const labels = {
          secretary: "السكرتيرة",
          infant: "مربية الرضّع",
          preschool: "معلمة التمهيدي",
          preparatory: "معلمة التحضيري",
          tutoring: "معلمة الدعم"
        };
        if (!labels[profile.role]) {
          await auth.signOut();
          return reject(new Error("الدور الوظيفي لهذا الحساب غير معروف."));
        }
        resolve({ user, role: profile.role, active: true, label: labels[profile.role] });
      } catch (error) {
        reject(error);
      }
    }, reject);
  });
}

export const permissions = {
  admin: ["dashboard","children","attendance","tutoring","finance","staff","operations","reports"],
  secretary: ["dashboard","children","attendance","tutoring","finance","staff"],
  infant: ["dashboard","children","attendance"],
  preschool: ["dashboard","children","attendance"],
  preparatory: ["dashboard","children","attendance"],
  tutoring: ["dashboard","attendance","tutoring"]
};
