const formEl = document.getElementById("jobForm");
const formTitleEl = document.getElementById("formTitle");
const blockedEl = document.getElementById("blocked");
const saveBtn = document.getElementById("saveBtn");
const msgEl = document.getElementById("msg");
const startEl = document.getElementById("startHour");
const endEl = document.getElementById("endHour");
const chipEls = document.querySelectorAll("#dayChips .chip");

let userId = null;

// When the address has ?edit=ID the form edits that job instead of creating a new one
let editId = new URLSearchParams(location.search).get("edit");
if (editId && !/^[0-9a-f-]{36}$/i.test(editId)) editId = null;

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = isError ? "error" : "ok";
}

function pad(h) {
  return String(h).padStart(2, "0") + ":00";
}

// Fill the hour dropdowns: start 06-21, end 07-22
function fillHours() {
  for (let h = 6; h <= 21; h++) {
    const o = document.createElement("option");
    o.value = h;
    o.textContent = pad(h);
    startEl.appendChild(o);
  }
  for (let h = 7; h <= 22; h++) {
    const o = document.createElement("option");
    o.value = h;
    o.textContent = pad(h);
    endEl.appendChild(o);
  }
  startEl.value = 9;
  endEl.value = 15;
}

function selectedDays() {
  const list = [];
  chipEls.forEach(function (c) {
    if (c.classList.contains("on")) list.push(c.dataset.day);
  });
  return list;
}

chipEls.forEach(function (c) {
  c.addEventListener("click", function () {
    c.classList.toggle("on");
  });
});

function block(text) {
  blockedEl.hidden = false;
  blockedEl.textContent = text;
}

async function loadForEdit() {
  const res = await sb
    .from("jobs")
    .select("title, role, city, type, days, start_hour, end_hour, pay, hours, description")
    .eq("id", editId)
    .eq("employer_id", userId)
    .maybeSingle();

  if (res.error || !res.data) {
    showMsg("Тази обява не е намерена.", true);
    editId = null;
    return;
  }

  const j = res.data;
  document.getElementById("title").value = j.title;
  document.getElementById("role").value = j.role;
  document.getElementById("city").value = j.city;
  document.getElementById("type").value = j.type;
  document.getElementById("pay").value = j.pay;
  document.getElementById("hours").value = j.hours || "";
  document.getElementById("description").value = j.description || "";
  startEl.value = j.start_hour;
  endEl.value = j.end_hour;
  chipEls.forEach(function (c) {
    c.classList.toggle("on", j.days.includes(c.dataset.day));
  });

  formTitleEl.textContent = "Редактирай обявата";
  saveBtn.textContent = "Запази промените";
}

async function init() {
  fillHours();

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
    block("Само фирмени акаунти могат да публикуват обяви.");
    return;
  }

  if (!res.data.verified) {
    block("Акаунтът ти чака одобрение.");
    return;
  }

  formEl.hidden = false;

  if (editId) await loadForEdit();
}

formEl.addEventListener("submit", async function (e) {
  e.preventDefault();
  showMsg("", false);

  const title = document.getElementById("title").value.trim();
  const pay = document.getElementById("pay").value.trim();
  const hours = document.getElementById("hours").value.trim();
  const description = document.getElementById("description").value.trim();
  const days = selectedDays();
  const start = Number(startEl.value);
  const end = Number(endEl.value);

  if (title.length < 3) {
    showMsg("Напиши име на обявата (поне 3 символа).", true);
    return;
  }
  if (pay === "") {
    showMsg("Напиши заплащането.", true);
    return;
  }
  if (days.length === 0) {
    showMsg("Избери поне един работен ден.", true);
    return;
  }
  if (end <= start) {
    showMsg("Смяната трябва да свършва след като започва.", true);
    return;
  }

  const values = {
    title: title,
    role: document.getElementById("role").value,
    city: document.getElementById("city").value,
    type: document.getElementById("type").value,
    days: days,
    start_hour: start,
    end_hour: end,
    pay: pay,
    hours: hours === "" ? null : hours,
    description: description === "" ? null : description
  };

  saveBtn.disabled = true;

  try {
    if (editId) {
      const res = await sb.from("jobs").update(values).eq("id", editId);
      if (res.error) {
        showMsg("Неуспешно запазване: " + res.error.message, true);
      } else {
        location.href = "my-jobs.html?done=saved";
      }
    } else {
      const res = await sb.from("jobs").insert(values);
      if (res.error) {
        showMsg("Неуспешно публикуване: " + res.error.message, true);
      } else {
        location.href = "my-jobs.html?done=posted";
      }
    }
  } catch (err) {
    showMsg("Нещо се обърка. Опитай пак.", true);
  } finally {
    saveBtn.disabled = false;
  }
});

init();