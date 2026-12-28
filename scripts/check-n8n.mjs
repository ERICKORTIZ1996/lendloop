import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const workflowsDir = path.resolve("n8n/workflows");
const secretPatterns = [
  /sk_live_[A-Za-z0-9]+/,
  /sk_test_[A-Za-z0-9]{8,}/,
  /pk_live_[A-Za-z0-9]+/,
  /pk_test_[A-Za-z0-9]{8,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /N8N_ENCRYPTION_KEY"\s*:\s*"[^"$][^"]+"/,
  /N8N_WEBHOOK_SECRET"\s*:\s*"[^"$][^"]+"/,
];

const files = (await readdir(workflowsDir)).filter((file) => file.endsWith(".json"));
if (files.length !== 3) {
  throw new Error(`Expected 3 workflow JSON files, found ${files.length}.`);
}

for (const file of files) {
  const fullPath = path.join(workflowsDir, file);
  const raw = await readFile(fullPath, "utf8");
  const parsed = JSON.parse(raw);

  if (!parsed.name || !Array.isArray(parsed.nodes) || typeof parsed.connections !== "object") {
    throw new Error(`${file} is missing required n8n workflow keys.`);
  }

  for (const pattern of secretPatterns) {
    if (pattern.test(raw)) {
      throw new Error(`${file} appears to contain a hardcoded secret.`);
    }
  }

  if (/replace_with_|pk_test_replace_me|sk_test_replace_me/.test(raw)) {
    throw new Error(`${file} contains placeholder secrets that belong in .env.example only.`);
  }
}

console.log(`Validated ${files.length} n8n workflow files.`);
