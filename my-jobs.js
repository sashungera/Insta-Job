const blockedEl = document.getElementById("blocked");
const createBtn = document.getElementById("createBtn");
const myJobsEl = document.getElementById("myJobs");
const msgEl = document.getElementById("msg");

const statusLabels = {
  new: "Нова",
  seen: "Видяна",
  accepted: "Приета",
  rejected: "Не е приета"
};

let userId = null;

// When the address has ?open=JOB_ID that job's applicants list opens by itself
let openId = new URLSearchParams(location.search).get("open");
if (openId && !/^[0-9a-f-]{36}$/i.test(openId)) openId = null;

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

function block(text) {
  blockedEl.hidden = false;
  blockedEl.textContent = text;
}

function smallBtn(text, handler) {
  const b = el("button", "small-btn", text);
  b.type = "button";
  b.addEventListener("click", handler);
  return b;
}

// One short row per applicant. Clicking it opens the details page.
function renderApplicant(a) {
  const p = a.profiles || {};

  const link = el("a", "app-link");
  link.href = "applicant.html?id=" + encodeURIComponent(a.id);

  const left = el("div");
  left.appendChild(el("div", a.status === "new" ? "n new" : "n",
    (p.full_name || "Няма въведено име") + (p.city ? " - " + cityLabel(p.city) : "")));
  left.appendChild(el("div", "m", "Кандидатствал на " + formatDate(a.created_at)));

  link.appendChild(left);
  link.appendChild(el("span", "badge", statusLabels[a.status] || a.status));
  return link;
}

async function toggleApplicants(job, wrap) {
  const old = wrap.querySelector(".apps");
  if (old) {
    old.remove();
    return;
  }

  const panel = el("div", "apps", "Зареждане...");
  wrap.appendChild(panel);

  const res = await sb
    .from("applications")
    .select("id, status, created_at, profiles(full_name, city)")
    .eq("job_id", job.id)
    .order("created_at", { ascending: false });

  panel.textContent = "";

  if (res.error) {
    panel.textContent = "Кандидатурите не можаха да се заредят.";
    return;
  }

  if (res.data.length === 0) {
    panel.textContent = "Още няма кандидатури.";
    return;
  }

  res.data.forEach(function (a) {
    panel.appendChild(renderApplicant(a));
  });
}

function renderJob(job, total, fresh) {
  const wrap = el("div", "job-wrap");
  const row = el("div", "my-job");

  let countText = "Кандидатури: " + total;
  if (fresh > 0) countText += " (" + fresh + " нови)";

  const info = el("div");
  info.appendChild(el("div", "t", job.title));
  info.appendChild(el("div", "s",
    cityLabel(job.city) + " - " + (job.active ? "Видима" : "Скрита") + " - " + countText));

  const btns = el("div", "btns");

  btns.appendChild(smallBtn("Кандидати", function () {
    toggleApplicants(job, wrap);
  }));

  btns.appendChild(smallBtn("Редактирай", function () {
    location.href = "post-job.html?edit=" + encodeURIComponent(job.id);
  }));

  btns.appendChild(smallBtn(job.active ? "Скрий" : "Покажи", async function () {
    await sb.from("jobs").update({ active: !job.active }).eq("id", job.id);
    loadMyJobs();
  }));

  btns.appendChild(smallBtn("Изтрий", async function () {
    if (!confirm("Да изтрия ли тази обява и кандидатурите към нея?")) return;
    await sb.from("jobs").delete().eq("id", job.id);
    loadMyJobs();
  }));

  row.appendChild(info);
  row.appendChild(btns);
  wrap.appendChild(row);
  return wrap;
}

async function loadMyJobs() {
  const res = await sb
    .from("jobs")
    .select("id, title, city, active")
    .eq("employer_id", userId)
    .order("created_at", { ascending: false });

  myJobsEl.innerHTML = "";

  if (res.error) {
    myJobsEl.textContent = "Обявите ти не можаха да се заредят.";
    return;
  }

  if (res.data.length === 0) {
    myJobsEl.textContent = "Още нямаш публикувани обяви. Натисни „Създай обява“, за да добавиш първата.";
    return;
  }

  // Count applications per job (the database returns only applications to your jobs)
  const apps = await sb.from("applications").select("job_id, status");
  const totals = {};
  const fresh = {};
  if (apps.data) {
    apps.data.forEach(function (a) {
      totals[a.job_id] = (totals[a.job_id] || 0) + 1;
      if (a.status === "new") fresh[a.job_id] = (fresh[a.job_id] || 0) + 1;
    });
  }

  // Open the requested job's applicants only on the first load
  const toOpen = openId;
  openId = null;

  res.data.forEach(function (job) {
    const wrap = renderJob(job, totals[job.id] || 0, fresh[job.id] || 0);
    myJobsEl.appendChild(wrap);
    if (toOpen === job.id) toggleApplicants(job, wrap);
  });
}

async function init() {
  const result = await sb.auth.getSession();
  const session = result.data.session;

  if (!session) {
    location.href = "login.html";
    return;
  }

  userId = session.user.id;

  const res = await sb
    .from("profiles")
    .select("role, verified")
    .eq("id", userId)
    .maybeSingle();

  if (res.error || !res.data) {
    block("Акаунтът ти не можа да се зареди. Опитай по-късно.");
    return;
  }

  if (res.data.role !== "employer") {
    block("Само фирмени акаунти имат обяви.");
    return;
  }

  if (!res.data.verified) {
    block("Акаунтът ти чака одобрение.");
    return;
  }

  createBtn.hidden = false;

  // Message after creating or editing a job
  const done = new URLSearchParams(location.search).get("done");
  if (done === "posted") showMsg("Обявата е публикувана. Вече се вижда на началната страница.", false);
  if (done === "saved") showMsg("Промените са запазени.", false);
  if (done) history.replaceState(null, "", "my-jobs.html");

  loadMyJobs();
}

init();