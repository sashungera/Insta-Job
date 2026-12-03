const formEl = document.getElementById("companyForm");
const blockedEl = document.getElementById("blocked");
const saveBtn = document.getElementById("saveBtn");
const msgEl = document.getElementById("msg");
const aboutEl = document.getElementById("about");
const addressEl = document.getElementById("address");
const phoneEl = document.getElementById("phone");
const websiteEl = document.getElementById("website");

let userId = null;
let rowExists = false;

function showMsg(text, isError) {
  msgEl.textContent = text;
  msgEl.className = isError ? "error" : "ok";
}

function block(text) {
  blockedEl.hidden = false;
  blockedEl.textContent = text;
}

async function init() {
  const result = await sb.auth.getSession();
  const session = result.data.session;

  if (!session) {
    location.href = "login.html";
    return;
  }

  userId = session.user.id;

  const prof = await sb
    .from("profiles")
    .select("role, verified")
    .eq("id", userId)
    .maybeSingle();

  if (prof.error || !prof.data) {
    block("Could not load your account. Try again later.");
    return;
  }

  if (prof.data.role !== "employer") {
    block("Only job place accounts have company details.");
    return;
  }

  if (!prof.data.verified) {
    block("Your account is waiting for approval.");
    return;
  }

  const res = await sb
    .from("companies")
    .select("about, address, website, phone")
    .eq("id", userId)
    .maybeSingle();

  if (res.data) {
    rowExists = true;
    aboutEl.value = res.data.about || "";
    addressEl.value = res.data.address || "";
    phoneEl.value = res.data.phone || "";
    websiteEl.value = res.data.website || "";
  }

  formEl.hidden = false;
}

formEl.addEventListener("submit", async function (e) {
  e.preventDefault();
  showMsg("", false);

  const phone = phoneEl.value.trim();
  if (phone !== "" && !/^[0-9+() -]{5,30}$/.test(phone)) {
    showMsg("The phone number can contain only digits, spaces, + ( ) and -.", true);
    return;
  }

  let website = websiteEl.value.trim();
  if (website !== "" && !/^https?:\/\//i.test(website)) {
    website = "https://" + website;
  }

  const values = {
    about: aboutEl.value.trim() || null,
    address: addressEl.value.trim() || null,
    phone: phone === "" ? null : phone,
    website: website === "" ? null : website
  };

  saveBtn.disabled = true;

  try {
    let res;
    if (rowExists) {
      res = await sb.from("companies").update(values).eq("id", userId);
    } else {
      res = await sb.from("companies").insert({
        id: userId,
        about: values.about,
        address: values.address,
        phone: values.phone,
        website: values.website
      });
    }

    if (res.error) {
      showMsg("Could not save: " + res.error.message, true);
    } else {
      rowExists = true;
      websiteEl.value = values.website || "";
      showMsg("Saved.", false);
    }
  } catch (err) {
    showMsg("Something went wrong. Try again.", true);
  } finally {
    saveBtn.disabled = false;
  }
});

init();