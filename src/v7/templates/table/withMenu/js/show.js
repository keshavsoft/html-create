import datapackage from "../../datapackage.json" with { type: "json" };
import config from "../config.table.json" with { type: "json" };

async function postData(url, data) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! Status: ${response.status}`);
    }

    const result = await response.json();
    console.log("Success:", result);
    return result;
  } catch (error) {
    console.error("Error:", error);
  }
};

const startFunc = async () => {
  try {
    const TableClass = window.ks?.jsonToDom?.table?.class?.Table;
    if (!TableClass) {
      console.error("Table class not found on window.ks");
      return;
    };

    const raka = datapackage.resources.find(entry => entry?.name === config?.tableName);

    // Table 1: Data & options in constructor; type & container in render()
    const table1 = new TableClass({
      data: [],
      raka,
      options: {
        search: {
          showLabel: true,
          showHelper: true,
          showInput: true
        },
        options: {
          showButton: true,
          showEditButton: true,
          showDeleteButton: true
        },
        serial: true
      },
      actions: {
        onEdit: ({ id }) => {
          console.log("eeeeeeeeeeeeeee : ", id);
        },
        onDelete: async ({ id, table }) => {
          console.log("ddddddddddeeeee : ", id, table);
        },
        onSave: async ({ presentRowAsObject }) => {
          console.log("presentRowAsObject : ", presentRowAsObject);

          const payload = { ...presentRowAsObject };
          if (typeof payload.voucherDate === "string") {
            const match = payload.voucherDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
            if (match) {
              payload.voucherDate = `${match[3]}-${match[2]}-${match[1]}`;
            }
          }

          // Usage
          postData("/api/v1/vouchers", payload);


        }
      }
    });

    table1.render({
      targetContainerId: "table",
      type: "withFooter"
    });
  } catch (err) {
    console.error("Error rendering v10 tables:", err);
  };
};

export default startFunc;