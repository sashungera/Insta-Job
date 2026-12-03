// "My applications": the teen sees every job they applied for and its status.

const statusLabels = {
  new: "Изпратена",
  seen: "Видяна от фирмата",
  accepted: "Приета",
  rejected: "Не е приета"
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
  left.appendChild(el("div", "t", job ? job.title : "Тази обява вече не е налична"));

  let line = "Кандидатура на " + formatDate(a.created_at);
  if (job) {
    const where = [job.company_name, cityLabel(job.city)].filter(Boolean).join(", ");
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
    showMsg("Акаунтът ти не можа да се провери. Опитай по-късно.", true);
    return;
  }

  if (p.data.role !== "user") {
    introEl.textContent = "Фирмените акаунти не кандидатстват за обяви. Отвори „Моите обяви“, за да видиш кандидатите си.";
    return;
  }

  const res = await sb
    .from("applications")
    .select("id, job_id, status, created_at, jobs(title, city, company_name)")
    .eq("applicant_id", session.user.id)
    .order("created_at", { ascending: false });

  if (res.error) {
    showMsg("Кандидатурите ти не можаха да се заредят.", true);
    return;
  }

  if (res.data.length === 0) {
    introEl.textContent = "Още нямаш изпратени кандидатури.";
    findBtn.hidden = false;
    return;
  }

  res.data.forEach(function (a) {
    listEl.appendChild(renderApplication(a));
  });
}

init();