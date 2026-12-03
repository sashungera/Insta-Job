const msgEl = document.getElementById("msg");
const boxEl = document.getElementById("box");
const statusEl = document.getElementById("status");
const savedEl = document.getElementById("saved");

const statusLabels = {
  new: "Нова",
  seen: "Видяна",
  accepted: "Приета",
  rejected: "Не е приета"
};

function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = isError ? "error" : "ok";
}

// Adds a label and value row. Returns true if the row was added.
function addRow(parent, label, value) {
  if (!value) return false;
  const row = el("div", "drow");
  row.appendChild(el("div", "dl", label));
  row.appendChild(el("div", "dv", value));
  parent.appendChild(row);
  return true;
}

async function init() {
  const appId = new URLSearchParams(location.search).get("id");

  if (!appId || !/^[0-9a-f-]{36}$/i.test(appId)) {
    showMsg("Кандидатът не е намерен.", true);
    return;
  }

  const result = await sb.auth.getSession();
  const session = result.data.session;

  if (!session) {
    location.href = "login.html";
    return;
  }

  const prof = await sb
    .from("profiles")
    .select("role, verified")
    .eq("id", session.user.id)
    .maybeSingle();

  if (prof.error || !prof.data || prof.data.role !== "employer" || !prof.data.verified) {
    showMsg("Само одобрени фирмени акаунти могат да виждат кандидатите.", true);
    return;
  }

  // The database returns the application only if it belongs to one of your jobs
  const res = await sb
    .from("applications")
    .select("id, job_id, message, contact, status, created_at, jobs(title, city), profiles(full_name, city, school, experience, skills, about)")
    .eq("id", appId)
    .maybeSingle();

  if (res.error || !res.data) {
    showMsg("Кандидатът не е намерен.", true);
    return;
  }

  const a = res.data;
  const p = a.profiles || {};
  const job = a.jobs || {};

  document.getElementById("backLink").href = "my-jobs.html?open=" + encodeURIComponent(a.job_id);
  document.title = (p.full_name || "Кандидат") + " - instajob-bg";

  document.getElementById("aName").textContent = p.full_name || "Няма въведено име";
  document.getElementById("aCity").textContent = p.city ? cityLabel(p.city) : "";

  const profileRows = document.getElementById("profileRows");
  let any = false;
  any = addRow(profileRows, "Училище", p.school) || any;
  any = addRow(profileRows, "Опит", p.experience) || any;
  any = addRow(profileRows, "Умения", p.skills) || any;
  any = addRow(profileRows, "За кандидата", p.about) || any;
  if (!any) document.getElementById("noProfile").hidden = false;

  const appRows = document.getElementById("appRows");
  addRow(appRows, "Обява", job.title ? job.title + (job.city ? " - " + cityLabel(job.city) : "") : "");
  addRow(appRows, "Кандидатствал на", formatDate(a.created_at));
  addRow(appRows, "Съобщение", a.message);
  addRow(appRows, "Връзка", a.contact);

  Object.keys(statusLabels).forEach(function (key) {
    const o = document.createElement("option");
    o.value = key;
    o.textContent = statusLabels[key];
    statusEl.appendChild(o);
  });
  statusEl.value = a.status;

  statusEl.addEventListener("change", async function () {
    savedEl.textContent = "";
    const upd = await sb.from("applications").update({ status: statusEl.value }).eq("id", a.id);
    savedEl.textContent = upd.error ? "Статусът не можа да се запази." : "Запазено.";
  });

  boxEl.hidden = false;

  // Opening a new application marks it as seen
  if (a.status === "new") {
    const upd = await sb.from("applications").update({ status: "seen" }).eq("id", a.id);
    if (!upd.error) statusEl.value = "seen";
  }
}

init();