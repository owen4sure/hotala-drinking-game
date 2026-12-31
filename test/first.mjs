import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { GAMES, CATS, has } from "../shared/games.js";
import { Table, freshState, sides, available, NOBOT } from "../shared/engine.js";

function table(n = 3) {
  const t = new Table(freshState("room"));
  const add = (i, name = "朋友" + i) => t.addPlayer("p" + i, name, [0, 0]);
  const view = (i = 0) => t.viewFor("p" + i);
  const act = (i, a, x) => t.act("p" + i, a, x, view(i).g?.r);
  for (let i = 0; i < n; i++) add(i);
  return { t, add, act, view };
}

function round() {
  const room = table(), { act, view } = room;
  assert.equal(view(1).host, "p0");
  assert(!act(1, "lob", "never"));
  act(1, "wish", "never");
  assert.equal(view().wish.p1, "never");
  assert.equal(view().lob, null);
  act(1, "wish", null);
  assert.equal(view().wish.p1, undefined);
  act(0, "lob", "never");
  assert.equal(view(1).lob, "never");
  assert(!act(1, "start"));
  act(0, "start");
  act(1, "vote", 1);
  assert.equal(view(1).g.v.p1, 1);
  for (const id of ["p0", "p2", "tv"]) {
    const g = room.t.viewFor(id).g;
    assert.equal(g.my, undefined);
    assert.equal(g.a, undefined);
    assert.equal(g.ct, undefined);
  }
  for (const i of [0, 2]) act(i, "vote", 0);
  assert.equal(view().g.ph, "end");
  assert.equal(view().cnt.never, 1);
  return room;
}

{
  const { t, add, view } = table(12);
  assert.equal(add(12), null);
  t.drop("p5", false, true);
  assert(add(12, "朋友1"));
  const seats = view().players.filter(p => p.on);
  assert.equal(seats.length, 12);
  assert.equal(new Set(seats.map(p => p.name)).size, 12);
}
{
  const { act, view, t, add } = round();
  act(1, "dry", 1);
  add(3, "朋友1");
  assert(!act(0, "same", ["p1", "p3"]));
  t.lost("p1");
  assert(!act(3, "same", ["p1", "p3"]));
  assert(act(0, "same", ["p1", "p3"]));
  const seat = view(3).players.find(p => p.id === "p3");
  assert.equal(seat.name, "朋友1");
  assert.equal(seat.rounds, 1);
  assert.equal(seat.dry, true);
  assert(!act(0, "same", ["p1", "p3"]));
  t.drop("p0", false, true);
  assert.equal(view(3).host, "p2");
  add(0);
  assert(!act(0, "bill"));
  assert(act(2, "bill"));
  assert(view(3).rcp.id);
  assert(!act(3, "fresh"));
  assert(act(2, "fresh"));
  assert.equal(view().rcp, null);
  assert.deepEqual(view().cnt, {});
  assert(view().players.every(p => !p.rounds && !p.sips));
}
for (const force of [false, true]) {
  const { t, view, act } = round(), end = view().g.since;
  let elapsed = 2000;
  t.now = () => end + elapsed;
  act(0, "next");
  act(1, "next");
  assert(!act(1, "next"));
  assert.equal(view(2).g.ph, "end");
  if (force) {
    elapsed = 14999;
    assert(!act(0, "next", "all"));
    elapsed = 15000;
    assert(!act(1, "next", "all"));
    assert(act(0, "next", "all"));
  } else assert(act(2, "next"));
  assert.equal(view(1).g.ph, "pick");
}
{
  const { act, view, t } = table();
  assert(!act(1, "cup", ["new"]));
  act(0, "cup", ["new"]);
  for (const i of [0, 1, 2]) act(0, "side", ["p" + i, i % 2]);
  act(0, "cup", ["ready"]);
  assert.equal(view(2).cup.mode, "team");
  t.drop("p1", false, true);
  assert(!act(0, "cup", ["go"]));
  act(0, "cup", ["set"]);
  act(0, "side", ["p2", 1]);
  act(0, "cup", ["ready"]);
  assert.equal(view().cup.mode, "duel");
  assert.deepEqual(sides(view()), [["p0"], ["p2"]]);
  act(0, "cup", ["go"]);
  assert.equal(view(2).cup.ph, "play");
  assert.deepEqual(view().only, ["p0", "p2"]);
}
console.log("入座、建議、保密、換機、交接、準備、團隊補位與結帳 PASS");

// 跟 journey 一樣，直接驗證瀏覽器用的桌號與選款邏輯。
{
  const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  const section = (start, end) => app.slice(app.indexOf(start), app.indexOf(end, app.indexOf(start)));
  const { tableCode, shortlist } = vm.runInNewContext(
    section("function tableCode", "function CodeEntry") + section("const catOf =", "\n") +
    section("const whyNot =", "const plays =") + "({ tableCode, shortlist })", { GAMES, CATS, has, available, NOBOT });
  for (const input of ["ａｂＣＤ", " ab-cd ", "https://example.invalid/?openExternalBrowser=1#abcd"]) {
    assert.equal(tableCode(input), "ABCD");
  }
  for (const input of ["ABCDX", "A1BC", "https://example.invalid/#fan/ABCD"]) {
    assert.doesNotMatch(tableCode(input), /^[A-Z]{4}$/);
  }
  const c = { S: table(4).view(), sess: { mode: "room" } };
  assert.deepEqual([...shortlist(c, 0, "", 0, " 臥 底 ")], ["spy"]);
  assert.equal(shortlist(c, 1, "", 0, "臥底").length, 0);
  assert.equal(shortlist(c, 0, "", 2, "臥底").length, 0);
  assert.equal(shortlist(c, 0, "", 0, "不存在的遊戲").length, 0);
  for (const k of ["shout","wave","cipher"]) assert(!shortlist(c, 0, "", -1, GAMES[k].n).includes(k));
  assert.equal(shortlist(c, 0, "", -1, "").length, Object.keys(GAMES).length);
}
console.log("桌號、入座連結、關鍵字與複合篩選 PASS");

{
  const { act, add, view } = table(4);
  act(0, "lob", "spy");
  act(0, "start");
  add(4);
  assert(view(0).g.word);
  const late = view(4).g;
  assert(!late.ids.includes("p4"));
  for (const key of ["word", "w", "spy"]) assert.equal(late[key], undefined);
}
console.log("臥底中途入座不發詞 PASS");
