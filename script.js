// Jobs are loaded from the database when the user searches
let jobs = [];

const dayNames = {
  mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu",
  fri: "Fri", sat: "Sat", sun: "Sun"
};

const roleNames = {
  waiter: "Waiter",
  cook: "Cook / fast food",
  loader: "Carrying things",
  barista: "Barista",
  shop: "Shop assistant",
  other: "Other"
};

// Soft background color of the card photo for each kind of job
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

const MIN_HOUR = 6;
const MAX_HOUR = 22;

const roleEl = document.getElementById("role");
const cityEl = document.getElementById("city");
const typeEl = document.getElementById("type");
const chipEls = document.querySelectorAll(".chip");
const fromEl = document.getElementById("fromHour");
const toEl = document.getElementById("toHour");
const timeTextEl = document.getElementById("timeText");
const fillEl = document.getElementById("rangeFill");
const goEl = document.getElementById("go");
const hintEl = document.getElementById("hint");
const mainEl = document.getElementById("main");
const resultsEl = document.getElementById("results");
const countEl = document.getElementById("count");

function pad(h) {
  return String(h).padStart(2, "0") + ":00";
}

// Job text is written by companies, so it must be escaped before it goes into HTML
function esc(text) {
  return String(text == null ? "" : text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Days the user picked, for example ["sat", "sun"]
function selectedDays() {
  const list = [];
  chipEls.forEach(function (c) {
    if (c.classList.contains("on")) list.push(c.dataset.day);
  });
  return list;
}

// The time slider counts as a filter only when it was moved
function timeChanged() {
  return Number(fromEl.value) !== MIN_HOUR || Number(toEl.value) !== MAX_HOUR;
}

// The Search button works only after at least one filter is chosen
function updateButton() {
  const chosen = roleEl.value || cityEl.value || typeEl.value ||
                 selectedDays().length > 0 || timeChanged();
  goEl.disabled = !chosen;
  hintEl.style.display = chosen ? "none" : "block";
}

// Keep the two handles from crossing and update the label and colored bar
function updateSlider(changed) {
  let from = Number(fromEl.value);
  let to = Number(toEl.value);

  if (from >= to) {
    if (changed === "from") {
      from = to - 1;
      fromEl.value = from;
    } else {
      to = from + 1;
      toEl.value = to;
    }
  }

  const span = MAX_HOUR - MIN_HOUR;
  const left = ((from - MIN_HOUR) / span) * 100;
  const right = ((to - MIN_HOUR) / span) * 100;
  fillEl.style.left = left + "%";
  fillEl.style.width = (right - left) + "%";
  timeTextEl.textContent = pad(from) + " - " + pad(to);

  updateButton();
}

// Load all active jobs from the database. Returns an error text or null.
async function loadJobs() {
  const res = await sb
    .from("jobs")
    .select("id, title, company_name, city, role, type, days, start_hour, end_hour, pay, hours, description")
    .eq("active", true)
    .order("created_at", { ascending: false });

  if (res.error) {
    return "Could not load jobs. Try again.";
  }

  jobs = res.data.map(function (j) {
    return {
      id: j.id,
      title: j.title,
      employer: j.company_name,
      city: j.city,
      role: j.role,
      type: j.type,
      days: j.days,
      start: j.start_hour,
      end: j.end_hour,
      pay: j.pay,
      hours: j.hours || "",
      description: j.description || ""
    };
  });

  return null;
}

function render(list) {
  resultsEl.innerHTML = "";

  if (list.length === 0) {
    countEl.textContent = "";
    resultsEl.innerHTML =
      '<div class="empty">No jobs match these filters yet. ' +
      "Try changing one of them.</div>";
    return;
  }

  countEl.textContent = list.length + " job(s) found";

  list.forEach(function (j) {
    const dayText = j.days
      .map(function (d) { return dayNames[d]; })
      .join(", ");

    const meta = esc(j.city) + " - " + pad(j.start) + " to " + pad(j.end) +
      (j.hours ? " - " + esc(j.hours) : "");

    const link = "job.html?id=" + encodeURIComponent(j.id);

    resultsEl.innerHTML +=
      '<div class="card" data-id="' + esc(j.id) + '" style="cursor:pointer">' +
        '<div class="photo" style="background:' + roleColors[j.role] + '">' +
          roleEmojis[j.role] + "</div>" +
        '<div class="info">' +
          "<h3>" + esc(j.title) + "</h3>" +
          '<div class="employer">' + esc(j.employer) + "</div>" +
          '<div class="meta">' + meta + "</div>" +
          '<div class="tags">' +
            '<span class="tag">' + roleNames[j.role] + "</span>" +
            '<span class="tag">' + esc(j.type) + "</span>" +
            '<span class="tag">' + dayText + "</span>" +
          "</div>" +
          '<div class="bottom">' +
            '<span class="pay">' + esc(j.pay) + "</span>" +
            '<a class="apply" href="' + link + '">Details</a>' +
          "</div>" +
        "</div>" +
      "</div>";
  });
}

async function search() {
  const role = roleEl.value;
  const city = cityEl.value;
  const type = typeEl.value;
  const days = selectedDays();
  const from = Number(fromEl.value);
  const to = Number(toEl.value);

  goEl.disabled = true;
  const error = await loadJobs();
  updateButton();

  document.body.classList.add("searched");
  mainEl.hidden = false;

  if (error) {
    countEl.textContent = "";
    resultsEl.innerHTML = '<div class="empty">' + error + "</div>";
    return;
  }

  const found = jobs.filter(function (j) {
    // The job matches if at least one of its days is among the picked days
    const daysOk = days.length === 0 ||
      j.days.some(function (d) { return days.includes(d); });

    return (!role || j.role === role) &&
           (!city || j.city === city) &&
           (!type || j.type === type) &&
           daysOk &&
           (j.start >= from && j.end <= to);
  });

  render(found);
  mainEl.scrollIntoView({ behavior: "smooth" });
}

roleEl.addEventListener("change", updateButton);
cityEl.addEventListener("change", updateButton);
typeEl.addEventListener("change", updateButton);

chipEls.forEach(function (c) {
  c.addEventListener("click", function () {
    c.classList.toggle("on");
    updateButton();
  });
});

// Clicking anywhere on a card opens its details page
resultsEl.addEventListener("click", function (e) {
  if (e.target.closest("a")) return;
  const card = e.target.closest(".card");
  if (card && card.dataset.id) {
    location.href = "job.html?id=" + encodeURIComponent(card.dataset.id);
  }
});

fromEl.addEventListener("input", function () { updateSlider("from"); });
toEl.addEventListener("input", function () { updateSlider("to"); });
goEl.addEventListener("click", search);

updateSlider("from");