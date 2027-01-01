import fs from 'node:fs/promises';
import findViewJsons from "./findViewJsons.js";

async function processJsonFiles(dirPath) {
  // Reads all files and subdirectories recursively
  const entries = await fs.readdir(dirPath, {
    recursive: true,
    withFileTypes: true
  });

  for (const entry of entries) {
    findViewJsons(entry);
  }
}

const startFunc = (dirPath) => {
  processJsonFiles(dirPath);
};

export default startFunc;