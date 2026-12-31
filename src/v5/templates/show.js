import { Table } from "https://keshavsoft.github.io/json-to-dom-table/dist/v23/min.js";

const API_URL = RESOURCE.apiUrl;
const LABEL = RESOURCE.label;
const statusEl = document.getElementById("status");
const refreshBtn = document.getElementById("refresh-btn");
const tableContainerEl =
  document.getElementById("table-container") ||
  document.getElementById("table-body-id")?.closest("table")?.parentElement;

if (tableContainerEl && !tableContainerEl.id) {
  tableContainerEl.id = "table-container";
}

const raka = {
  name: RESOURCE.name,
  schema: {
    fields: [
      { name: "id", type: "string" },
      ...RESOURCE.fields.map((f) => ({ name: f.name, type: f.type }))
    ],
    primaryKey: ["id"]
  }
};

let tableInstance = null;

async function loadRows() {
  if (statusEl) statusEl.textContent = "Loading...";
  try {
    const res = await fetch(API_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rows = Array.isArray(data) ? data : [];

    if (tableInstance) {
      tableInstance.repaintBody({ data: rows });
    } else if (tableContainerEl) {
      tableInstance = new Table({
        data: rows,
        raka,
        options: {
          options: {
            showEditButton: true,
            showDeleteButton: true
          }
        },
        actions: {
          onEdit: ({ id }) => {
            location.href = `create.html?id=${encodeURIComponent(id)}`;
          },
          onDelete: async ({ id, table }) => {
            if (!confirm(`Delete ${LABEL} ${id}?`)) return false;
            const delRes = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
              method: "DELETE"
            });
            if (!delRes.ok) throw new Error(`Delete failed: HTTP ${delRes.status}`);
            const freshRes = await fetch(API_URL);
            const fresh = freshRes.ok ? await freshRes.json() : [];
            table.repaintBody({ data: Array.isArray(fresh) ? fresh : [] });
            if (statusEl) statusEl.textContent = `${fresh.length} record(s)`;
          }
        }
      });

      tableInstance.render({
        targetContainerId: tableContainerEl.id,
        type: "withFooter"
      });

      const tfootRow = tableContainerEl.querySelector("tfoot tr");
      if (tfootRow) {
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "btn btn-sm btn-primary";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", async () => {
          const payload = {};
          const inputs = tfootRow.querySelectorAll("input, select, textarea");
          inputs.forEach((input, idx) => {
            const field = RESOURCE.fields[idx];
            const key = input.name || field?.name;
            if (key && input.value !== "") {
              payload[key] = input.value;
            }
          });
          try {
            const postRes = await fetch(API_URL, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload)
            });
            if (!postRes.ok) throw new Error(`Save failed: HTTP ${postRes.status}`);
            inputs.forEach((input) => { input.value = ""; });
            await loadRows();
          } catch (err) {
            if (statusEl) statusEl.textContent = err.message;
          }
        });
        const actionCell = tfootRow.querySelector("td:last-child") || tfootRow.appendChild(document.createElement("td"));
        actionCell.appendChild(saveBtn);
      }
    }

    if (statusEl) statusEl.textContent = `${rows.length} record(s)`;
  } catch (err) {
    if (statusEl) statusEl.textContent = err.message;
  }
}

refreshBtn?.addEventListener("click", loadRows);
loadRows();
