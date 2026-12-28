// nice node test/deep.mjs，題號從 1 起算。只檢查至少一端是深聊的組合。
import assert from "node:assert/strict";
import { BANK, DEEP, WHO, DO, LAW } from "../shared/content.js";
import { DEEP as tail } from "../shared/bank-talk.js";

const clean = s => s.normalize("NFKC").toLowerCase().replace(/【全場】|\{n\}|[\p{P}\p{S}\s]/gu, "");
function bigrams(s) {
  const chars = [...s];
  return new Set(chars.slice(1).map((c, i) => chars[i] + c));
}
const byText = new Map(), byKey = new Map(), postings = new Map(), near = [], bad = [];
function index(id, text, check = false) {
  const key = clean(text);
  if (!key || (!check && byKey.has(key))) return;
  const row = { id, text, size: 0 }, grams = bigrams(key), counts = new Map();
  row.size = grams.size;
  if (check) {
    if (byText.has(text)) bad.push(`完全相同 ${byText.get(text)} ${id} ${text}`);
    else if (byKey.has(key)) bad.push(`去標點相同 ${byKey.get(key)} ${id} ${text}`);
  }
  byText.set(text, id);
  byKey.set(key, id);
  for (const g of grams) {
    if (!postings.has(g)) postings.set(g, []);
    const list = postings.get(g);
    if (check) for (const other of list) counts.set(other, (counts.get(other) || 0) + 1);
    list.push(row);
  }
  for (const [other, common] of counts) {
    // 相異雙字組的餘弦相似度，跨杯、跨題庫使用同一門檻。
    const score = common / Math.sqrt(grams.size * other.size);
    if (score < .2) continue;
    const line = `${score.toFixed(4)} ${id} ${text} ｜ ${other.id} ${other.text}`;
    near.push({ score, line });
    if (score >= .55) bad.push(line);
  }
}
for (const [name, rows] of Object.entries({ ...BANK, WHO, DO, LAW })) {
  if (/^deep\d+$/.test(name)) continue;
  rows.forEach((q, i) => {
    const id = name.toUpperCase() + '#' + (i + 1);
    if (typeof q === "string") return index(id, q);
    q.forEach((part, j) => {
      if (typeof part === "string") index(id + "." + (j + 1), part);
    });
    if (["minor", "spy", "wave"].includes(name)) {
      index(id, q.join("還是"));
      index(id + "反向", [...q].reverse().join("還是"));
    }
  });
}
assert.equal(DEEP.length, 4);
DEEP.forEach((questions, cup) => {
  const old = [86, 86, 89, 89][cup];
  assert.ok(questions.length >= old + 60);
  assert.deepEqual(questions.slice(25), tail[cup]);
  const tags = questions.slice(0, old).flatMap((s, i) => s.startsWith("【全場】") ? [i + 1] : []);
  assert.deepEqual(tags, [[23,25,84,85,86],[22,84,85,86],[22,87,88,89],[25,87,88,89]][cup]);
  questions.forEach((s, i) => {
    const id = `第${cup + 1}杯#${i + 1}`;
    assert.ok([...s].length <= 40 && /^(?:【全場】)?[\p{Script=Han}「」，、：]+[？。]$/u.test(s), id + s);
    index(id, s, true);
  });
});
console.log("雙字組最接近的 40 對");
for (const x of near.sort((a, b) => b.score - a.score).slice(0, 40)) console.log(x.line);
assert.equal(bad.length, 0, bad.join("\n"));
