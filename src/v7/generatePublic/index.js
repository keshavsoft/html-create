import { cp } from "node:fs/promises";
import afterCopy from "./afterCopy.js";

const startFunc = async ({
  sourceDir,
  destination
} = {}) => {
  await cp(sourceDir, destination, { recursive: true });

  await afterCopy(destination);

  return {
    created: [name],
    skipped: []
  };
}

export default startFunc;