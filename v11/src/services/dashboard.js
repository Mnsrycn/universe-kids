const groupForRole = { infant:"inf", preschool:"tam", preparatory:"tah" };
const localDate = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60000).toISOString().slice(0,10);
};

export async function loadDashboard(db, session) {
  const today = localDate();
  const isAdmin = session.role === "admin";
  const isSecretary = session.role === "secretary";
  const group = groupForRole[session.role];
  const tasks = [];
  const result = { children:null, tutoring:null, present:null, absent:null, expired:null, date:today };

  if (isAdmin || isSecretary) {
    tasks.push(db.collection("children").get().then(s => { result.children = s.size; }));
    tasks.push(db.collection("tutoring").get().then(s => { result.tutoring = s.size; }));
    tasks.push(db.collection("attendance").where("date","==",today).get().then(s => {
      result.present = s.docs.filter(d => d.data().status === "p").length;
      result.absent = s.docs.filter(d => d.data().status === "a").length;
    }));
    tasks.push(db.collection("children").get().then(s => {
      result.expired = s.docs.filter(d => {
        const end = d.data().end;
        return typeof end === "string" && end < today;
      }).length;
    }));
  } else if (group) {
    tasks.push(db.collection("children").where("g","==",group).get().then(s => { result.children = s.size; }));
    tasks.push(db.collection("attendance").where("mode","==","k").where("group","==",group).where("date","==",today).get().then(s => {
      result.present = s.docs.filter(d => d.data().status === "p").length;
      result.absent = s.docs.filter(d => d.data().status === "a").length;
    }));
  } else if (session.role === "tutoring") {
    tasks.push(db.collection("tutoring").get().then(s => { result.tutoring = s.size; }));
    tasks.push(db.collection("attendance").where("mode","==","s").where("date","==",today).get().then(s => {
      result.present = s.docs.filter(d => d.data().status === "p").length;
      result.absent = s.docs.filter(d => d.data().status === "a").length;
    }));
  }
  await Promise.all(tasks);
  return result;
}
