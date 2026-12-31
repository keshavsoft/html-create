const API_URL = RESOURCE.apiUrl;
const FIELDS = RESOURCE.fields;
const LABEL = RESOURCE.label;
const tbodyEl = document.getElementById("table-body-id");
const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refresh-btn");
const deleteDialog = document.getElementById("confirm-delete");
const deleteText = document.getElementById("confirm-delete-text");

let pendingDelete = null;

function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== "") node.textContent = text;
  return node;
}

function formatValue(value, field) {
  if (value === undefined || value === null || value === "") return "—";
  if (field.type === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function renderEmpty(message) {
  tbodyEl.textContent = "";
  const tr = el("tr");
  const td = el("td", "text-center text-body-secondary py-4 empty-cell", message);
  td.colSpan = FIELDS.length + 1;
  tr.append(td);
  tbodyEl.append(tr);
}

function renderRow(row) {
  const tr = el("tr");

  FIELDS.forEach((field, index) => {
    const text = formatValue(row[field.name], field);
    if (index === 0) {
      const th = el("th", "py-2 px-3", text);
      th.scope = "row";
      tr.append(th);
      return;
    }

    const td = el("td", "py-2 px-3", text);
    td.dataset.label = field.label;
    tr.append(td);
  });

  const actionsTd = el("td", "py-2 px-3");
  actionsTd.dataset.label = "Actions";
  const actionsWrap = el("div", "d-flex flex-wrap gap-2");

  const editLink = el("a", "btn btn-sm btn-outline-primary", "Edit");
  editLink.href = `create.html?id=${encodeURIComponent(String(row.id))}`;

  const deleteBtn = el("button", "btn btn-sm btn-outline-danger", "Delete");
  deleteBtn.type = "button";
  deleteBtn.addEventListener("click", () => {
    pendingDelete = row;
    const summary = formatValue(row[FIELDS[0].name], FIELDS[0]);
    deleteText.textContent = `This will permanently delete "${summary}" (ID ${row.id}).`;
    deleteDialog.showModal();
  });

  actionsWrap.append(editLink, deleteBtn);
  actionsTd.append(actionsWrap);
  tr.append(actionsTd);

  return tr;
}

async function loadRows() {
  statusEl.textContent = `Loading ${LABEL}…`;
  try {
    const res = await fetch(API_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (!Array.isArray(rows) || rows.length === 0) {
      statusEl.textContent = `No ${LABEL} found yet.`;
      renderEmpty('No records yet. Click "+ New" to create one.');
      return;
    }

    tbodyEl.textContent = "";
    for (const row of rows) tbodyEl.append(renderRow(row));
    statusEl.textContent = `Showing ${rows.length} record${rows.length === 1 ? "" : "s"}.`;
  } catch (err) {
    statusEl.textContent = `Could not load ${LABEL}: ${err.message}`;
    renderEmpty("Failed to load records.");
  }
}

async function deleteRow(row) {
  statusEl.textContent = `Deleting record ${row.id}…`;
  try {
    const res = await fetch(`${API_URL}/${encodeURIComponent(String(row.id))}`, {
      method: "DELETE"
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `HTTP ${res.status}`);
    }
    await loadRows();
    statusEl.textContent = `Deleted record ${row.id}.`;
  } catch (err) {
    statusEl.textContent = `Delete failed: ${err.message}`;
  }
}

deleteDialog.addEventListener("close", async () => {
  const action = deleteDialog.returnValue;
  deleteDialog.returnValue = "";
  const target = pendingDelete;
  pendingDelete = null;
  if (action === "delete" && target) {
    await deleteRow(target);
  }
});

refreshBtn.addEventListener("click", loadRows);
loadRows();

