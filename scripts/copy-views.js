// Copia as views EJS para dist/, já que o tsc só compila .ts
const fs = require("fs");
const path = require("path");
fs.cpSync(path.join(__dirname, "..", "src", "views"), path.join(__dirname, "..", "dist", "views"), { recursive: true });
