import bindings from "./bindings.json" with { type: "json" };
import actions from "./actions.js";
import { bindEvents } from "https://keshavsoft.github.io/dom-primitive-bindings/dist/min.js";

const start = async () => {
  try {
    bindEvents("headerId", bindings, actions);
  } catch (err) {
    console.error("Error rendering v10 tables:", err);
  };
};

start().then();
