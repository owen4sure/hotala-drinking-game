// 賽後稱號：每個人最多一個，先給最搶眼的。數字都是這一場真的發生過的事
const top = (r, k, lo = 1) => { const m = Math.max(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return m >= lo && w.length === 1 ? w[0] : null; };
const low = (r, k) => { const m = Math.min(...r.map(x => x[k] || 0)); const w = r.filter(x => (x[k] || 0) === m); return r.length > 2 && w.length === 1 ? w[0] : null; };
const only = (r, f) => { const w = r.filter(f); return w.length === 1 ? w[0] : null; };
const LIST = {
  brawl: [
    [r => top(r, "bst", 3), "停不下來", x => `連續放倒 ${x.bst} 次沒躺下`],
    [r => top(r, "ko", 2), "全場通緝", x => `放倒 ${x.ko} 次`],
    [r => only(r, x => !x.out), "站到最後", () => "整場一次都沒躺"],
    [r => top(r, "it", 2), "吃好吃滿", x => `搶到 ${x.it} 個道具`],
    [r => top(r, "dmg", 100), "火力最猛", x => `打掉 ${x.dmg} 點血`],
    [r => top(r, "out", 3), "地板常客", x => `躺了 ${x.out} 次`],
    [r => low(r, "dmg"), "來交朋友的", x => `只打掉 ${x.dmg || 0} 點血`],
  ],
  tag: [
    [r => top(r, "near", 1), "千鈞一髮", x => `爆炸前一秒丟出去 ${x.near} 次`],
    [r => top(r, "pass", 2), "甩鍋大師", x => `丟出去 ${x.pass} 次`],
    [r => top(r, "scare", 1), "最兇的鬼", x => `嚇到 ${x.scare} 個人`],
    [r => only(r, x => !x.time), "沒碰過鞭炮", () => "整場都沒被丟到"],
    [r => top(r, "time", 5), "抱著不放", x => `總共拿了 ${Math.round(x.time)} 秒`],
    [r => low(r, "time"), "溜得最快", x => `只拿了 ${Math.round(x.time)} 秒`],
  ],
  sumo: [
    [r => top(r, "ko", 2), "清桌高手", x => `撞下 ${x.ko} 個人`],
    [r => top(r, "self", 2), "自己跳下去", x => `沒人推，自己掉了 ${x.self} 次`],
    [r => only(r, x => !x.out), "釘在桌上", () => "整場一次都沒掉"],
    [r => top(r, "bigs", 2), "大杯收藏家", x => `喝到 ${x.bigs} 個大杯`],
    [r => top(r, "out", 3), "地心引力", x => `掉下桌 ${x.out} 次`],
    [r => top(r, "hits", 8), "到處碰杯", x => `碰了 ${x.hits} 下`],
    [r => low(r, "hits"), "桌邊觀光客", x => `只碰了 ${x.hits || 0} 下`],
  ],
};
export function titles(kind, rows) { const o = {}; if (rows.length < 2) return o; for (const [f, t, d] of LIST[kind] || []) { const x = f(rows); if (x && !o[x.id]) o[x.id] = [t, d(x)]; } return o; }
