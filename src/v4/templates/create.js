const API_URL = RESOURCE.apiUrl;
const FIELDS = RESOURCE.fields;
const LABEL = RESOURCE.label;
const editId = new URLSearchParams(window.location.search).get("id")?.trim() || "";

const headingEl = document.getElementById("form-heading");
const formEl = document.getElementById("resource-form");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");

function linkError(el, shown) {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
  else el.removeAttribute("aria-describedby");
}

function setupAriaValidation(form) {
  const supportsUserInvalid = CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.classList.add("visually-hidden");
  document.body.append(announcer);
  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => n.replaceWith(`${n.getAttribute("aria-label")}: `));
    return copy.textContent.replace(/\s+/g, " ").trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.("input, select, textarea")) return;
    const state = dirtyState.get(el);
    const invalid = supportsUserInvalid
      ? el.matches(":user-invalid")
      : Boolean(state?.hasInteracted && state?.hasBlurred && !el.validity.valid);

    if (!supportsUserInvalid && state?.hasInteracted && state?.hasBlurred) {
      el.classList.toggle("user-invalid-fallback", !el.validity.valid);
      el.classList.toggle("user-valid-fallback", el.validity.valid);
    }

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  form.querySelectorAll("input, select, textarea").forEach((el) => syncAria(el));

  form.addEventListener("blur", (e) => {
    const state = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    state.hasBlurred = true;
    dirtyState.set(e.target, state);
    syncAria(e.target, true);
  }, true);

  form.addEventListener("input", (e) => {
    const state = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    state.hasInteracted = true;
    dirtyState.set(e.target, state);
    if (e.target.hasAttribute("aria-invalid")) syncAria(e.target);
  });

  form.addEventListener("change", (e) => {
    const state = dirtyState.get(e.target) || { hasInteracted: false, hasBlurred: false };
    state.hasInteracted = true;
    dirtyState.set(e.target, state);
    syncAria(e.target, true);
  }, true);

  form.addEventListener("invalid", (e) => {
    dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
    announced.add(e.target);
    syncAria(e.target);
  }, true);

  form.addEventListener("reset", () => {
    setTimeout(() => {
      [...form.elements].forEach((el) => {
        dirtyState.delete(el);
        el.classList.remove("user-invalid-fallback", "user-valid-fallback");
        syncAria(el);
      });
    });
  }, true);
}

setupAriaValidation(formEl);

function readPayload(isEdit) {
  const payload = {};
  for (const field of FIELDS) {
    const input = document.getElementById(field.name);
    if (!input) continue;

    if (field.type === "boolean") {
      payload[field.name] = Boolean(input.checked);
      continue;
    }

    const raw = input.value.trim();
    if (field.type === "number" || field.type === "integer") {
      if (raw !== "") payload[field.name] = Number(raw);
      continue;
    }

    if (isEdit || raw !== "") {
      payload[field.name] = raw;
    }
  }
  return payload;
}

async function loadRecord(id) {
  document.title = `${LABEL} — Edit`;
  headingEl.textContent = `Edit ${LABEL}`;
  submitBtn.textContent = "Update";
  submitBtn.disabled = true;
  statusEl.textContent = `Loading record ${id}…`;

  try {
    const res = await fetch(`${API_URL}/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
    const row = await res.json();
    for (const field of FIELDS) {
      const input = document.getElementById(field.name);
      if (!input) continue;
      if (field.type === "boolean") input.checked = Boolean(row[field.name]);
      else input.value = row[field.name] ?? "";
    }
    statusEl.textContent = `Editing record ID ${row.id}.`;
    submitBtn.disabled = false;
  } catch (err) {
    statusEl.textContent = `Could not load record: ${err.message}`;
  }
}

if (editId) {
  loadRecord(editId);
} else {
  const firstInput = formEl.querySelector("input");
  if (firstInput) firstInput.focus();
}

formEl.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!formEl.reportValidity()) return;

  const payload = readPayload(Boolean(editId));
  const url = editId ? `${API_URL}/${encodeURIComponent(editId)}` : API_URL;
  const method = editId ? "PATCH" : "POST";

  submitBtn.disabled = true;
  statusEl.textContent = editId ? "Updating…" : "Saving…";

  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      statusEl.textContent = `Error (HTTP ${res.status}): ${data.error || "Validation failed"}`;
      submitBtn.disabled = false;
      return;
    }

    if (editId) {
      window.location.href = "show.html";
      return;
    }

    statusEl.textContent = `Saved record (ID ${data.id}).`;
    formEl.reset();
    const firstInput = formEl.querySelector("input");
    if (firstInput) firstInput.focus();
  } catch (err) {
    statusEl.textContent = `Request failed: ${err.message}`;
  } finally {
    submitBtn.disabled = false;
  }
});

