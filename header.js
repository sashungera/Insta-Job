// Shared by all pages: the theme, the header account area and the footer.
// Change the contact details here. They are used in the footer and on the contact page.
const SITE = {
  name: "instajob-bg",
  tagline: "Jobs made for teenagers aged 16-18.",
  email: "contact@instajob-bg.com",
  phone: "",      // optional, for example "+359 88 123 4567". Leave empty to hide it.
  address: ""     // optional, for example "Sofia, Bulgaria". Leave empty to hide it.
};

// ---------- theme: auto (follows the device), light or dark ----------
const THEME_KEY = "instajob-theme";

function getTheme() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "auto";
  } catch (e) {
    return "auto";
  }
}

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === "auto") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", theme);
  }
}

function setTheme(theme) {
  try {
    if (theme === "auto") {
      localStorage.removeItem(THEME_KEY);
    } else {
      localStorage.setItem(THEME_KEY, theme);
    }
  } catch (e) {
    // The choice just will not be remembered
  }
  applyTheme(theme);
  document.querySelectorAll(".theme-btn").forEach(function (b) {
    b.classList.toggle("on", b.dataset.theme === theme);
  });
}

applyTheme(getTheme());

// ---------- header ----------
// Shows or hides the "Change password" link in the footer
function setPasswordLink(show) {
  const link = document.getElementById("footerPwLink");
  if (link) link.style.display = show ? "" : "none";
}

// Shows "Log in" or the account name, links and "Log out" in the header
async function loadHeader() {
  const box = document.getElementById("account");
  if (!box) return;

  const result = await sb.auth.getSession();
  const session = result.data.session;

  box.innerHTML = "";

  if (!session) {
    setPasswordLink(false);
    const login = document.createElement("a");
    login.className = "nav-btn";
    login.href = "login.html";
    login.textContent = "Log in";
    box.appendChild(login);
    return;
  }

  setPasswordLink(true);

  const res = await sb
    .from("profiles")
    .select("role, full_name, company_name, verified")
    .eq("id", session.user.id)
    .maybeSingle();

  const profile = res.data;
  let name = session.user.email;
  let badgeText = "";

  if (profile) {
    if (profile.role === "employer") {
      name = profile.company_name || name;
      badgeText = profile.verified ? "Job place" : "Job place - waiting for approval";
    } else {
      name = profile.full_name || name;
      badgeText = "Job seeker";
    }
  }

  // textContent is used on purpose: names typed by users must never be run as HTML
  const who = document.createElement("span");
  who.className = "who";
  who.textContent = name;
  box.appendChild(who);

  if (badgeText) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = badgeText;
    box.appendChild(badge);
  }

  function addLink(href, text) {
    const link = document.createElement("a");
    link.className = "nav-btn light";
    link.href = href;
    link.textContent = text;
    box.appendChild(link);
  }

  if (profile && profile.role === "user") {
    addLink("my-applications.html", "My applications");
    addLink("profile.html", "My profile");
  }

  if (profile && profile.role === "employer" && profile.verified) {
    addLink("my-jobs.html", "My jobs");
    addLink("company.html", "Company");
  }

  const out = document.createElement("button");
  out.className = "nav-btn light";
  out.type = "button";
  out.textContent = "Log out";
  out.addEventListener("click", async function () {
    await sb.auth.signOut();
    location.href = "index.html";
  });
  box.appendChild(out);
}

// ---------- footer ----------
// Adds the footer at the bottom of every page
function loadFooter() {
  if (document.querySelector(".site-footer")) return;

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function link(parent, href, text) {
    const a = el("a", "", text);
    a.href = href;
    parent.appendChild(a);
    return a;
  }

  const footer = el("footer", "site-footer");
  const inner = el("div", "footer-inner");

  const brand = el("div", "f-brand");
  brand.appendChild(el("div", "f-logo", "instajob"));
  brand.appendChild(el("p", "", SITE.tagline));
  inner.appendChild(brand);

  const teens = el("div", "f-col");
  teens.appendChild(el("h4", "", "For teens"));
  link(teens, "index.html", "Find a job");
  link(teens, "login.html", "Log in or sign up");
  inner.appendChild(teens);

  const companies = el("div", "f-col");
  companies.appendChild(el("h4", "", "For companies"));
  link(companies, "contact.html#companies", "Get a company account");
  link(companies, "login.html", "Company log in");
  inner.appendChild(companies);

  const about = el("div", "f-col");
  about.appendChild(el("h4", "", "About"));
  link(about, "about.html", "About us");
  link(about, "contact.html", "Contact");
  link(about, "mailto:" + SITE.email, SITE.email);
  const pwLink = link(about, "change-password.html", "Change password");
  pwLink.id = "footerPwLink";
  pwLink.style.display = "none";
  inner.appendChild(about);

  footer.appendChild(inner);

  const bottom = el("div", "f-bottom");
  bottom.appendChild(el("span", "",
    "\u00A9 " + new Date().getFullYear() + " " + SITE.name + ". All rights reserved."));

  const switcher = el("div", "theme-switch");
  switcher.appendChild(el("span", "", "Theme"));
  const group = el("div", "theme-group");
  const current = getTheme();
  [["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]].forEach(function (pair) {
    const b = el("button", "theme-btn", pair[1]);
    b.type = "button";
    b.dataset.theme = pair[0];
    if (pair[0] === current) b.classList.add("on");
    b.addEventListener("click", function () { setTheme(pair[0]); });
    group.appendChild(b);
  });
  switcher.appendChild(group);
  bottom.appendChild(switcher);

  footer.appendChild(bottom);
  document.body.appendChild(footer);
}

loadHeader();
loadFooter();
sb.auth.onAuthStateChange(function (event) {
  if (event === "SIGNED_OUT") loadHeader();
});