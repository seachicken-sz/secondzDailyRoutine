#!/usr/bin/env node
// Usage:
// node scripts/enrich-radio-onair-message-urls.mjs master.json [input.json] [output.json]
// master.json: radio_message_master の A:H を読み取った二次元配列、または { "values": [...] }。
// Sheet は非公開のまま。取得済みの rows を渡すだけで、書き込み前に全オンエア実績を照合する。
// 送付先未登録・不明・空欄の場合は messageUrl: ""。本文の他項目や並び順は変更しない。
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const normalName = value => String(value ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
const normalSid = value => String(value ?? "").trim().toUpperCase();
const matchKey = (sid, name) => normalSid(sid) + "\u0000" + normalName(name);

function readSid(radikoUrl) {
  try {
    const url = new URL(radikoUrl);
    return url.protocol === "https:" && url.hostname === "radiko.jp" ? normalSid(url.searchParams.get("sid")) : "";
  } catch {
    return "";
  }
}

function validMessageUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol === "https:" && url.hostname && !url.username && !url.password) return raw;
    if (url.protocol === "mailto:" && /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(url.pathname)) return raw;
  } catch {}
  throw new Error("Invalid message_url: " + raw);
}

export function enrichRadioOnair(items, master) {
  const rows = Array.isArray(master) ? master : master?.values;
  if (!Array.isArray(rows) || !rows.length || !Array.isArray(items)) throw new Error("Invalid on-air data or master");
  const headers = rows[0].map(v => String(v).trim());
  const columns = Object.fromEntries(["radiko_sid", "program_name", "program_aliases", "message_url"].map(h => {
    const col = headers.indexOf(h);
    if (col < 0) throw new Error("Missing master column: " + h);
    return [h, col];
  }));
  const map = new Map();
  for (const row of rows.slice(1)) {
    const sid = normalSid(row[columns.radiko_sid]);
    const name = String(row[columns.program_name] ?? "").trim();
    const rawUrl = String(row[columns.message_url] ?? "").trim();
    if (!sid && !name && !rawUrl) continue;
    if (!sid || !name) throw new Error("Master row requires radiko_sid and program_name");
    const messageUrl = validMessageUrl(rawUrl);
    const names = [name, ...String(row[columns.program_aliases] ?? "").split(/\r?\n/)];
    for (const key of new Set(names.filter(n => n.trim()).map(n => matchKey(sid, n)))) {
      if (map.has(key)) throw new Error("Duplicate program in radio_message_master: " + sid + " / " + name);
      map.set(key, messageUrl);
    }
  }
  const unregistered = new Set();
  const empty = new Set();
  let matched = 0;
  const enriched = items.map(item => {
    const sid = readSid(item.radikoUrl);
    const key = matchKey(sid, item.programName);
    const url = map.get(key) ?? "";
    const label = (sid || item.stationName || "(unknown station)") + " / " + (item.programName || "(unknown program)");
    if (!map.has(key)) unregistered.add(label);
    else if (!url) empty.add(label);
    else matched++;
    return { ...item, messageUrl: url };
  });
  return { items: enriched, matched, unregistered: [...unregistered], empty: [...empty] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [masterPath, inputPath = "data/radioOnairJson.json", outputPath = inputPath] = process.argv.slice(2);
  if (!masterPath) throw new Error("Usage: node scripts/enrich-radio-onair-message-urls.mjs master.json [input.json] [output.json]");
  const master = JSON.parse(readFileSync(masterPath, "utf8"));
  const input = JSON.parse(readFileSync(inputPath, "utf8"));
  const result = enrichRadioOnair(input, master);
  writeFileSync(outputPath, JSON.stringify(result.items, null, 2) + "\n");
  console.log(JSON.stringify({ total: result.items.length, matched: result.matched, unregistered: result.unregistered, empty: result.empty }, null, 2));
}

