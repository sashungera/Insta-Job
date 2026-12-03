const msgEl = document.getElementById("msg");
const boxEl = document.getElementById("box");
const statusEl = document.getElementById("status");
const savedEl = document.getElementById("saved");

const statusLabels = {
  new: "New",
  seen: "Seen",
  accepted: "Accepted",
  rejected: "Not accepted"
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
    showMsg("Applicant not found.", true);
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
    showMsg("Only approved job place accounts can see applicants.", true);
    return;
  }

  // The database returns the application only if it belongs to one of your jobs
  const res = await sb
    .from("applications")
    .select("id, job_id, message, contact, status, created_at, jobs(title, city), profiles(full_name, city, school, experience, skills, about)")
    .eq("id", appId)
    .maybeSingle();

  if (res.error || !res.data) {
    showMsg("Applicant not found.", true);
    return;
  }

  const a = res.data;
  const p = a.profiles || {};
  const job = a.jobs || {};

  document.getElementById("backLink").href = "my-jobs.html?open=" + encodeURIComponent(a.job_id);
  document.title = (p.full_name || "Applicant") + " - instajob-bg";

  document.getElementById("aName").textContent = p.full_name || "No name given";
  document.getElementById("aCity").textContent = p.city || "";

  const profileRows = document.getElementById("profileRows");
  let any = false;
  any = addRow(profileRows, "School", p.school) || any;
  any = addRow(profileRows, "Experience", p.experience) || any;
  any = addRow(profileRows, "Skills", p.skills) || any;
  any = addRow(profileRows, "About", p.about) || any;
  if (!any) document.getElementById("noProfile").hidden = false;

  const appRows = document.getElementById("appRows");
  addRow(appRows, "Job", job.title ? job.title + (job.city ? " - " + job.city : "") : "");
  addRow(appRows, "Applied on", new Date(a.created_at).toLocaleDateString());
  addRow(appRows, "Message", a.message);
  addRow(appRows, "Contact", a.contact);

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
    savedEl.textContent = upd.error ? "Could not save the status." : "Saved.";
  });

  boxEl.hidden = false;

  // Opening a new application marks it as seen
  if (a.status === "new") {
    const upd = await sb.from("applications").update({ status: "seen" }).eq("id", a.id);
    if (!upd.error) statusEl.value = "seen";
  }
}

init();