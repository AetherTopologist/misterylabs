import { mkdirSync, writeFileSync } from "node:fs";
import { runSurvey, toCsv } from "../src/instruments/flat-moon/doe";
const file = await runSurvey((done, total, label) => console.log(`${done}/${total} ${label}`));
mkdirSync("public/flat-moon", { recursive: true });
writeFileSync("public/flat-moon/doe-lunar-distance.json", JSON.stringify(file, null, 2));
writeFileSync("public/flat-moon/doe-lunar-distance.csv", toCsv(file));
console.log(`rows ${file.rows.length} accepted ${file.rows.filter((row) => row.accepted).length}`);
