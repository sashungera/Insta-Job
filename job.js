const roleNames = {
  waiter: "Waiter",
  cook: "Cook / fast food",
  loader: "Carrying things",
  barista: "Barista",
  shop: "Shop assistant",
  other: "Other"
};

const roleColors = {
  waiter: "linear-gradient(135deg,#ecd3c6,#dcb0b4)",
  cook: "linear-gradient(135deg,#efe0bd,#e6c49c)",
  loader: "linear-gradient(135deg,#cfd7ea,#bdbfdf)",
  barista: "linear-gradient(135deg,#ebd7c9,#d4b6a5)",
  shop: "linear-gradient(135deg,#ecccd6,#d8b8d4)",
  other: "linear-gradient(135deg,#d4e3dc,#bfd5d4)"
};

const roleEmojis = {
  waiter: "\uD83C\uDF7D\uFE0F",
  cook: "\uD83C\uDF54",
  loader: "\uD83D\uDCE6",
  barista: "\u2615",
  shop: "\uD83D\uDECD\uFE0F",
  other: "\u2728"
};

const dayNames = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu",
  fri: "Fri", sat: "Sat", sun: "Sun"
};

const statusNames = {
  new: "Sent",
  seen: "Seen by the company",
  accepted: "Accepted",
  rejected: "Not accepted"
};

const msgEl = document.getElementById("msg");
const boxEl = document.getElementById("jobBox");
const applyBtn = document.getElementById("applyBtn");
const applyNote = document.getElementById("applyNote");
const applyForm = document.getElementById("applyForm");
const applyMessage = document.getElementById("applyMessage");
const applyContact = document.getElementById("applyContact");
const sendBtn = document.getElementById("sendBtn");
const cancelApply = document.getElementById("cancelApply");
const appliedBox = document.getElementById("appliedBox");
const appliedText = document.getElementById("appliedText");
const withdrawBtn = document.getElementById("withdrawBtn");
const applyMsg = document.getElementById("applyMsg");

let jobId = null;
let session = null;
let mode = "guest";

function pad(h) {
  return String(h).padStart(2, "0") + ":00";
}

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = isError ? "error" : "ok";
}

function showApplyMsg(text, isError) {
  applyMsg.textContent = text;
  applyMsg.className = isError ? "error" : "ok";
}

function addTag(parent, text) {
  const t = document.createElement("span");
  t.className = "tag";
  t.textContent = text;
  parent.appendChild(t);
}

// Shows the right part of the apply area: guest, error, employer, can, applied
function setMode(newMode, application) {
  mode = newMode;
  applyForm.hidden = true;
  appliedBox.hidden = true;
  applyNote.hidden = true;
  applyBtn.hidden = false;
  applyBtn.textContent = "Apply";

  if (mode === "guest") {
    applyBtn.textContent = "Log in to apply";
  } else if (mode === "employer") {
    applyBtn.hidden = true;
    applyNote.hidden = false;
    applyNote.textContent = "Company accounts cannot apply to jobs.";
  } else if (mode === "error") {
    applyBtn.hidden = true;
    applyNote.hidden = false;
    applyNote.textContent = "Could not check your account. Try again later.";
  } else if (mode === "applied") {
    applyBtn.hidden = true;
    appliedBox.hidden = false;
    appliedText.textContent =
      "You applied on " + new Date(application.created_at).toLocaleDateString() +
      ". Status: " + (statusNames[application.status] || application.status) + ".";
  }
}

async function setupApply() {
  const s = await sb.auth.getSession();
  session = s.data.session;

  if (!session) {
    setMode("guest");
    return;
  }

  const p = await sb
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();

  if (p.error || !p.data) {
    setMode("error");
    return;
  }

  if (p.data.role !== "user") {
    setMode("employer");
    return;
  }

  const a = await sb
    .from("applications")
    .select("id, status, created_at")
    .eq("job_id", jobId)
    .eq("applicant_id", session.user.id)
    .maybeSingle();

  if (a.data) {
    setMode("applied", a.data);
  } else {
    setMode("can");
  }
}

applyBtn.addEventListener("click", function () {
  showApplyMsg("", false);
  if (mode === "guest") {
    location.href = "login.html";
  } else if (mode === "can") {
    applyBtn.hidden = true;
    applyForm.hidden = false;
  }
});

cancelApply.addEventListener("click", function () {
  showApplyMsg("", false);
  setMode("can");
});

applyForm.addEventListener("submit", async function (e) {
  e.preventDefault();
  showApplyMsg("", false);
  sendBtn.disabled = true;

  const message = applyMessage.value.trim();
  const contact = applyContact.value.trim();

  try {
    const res = await sb.from("applications").insert({
      job_id: jobId,
      applicant_id: session.user.id,
      message: message === "" ? null : message,
      contact: contact === "" ? null : contact
    });

    if (res.error) {
      if (res.error.code === "23505") {
        showApplyMsg("You already applied to this job.", true);
      } else {
        showApplyMsg("Could not send: " + res.error.message, true);
      }
    } else {
      applyForm.reset();
      setMode("applied", { created_at: new Date().toISOString(), status: "new" });
      showApplyMsg("Application sent. Good luck!", false);
    }
  } catch (err) {
    showApplyMsg("Something went wrong. Try again.", true);
  } finally {
    sendBtn.disabled = false;
  }
});

withdrawBtn.addEventListener("click", async function () {
  if (!confirm("Withdraw your application?")) return;

  const res = await sb
    .from("applications")
    .delete()
    .eq("job_id", jobId)
    .eq("applicant_id", session.user.id);

  if (res.error) {
    showApplyMsg("Could not withdraw: " + res.error.message, true);
  } else {
    setMode("can");
    showApplyMsg("Application withdrawn.", false);
  }
});

async function loadCompany(employerId) {
  const res = await sb
    .from("companies")
    .select("about, address, website, phone")
    .eq("id", employerId)
    .maybeSingle();

  const c = res.data;
  const aboutEl = document.getElementById("companyAbout");
  const addrEl = document.getElementById("companyAddress");
  const phoneRow = document.getElementById("companyPhoneRow");
  const phoneEl = document.getElementById("companyPhone");
  const webRow = document.getElementById("companyWebsiteRow");
  const webEl = document.getElementById("companyWebsite");
  const emptyEl = document.getElementById("companyEmpty");

  aboutEl.hidden = true;
  addrEl.hidden = true;
  phoneRow.hidden = true;
  webRow.hidden = true;

  if (!c || (!c.about && !c.address && !c.website && !c.phone)) {
    emptyEl.hidden = false;
    return;
  }

  if (c.about) {
    aboutEl.textContent = c.about;
    aboutEl.hidden = false;
  }
  if (c.address) {
    addrEl.textContent = "Address: " + c.address;
    addrEl.hidden = false;
  }
  if (c.phone) {
    phoneEl.textContent = c.phone;
    phoneEl.href = "tel:" + c.phone.replace(/[^0-9+]/g, "");
    phoneRow.hidden = false;
  }
  // Only real web addresses become links
  if (c.website && /^https?:\/\//i.test(c.website)) {
    webEl.href = c.website;
    webEl.textContent = c.website;
    webRow.hidden = false;
  }
}

async function loadMore(employerId) {
  const res = await sb
    .from("jobs")
    .select("id, title, city, pay")
    .eq("employer_id", employerId)
    .eq("active", true)
    .neq("id", jobId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (res.error || !res.data || res.data.length === 0) return;

  const list = document.getElementById("moreJobs");
  res.data.forEach(function (j) {
    const a = document.createElement("a");
    a.className = "more-job";
    a.href = "job.html?id=" + encodeURIComponent(j.id);

    const left = document.createElement("div");
    const t = document.createElement("div");
    t.textContent = j.title;
    const s = document.createElement("div");
    s.className = "s";
    s.textContent = j.city;
    left.appendChild(t);
    left.appendChild(s);

    const right = document.createElement("b");
    right.textContent = j.pay;

    a.appendChild(left);
    a.appendChild(right);
    list.appendChild(a);
  });

  document.getElementById("moreBox").hidden = false;
}

async function init() {
  jobId = new URLSearchParams(location.search).get("id");

  if (!jobId || !/^[0-9a-f-]{36}$/i.test(jobId)) {
    showMsg("Job not found.", true);
    return;
  }

  const res = await sb
    .from("jobs")
    .select("employer_id, title, company_name, city, role, type, days, start_hour, end_hour, pay, hours, description")
    .eq("id", jobId)
    .maybeSingle();

  if (res.error || !res.data) {
    showMsg("This job was not found or is no longer available.", true);
    return;
  }

  const j = res.data;
  document.title = j.title + " - instajob-bg";

  const photo = document.getElementById("jobPhoto");
  photo.style.background = roleColors[j.role];
  photo.textContent = roleEmojis[j.role];

  document.getElementById("jobTitle").textContent = j.title;
  document.getElementById("jobCompany").textContent = j.company_name;

  const tags = document.getElementById("jobTags");
  addTag(tags, roleNames[j.role]);
  addTag(tags, j.type);

  document.getElementById("jobPay").textContent = j.pay;
  document.getElementById("jobCity").textContent = j.city;
  document.getElementById("jobShift").textContent = pad(j.start_hour) + " - " + pad(j.end_hour);
  document.getElementById("jobDays").textContent = j.days
    .map(function (d) { return dayNames[d]; })
    .join(", ");

  if (j.hours) {
    document.getElementById("jobHours").textContent = j.hours;
  } else {
    document.getElementById("hoursRow").hidden = true;
  }

  if (j.description) {
    document.getElementById("jobDesc").textContent = j.description;
  } else {
    document.getElementById("descBox").hidden = true;
  }

  boxEl.hidden = false;
  loadCompany(j.employer_id);
  loadMore(j.employer_id);
  setupApply();
}

// Back goes to the previous page so the search is not lost, if we came from the site
document.getElementById("back").addEventListener("click", function (e) {
  if (document.referrer && document.referrer.indexOf(location.origin) === 0 && history.length > 1) {
    e.preventDefault();
    history.back();
  }
});

init();