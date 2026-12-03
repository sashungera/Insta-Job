let mode = "login";

const tabEls = document.querySelectorAll(".tab");
const formEl = document.getElementById("authForm");
const titleEl = document.getElementById("formTitle");
const leadEl = document.getElementById("formLead");
const nameField = document.getElementById("nameField");
const nameEl = document.getElementById("name");
const nameErr = document.getElementById("nameErr");
const cityField = document.getElementById("cityField");
const cityEl = document.getElementById("city");
const emailEl = document.getElementById("email");
const emailErr = document.getElementById("emailErr");
const passEl = document.getElementById("password");
const passErr = document.getElementById("passErr");
const pwHint = document.getElementById("pwHint");
const toggleBtn = document.getElementById("togglePw");
const submitBtn = document.getElementById("submitBtn");
const msgEl = document.getElementById("msg");

// "Forgot password?" link, shown only in log in mode
const forgotLink = document.createElement("a");
forgotLink.href = "forgot-password.html";
forgotLink.textContent = "Забравена парола?";
forgotLink.style.cssText =
  "display:inline-block;margin-top:8px;font-size:0.85rem;color:var(--accent);text-decoration:none;";
passEl.closest(".field").appendChild(forgotLink);

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = text ? (isError ? "error" : "ok") : "";
}

function setErr(input, errEl, text) {
  errEl.textContent = text || "";
  input.classList.toggle("bad", !!text);
}

function clearErrors() {
  setErr(nameEl, nameErr, "");
  setErr(emailEl, emailErr, "");
  setErr(passEl, passErr, "");
}

// Turns technical messages into friendly ones
function friendly(message) {
  const m = String(message || "").toLowerCase();
  if (m.includes("invalid login credentials")) return "Грешен имейл или парола.";
  if (m.includes("email not confirmed")) return "Първо потвърди имейла си. Провери пощата си.";
  if (m.includes("already registered") || m.includes("already been registered")) {
    return "С този имейл вече има акаунт. Опитай да влезеш.";
  }
  if (m.includes("rate limit") || m.includes("too many")) {
    return "Твърде много опити. Изчакай малко и опитай пак.";
  }
  if (m.includes("password") && m.includes("characters")) {
    return "Паролата трябва да е поне 8 символа.";
  }
  if (m.includes("fetch") || m.includes("network")) {
    return "Няма връзка със сървъра. Провери интернет връзката си.";
  }
  return message;
}

function refresh() {
  const signup = mode === "signup";

  nameField.hidden = !signup;
  cityField.hidden = !signup;
  pwHint.hidden = !signup;
  forgotLink.hidden = signup;

  titleEl.textContent = signup ? "Направи си акаунт" : "Здравей отново";
  leadEl.textContent = signup
    ? "Отнема една минута. След това кандидатстваш с едно докосване."
    : "Влез, за да намериш работа и да кандидатстваш.";
  submitBtn.textContent = signup ? "Създай акаунт" : "Вход";
  passEl.autocomplete = signup ? "new-password" : "current-password";

  clearErrors();
  showMsg("", false);
}

tabEls.forEach(function (t) {
  t.addEventListener("click", function () {
    mode = t.dataset.mode;
    tabEls.forEach(function (x) { x.classList.toggle("on", x === t); });
    refresh();
  });
});

// Show or hide the password
toggleBtn.addEventListener("click", function () {
  const show = passEl.type === "password";
  passEl.type = show ? "text" : "password";
  toggleBtn.textContent = show ? "Скрий" : "Покажи";
  toggleBtn.setAttribute("aria-label", show ? "Скрий паролата" : "Покажи паролата");
});

// Live hint while choosing a password
passEl.addEventListener("input", function () {
  if (mode === "signup") {
    pwHint.classList.toggle("ok", passEl.value.length >= 8);
  }
  if (passEl.value) setErr(passEl, passErr, "");
});
emailEl.addEventListener("input", function () { setErr(emailEl, emailErr, ""); });
nameEl.addEventListener("input", function () { setErr(nameEl, nameErr, ""); });

function validate() {
  clearErrors();
  let ok = true;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailEl.value.trim())) {
    setErr(emailEl, emailErr, "Въведи валиден имейл адрес.");
    ok = false;
  }

  if (mode === "signup") {
    if (nameEl.value.trim() === "") {
      setErr(nameEl, nameErr, "Напиши как се казваш.");
      ok = false;
    }
    if (passEl.value.length < 8) {
      setErr(passEl, passErr, "Използвай поне 8 символа.");
      ok = false;
    }
  } else if (passEl.value === "") {
    setErr(passEl, passErr, "Въведи паролата си.");
    ok = false;
  }

  return ok;
}

formEl.addEventListener("submit", async function (e) {
  e.preventDefault();
  showMsg("", false);

  if (!validate()) return;

  const email = emailEl.value.trim();
  const password = passEl.value;
  const idleText = submitBtn.textContent;

  submitBtn.disabled = true;
  submitBtn.textContent = "Момент...";

  try {
    if (mode === "login") {
      const res = await sb.auth.signInWithPassword({ email: email, password: password });
      if (res.error) {
        showMsg(friendly(res.error.message), true);
        return;
      }
      location.href = "index.html";
    } else {
      const res = await sb.auth.signUp({
        email: email,
        password: password,
        options: {
          data: { full_name: nameEl.value.trim(), city: cityEl.value }
        }
      });

      if (res.error) {
        showMsg(friendly(res.error.message), true);
        return;
      }

      if (res.data.session) {
        location.href = "profile.html";
      } else {
        showMsg("Акаунтът е създаден! Провери имейла си, потвърди го и влез.", false);
      }
    }
  } catch (err) {
    showMsg("Нещо се обърка. Опитай пак.", true);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = idleText;
  }
});

// If already logged in, go straight to the home page
sb.auth.getSession().then(function (res) {
  if (res.data.session) location.href = "index.html";
});

refresh();
emailEl.focus();