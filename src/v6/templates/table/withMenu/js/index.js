import datapackage from "../../datapackage.json" with { type: "json" };
import bindings from "./bindings.json" with { type: "json" };
import actions from "./actions.js";
import { bindEvents } from "https://keshavsoft.github.io/dom-primitive-bindings/dist/min.js";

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

const start = async () => {
  try {
    bindEvents("headerId", bindings, actions);
  } catch (err) {
    console.error("Error rendering v10 tables:", err);
  };
};

start().then();
