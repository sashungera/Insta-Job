// "My applications": the teen sees every job they applied for and its status.

const statusLabels = {
  new: "Sent",
  seen: "Seen by the company",
  accepted: "Accepted",
  rejected: "Not accepted"
};

const msgEl = document.getElementById("msg");
const listEl = document.getElementById("list");
const introEl = document.getElementById("intro");
const findBtn = document.getElementById("findBtn");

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

// One row per application. Clicking it opens the job page.
function renderApplication(a) {
  const job = a.jobs; // null when the job was hidden or deleted
  const row = job ? el("a", "app-row") : el("div", "app-row gone");
  if (job) row.href = "job.html?id=" + encodeURIComponent(a.job_id);

  const left = el("div");
  left.appendChild(el("div", "t", job ? job.title : "This job is no longer available"));

  let line = "Applied on " + new Date(a.created_at).toLocaleDateString();
  if (job) {
    const where = [job.company_name, job.city].filter(Boolean).join(", ");
    if (where) line = where + " - " + line;
  }
  left.appendChild(el("div", "s", line));

  row.appendChild(left);
  row.appendChild(el("span", "st " + a.status, statusLabels[a.status] || a.status));
  return row;
}

async function init() {
  const s = await sb.auth.getSession();
  const session = s.data.session;

  if (!session) {
    location.href = "login.html";
    return;
  }

  const p = await sb
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();

  if (p.error || !p.data) {
    showMsg("Could not check your account. Try again later.", true);
    return;
  }

  if (p.data.role !== "user") {
    introEl.textContent = "Company accounts do not apply to jobs. Open My jobs to see your applicants.";
    return;
  }

  const res = await sb
    .from("applications")
    .select("id, job_id, status, created_at, jobs(title, city, company_name)")
    .eq("applicant_id", session.user.id)
    .order("created_at", { ascending: false });

  if (res.error) {
    showMsg("Could not load your applications.", true);
    return;
  }

  if (res.data.length === 0) {
    introEl.textContent = "You have not applied for any job yet.";
    findBtn.hidden = false;
    return;
  }

  res.data.forEach(function (a) {
    listEl.appendChild(renderApplication(a));
  });
}

init();