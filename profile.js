// Maps each form field id to its column in the profiles table
const fields = {
  fullName: "full_name",
  city: "city",
  school: "school",
  experience: "experience",
  skills: "skills",
  about: "about"
};

const formEl = document.getElementById("profileForm");
const noteEl = document.getElementById("employerNote");
const saveBtn = document.getElementById("saveBtn");
const msgEl = document.getElementById("msg");

let userId = null;

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = isError ? "error" : "ok";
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
    .select("role, full_name, city, school, experience, skills, about")
    .eq("id", userId)
    .maybeSingle();

  if (res.error || !res.data) {
    showMsg("Профилът ти не можа да се зареди. Опитай по-късно.", true);
    return;
  }

  // Company accounts are managed by the site owner
  if (res.data.role !== "user") {
    formEl.hidden = true;
    noteEl.hidden = false;
    return;
  }

  Object.keys(fields).forEach(function (id) {
    document.getElementById(id).value = res.data[fields[id]] || "";
  });
}

formEl.addEventListener("submit", async function (e) {
  e.preventDefault();
  showMsg("", false);
  saveBtn.disabled = true;

  const update = {};
  Object.keys(fields).forEach(function (id) {
    const value = document.getElementById(id).value.trim();
    update[fields[id]] = value === "" ? null : value;
  });

  try {
    const res = await sb.from("profiles").update(update).eq("id", userId);
    if (res.error) {
      showMsg("Неуспешно запазване: " + res.error.message, true);
    } else {
      showMsg("Запазено.", false);
    }
  } catch (err) {
    showMsg("Нещо се обърка. Опитай пак.", true);
  } finally {
    saveBtn.disabled = false;
  }
});

init();