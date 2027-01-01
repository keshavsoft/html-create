import show from "./show.js";

export const actions = {
  showRowshowFuncDetails: (event, matchElement) => {
    const localTarget = event.target;

    console.log("event, matchElement : ", event, localTarget);
    show().then();
  }
};

export default actions;