// 菜單條上的小插圖。像蓋印章一樣只有一個顏色：a 是墨、b 是紙、l 是墨線、m 是紙線
import { html } from "../vendor/preact.js";
const L = {
  brawl: `<circle class="a" cx="19" cy="29" r="15"/><circle class="m" cx="19" cy="29" r="10.500"/><path class="l w" d="M30 18L43 5"/><path class="a" d="M37 25l2.500 5 5.500-1.500-3 5 4 4-6 .5-.5 6-4-4.500-5 3 1-6-5-2.500 5.500-2z"/>`,
  slide: `<path class="l" d="M3 39h42M4 30h12M9 22h6M2 14h9"/><path class="a" d="M17 10h27l-4 25H21z"/><path class="m" d="M24 16l2 13M32 16l-1 13"/><path class="a" d="M16 9q-1-6 6-5 4-6 10-1 7-3 9 1 6 0 4 5z"/>`,
  sumo: `<path class="a" d="M3 17l15-6 9 23-15 6zM45 17l-15-6-3 8 6 17 3 4z"/><path class="m" d="M10 21l5 13M16 19l5 13M35 20l-3 9"/><path class="l" d="M24 9V3M16 7l-3-4M32 7l3-4"/>`,
  splash: `<path class="a" d="M20 12C8 18 5 27 10 35c6 10 25 9 28-3 2-8-5-16-12-20l4-6-11-2z"/><path class="m" d="M19 12h8v3h-8z"/><path class="l" d="M15 27q0-4 5-7M4 17l4 3m30-5 4-5m-2 13 5-1M4 40l3-2"/>`,
  floor: `<path class="m" d="m5 19 16 7 15-7v12l-15 8-16-8z"/><path class="a" d="m5 19 7-8h17l7 8-8 8H13z"/><path class="l" d="m21 12-3 5 6 3-4 6m-7 2v6m15-6v6M39 4v7m5-4v8"/><path class="a" d="m32 36 8-5 6 7-7 6z"/>`,
  dodge: `<path class="l" d="M4 17h10M2 25h7M6 33h5"/><path class="a" d="M14 30 25 11q5-7 10 0l10 20q3 9-7 9H20q-10 0-6-10Z"/><path class="m" d="M24 28h11v12H24z"/><path class="l" d="m28 17 1-1m5 6 1-1m-11 2 1-1"/>`,
  race2: `<circle class="b" cx="12" cy="35" r="6"/><circle class="b" cx="38" cy="35" r="6"/><path class="a" d="M4 30q3-10 12-10h6l2 8h5l4-12-4-5h10l4 15q-9-2-13 8H19q-1-8-15-4Z"/><rect class="m" x="5" y="7" width="15" height="13" rx="2"/><path class="l" d="M5 12h15m-8 0v3m21 1h6M1 23h5"/>`,
  gun: `<path class="a" d="M6 17h27l3 4h6v7H28l-3 5h-6l1-5h-3l-4 12H6l4-13H6z"/><path class="m" d="M36 21h6v7h-6z"/><path class="l" d="M12 22h12M39 13l3-3M44 17h2M39 36l3 3"/>`,
  tank: `<rect class="a" x="3" y="28" width="39" height="14" rx="7"/><circle class="b" cx="11" cy="35" r="3.5"/><circle class="b" cx="22.5" cy="35" r="3.5"/><circle class="b" cx="34" cy="35" r="3.5"/><path class="a" d="M5 25l3-6h25l5 6zM10 19q0-10 10-10t10 10zM16 6h8v5h-8zM26 14l14-8 3 6-15 7z"/><path class="l w" d="M39 5l5 8"/><path class="m" d="M14 16q1-3 5-3"/>`,
  seat: `<path class="a" d="M12 13h24l3 11H9z"/><path class="m" d="M13 24l-3 18M35 24l3 18M19 24l-1 12M29 24l1 12"/><path class="l" d="M21 18h6M12 34h24"/>`,
  tag: `<path class="m" d="M24 14v28"/><path class="a" d="M12 17l9 3-3 9-9-3zM36 17l-9 3 3 9 9-3zM12 31l9 3-3 9-9-3zM36 31l-9 3 3 9 9-3z"/><path class="l" d="M24 14c0-6 5-5 6-9M33 3l3-1M34 8l4 1M28 2l-1-1"/>`,
  snake: `<path class="l x" d="M6 38c6 7 12 3 11-4s4-12 10-8 9 1 8-6"/><circle class="a" cx="36" cy="14" r="9.500"/><circle class="b" cx="33" cy="12" r="2.600"/><circle class="b" cx="40" cy="12" r="2.600"/>`,
  run: `<circle class="a" cx="27" cy="8.500" r="6"/><path class="l w" d="M25 18l-5 13 9 5-2 10M20 31l-7 5-7-3M24 20l9 6 6-5M23 19l-9 4-2 7"/><path class="a" d="M38 21l3-10h3l-1 10z"/>`,
  rush: `<path class="a" d="M27 3L11 26h11l-3 19 18-25H26z"/><path class="l" d="M3 13h9M1 22h6M4 34h9M36 9h9M40 32h7M37 41h6"/>`,
  roach: `<ellipse class="a" cx="24" cy="29" rx="10.500" ry="15"/><circle class="a" cx="24" cy="12" r="6"/><path class="m" d="M24 18v24M17 25q7 4 14 0"/><path class="l" d="M21 7Q17 1 11 3M27 7q4-6 10-4M14 23l-9-4M34 23l9-4M13 31H4M35 31h9M15 38l-8 6M33 38l8 6"/>`,
  catch: `<path class="a" d="M3 31h42q-3 13-14 13H17Q6 44 3 31z"/><path class="m" d="M10 36h20"/><path class="a" d="M9 21Q14 7 27 5q2 11-12 17-4 2-6-1zM28 25q1-10 11-15 5 9-5 16-4 2-6-1z"/><circle class="b" cx="15.500" cy="17" r="2.300"/><circle class="b" cx="21" cy="11.500" r="2.300"/><circle class="b" cx="34" cy="19.500" r="2.200"/>`,
  bang: `<path class="a" d="M5 25h30q-2 17-11 17h-8Q7 42 5 25z"/><path class="m" d="M10 31h20"/><path class="a" d="M43 5l3 3-20 15-2-2zM45 20l1 4-19 4-1-3z"/><path class="l" d="M8 18l-4-4M17 15l-2-6"/>`,
  stack: `<path class="a" d="M6 34h36v11H6zM9 21h32v11H9zM7 8h32v11H7z"/><path class="m" d="M10 13.500h26M12 26.500h26M9 39.500h30"/><path class="l" d="M18 5q-3-2 0-4M28 5q-3-2 0-4"/>`,
  tray: `<ellipse class="a" cx="24" cy="35" rx="22" ry="8"/><ellipse class="m" cx="24" cy="33" rx="18" ry="5"/><path class="a" d="M13 14q-2-7 5-7 5-7 10 0 7-1 5 7l-2 18H15z"/><path class="l" d="M32 15h4q8 0 4 10l-8 2"/><path class="m" d="M15 13h15M19 18l1 10M26 18l-1 10"/>`,
  order: `<rect class="a" x="6" y="6" width="31" height="39" rx="4"/><rect class="a" x="14" y="2" width="15" height="8" rx="3"/><path class="m" d="M14 9h15M11 18l3 3 4-5M22 19h8M11 28l3 3 4-5M22 29h5M11 38h10"/><path class="a" stroke="var(--dp)" stroke-width="2" d="M26 42l2-10 13-18 6 5-14 18z"/>`,
  react: `<path class="a" d="M12 18h20v26H12z"/><path class="l" d="M32 23h4q5 0 5 6t-5 6h-4"/><path class="m" d="M18 25v13M25 25v13"/><path class="a" d="M10 20q-3-8 5-8 3-6 9-3 8-2 9 5 4 6-3 6z"/><path class="l" d="M6 8L3 4M22 4V0M38 9l4-4"/>`,
  haunt: `<path class="m" d="M24 4q14 0 14 17v21l-5-4-4.500 5-4.500-5-4.500 5-4.500-5-5 4V21Q10 4 24 4z"/><circle class="h" cx="19" cy="20" r="2.600"/><circle class="h" cx="29" cy="20" r="2.600"/><path class="l" d="M20 29q4-4 8 0"/>`,
  raid: `<path class="a" d="M12 14q12-5 24 0 8 13 0 28-12 4-24 0-8-15 0-28z"/><path class="a" d="M12 13L5 3l9 4zM36 13l7-10-9 4z"/><path class="m" d="M8 20q16 5 32 0M9 37q15 5 30 0M18 34q6-5 12 0"/><circle class="b" cx="18" cy="27" r="3"/><circle class="b" cx="30" cy="27" r="3"/>`,
  shout: `<path class="m" d="M5 19h8l15-10v30L13 29H5z"/><path class="m" d="M11 30l3 11h6l-3-10"/><path class="l" d="M34 17q5 7 0 14M39 11q9 13 0 26"/>`,
  tug: `<path class="l x" d="M2 24h44"/><path class="m" d="M7 20l5 8M15 20l5 8M29 20l5 8M37 20l5 8"/><path class="a" d="M21 12h6v32l-3-4-3 4z"/><path class="l" d="M12 11L5 11M8 7l-4 4 4 4M36 11h7M40 7l4 4-4 4"/>`,
  timer: `<circle class="a" cx="24" cy="28" r="17"/><path class="a" d="M20 3h8v8h-8z"/><path class="l w" d="M37 13l4-4"/><circle class="b" cx="24" cy="28" r="12"/><path class="l" d="M24 28V20M24 28l6 4"/><path class="l" d="M24 17v1M35 28h-1M24 39v-1M13 28h1"/>`,
  liar: `<path class="a" d="M7 5h22l5 27H2z"/><path class="m" d="M7 25h23M9 12h18"/><rect class="a" x="25" y="27" width="19" height="19" rx="4" stroke="var(--dp)" stroke-width="2.500"/><circle class="b" cx="30" cy="32" r="2"/><circle class="b" cx="34.500" cy="36.500" r="2"/><circle class="b" cx="39" cy="41" r="2"/>`,
  bowl: `<path class="a" d="M2 23h44q-1 21-16 21H18Q3 44 2 23z"/><path class="m" d="M8 31q16 6 32 0"/><rect class="a" x="8" y="6" width="14" height="14" rx="3" transform="rotate(-14 15 13)"/><rect class="a" x="26" y="5" width="14" height="14" rx="3" transform="rotate(16 33 12)"/><circle class="b" cx="15" cy="13" r="2.600"/><circle class="b" cx="30.500" cy="9" r="1.700"/><circle class="b" cx="35.500" cy="15" r="1.700"/>`,
  gate: `<rect class="a" x="2" y="9" width="13" height="30" rx="2.500"/><rect class="a" x="33" y="9" width="13" height="30" rx="2.500"/><path class="m" d="M8.500 18v12M36 20h7M36 28h7"/><path class="l w" d="M24 44V12M18 19l6-8 6 8"/>`,
  nine: `<rect class="a" x="3" y="13" width="19" height="28" rx="3"/><rect class="a" x="26" y="13" width="19" height="28" rx="3"/><path class="l" d="M6 8h13M29 8h13"/><path class="m" d="M12.500 34V21M8 26l4.500-5 4.500 5M35.500 20v13M31 28l4.500 5 4.500-5"/>`,
  spy: `<path class="a" d="M13 19q0-14 5-15 6 4 12 0 5 1 5 15z"/><path class="a" d="M2 19h44v5H2z"/><circle class="a" cx="14" cy="34" r="8.500"/><circle class="a" cx="34" cy="34" r="8.500"/><path class="l" d="M21 32q3-3 6 0"/><path class="m" d="M10 32l4-3M30 32l4-3"/>`,
  wave: `<path class="a" d="M2 37a22 22 0 0 1 44 0z"/><path class="m" d="M10 32l4 2M15 23l3 4M24 19v5M38 32l-4 2"/><path class="m w" d="M24 35l9-13"/><circle class="b" cx="24" cy="35" r="3.500"/><path class="l" d="M5 43h38"/>`,
  bottle: `<path class="a" d="M20 2h8v10q6 4 6 12v18q0 4-4 4H18q-4 0-4-4V24q0-8 6-12z"/><path class="m" d="M20 7h8"/><rect class="b" x="17.500" y="25" width="13" height="12" rx="1.500"/><path class="l" d="M7 16q-6 10 1 20M41 36q6-10-1-20M4 32l4 5 5-4M44 20l-4-5-5 4"/>`,
  bomb: `<circle class="a" cx="21" cy="30" r="16"/><path class="a" d="M26 9l10 6-4 7-10-6z"/><path class="l" d="M33 12q3-8 9-5"/><path class="m" d="M11 29q1-8 8-9"/><path class="l" d="M42 12v4M46 8h2M44 3l2-2M37 3l-1-2"/>`,
  mine: `<path class="a" d="M14 20h20v25H14zM17 14h14v6H17z"/><path class="m" d="M14 28h20M14 38h20"/><path class="l" d="M24 11V2M18 11l-5-8M30 11l5-8M13 14L4 9M35 14l9-5"/><circle class="a" cx="6" cy="20" r="2"/><circle class="a" cx="42" cy="20" r="2"/>`,
  king: `<path class="a" d="M4 13l10 9L24 5l10 17 10-9-4 24H8z"/><path class="a" d="M8 40h32v5H8z"/><circle class="b" cx="24" cy="28" r="3.500"/><circle class="b" cx="14.500" cy="30" r="2.300"/><circle class="b" cx="33.500" cy="30" r="2.300"/>`,
  shrimp: `<path class="a" d="M40 12Q22 1 10 14T14 40q6 5 13 3l-3-6q-8 1-10-6 0-9 9-10l19 1q3-5-2-10z"/><path class="m" d="M22 8l1 13M13 13l7 9M7 25l9 3M11 37l6-5"/><circle class="b" cx="34" cy="15" r="2"/><path class="l" d="M41 12q5-3 4-9M42 18l5 5M27 22l-2 7M33 23l0 7"/><path class="a" d="M26 41l9-3 0 9z"/>`,
  draw: `<path class="a" d="M33 3l11 11-20 20-11-11z"/><path class="a" d="M11 26l11 11-9 3-5-5z"/><path class="m" d="M28 8l11 11"/><path class="l" d="M4 44q8-5 13 0t13 0 12-1"/>`,
  fib: `<path class="a" d="M8 6h22q10 0 10 10v3l5 5-5 3q0 9-9 9h-2v8H12V34Q4 30 4 18 4 9 8 6z"/><circle class="b" cx="30" cy="17" r="2.500"/><path class="m" d="M27 27h13M12 13q3-4 8-3"/>`,
  sneak: `<path class="a" d="M18 3h12v10q7 5 7 13v16q0 3-3 3H14q-3 0-3-3V26q0-8 7-13z"/><path class="b" d="M8 24q16-6 32 0v8q-8 3-13-2h-6q-5 5-13 2z"/><circle class="a" cx="17.500" cy="27.500" r="2.300"/><circle class="a" cx="30.500" cy="27.500" r="2.300"/>`,
  far: `<path class="a" d="M3 30h42v12H3z"/><path class="m" d="M10 30v5M17 30v7M24 30v5M31 30v7M38 30v5"/><path class="a" d="M17 26l-6-9a7 7 0 1 1 12 0z"/><path class="l" d="M30 10h13M38 5l5 5-5 5"/>`,
  stroke: `<path class="a" d="M5 5h38v30H5z"/><path class="m" d="M12 26q4-14 9-8t5 6"/><path class="l" d="M26 24q4-12 10-9"/><circle class="a" cx="14" cy="42" r="3.5"/><circle class="a" cx="24" cy="42" r="3.5"/><circle class="m" cx="34" cy="42" r="3.5"/>`,
  chain: `<path class="a" d="M3 4h20v15H12l-5 5v-5H3z"/><path class="a" d="M25 27h20v17H25z"/><path class="m" d="M8 9h10M8 14h6M29 40l5-7 4 4 3-3"/><path class="l" d="M29 9q10 0 10 12M35 17l4 5 5-4M19 40q-10 0-10-9M5 34l4-5 5 4"/>`,
  cipher: `<path class="a" d="M4 5h40v38H4z"/><path class="m" d="M4 18h40M4 30h40M17 5v38M31 5v38"/><circle class="b" cx="24" cy="24" r="4"/><circle class="b" cx="10.500" cy="11.500" r="3"/><circle class="b" cx="37.500" cy="36.500" r="3"/>`,
  brow: `<path class="a" d="M24 14c9 0 14 6 14 14s-5 17-14 17-14-9-14-17 5-14 14-14z"/><rect class="m" x="6" y="5" width="36" height="17" rx="3"/><path class="l" d="M20 10q4-4 7-1t-3 5v2M24 19v.1"/><circle class="h" cx="18.500" cy="30" r="2"/><circle class="h" cx="29.500" cy="30" r="2"/><path class="l" d="M19 37q5 4 10 0"/>`,
  quip: `<path class="a" d="M3 5h30v21H18l-8 8v-8H3z"/><path class="a" d="M37 15h8v20h-5v7l-7-7H20v-5h17z"/><path class="m" d="M9 12h18M9 19h11"/>`,
  deep: `<path class="a" d="M34 3A16 16 0 1 0 45 26 14 14 0 0 1 34 3z"/><path class="a" d="M3 30h20v9q0 6-6 6H9q-6 0-6-6z" stroke="var(--dp)" stroke-width="2.500"/><path class="l" d="M9 25q-3-3 0-6M16 25q-3-3 0-6"/><circle class="a" cx="9" cy="8" r="2"/>`,
  know: `<path class="a" d="M24 43Q3 29 4 16 6 5 16 6q6 1 8 7 2-6 8-7 10-1 12 10 1 13-20 27z"/><path class="m w" d="M15 23l7 7 12-13"/>`,
  sign: `<path class="l" d="M14 3v8M34 3v8"/><rect class="a" x="3" y="10" width="42" height="30" rx="4"/><path class="m" d="M9 16h30v18H9z" fill="none"/><path class="m" d="M14 29l4-7 4 7M27 22h8M27 28h6"/>`,
  sheep: `<path class="a" d="M5 33a19 19 0 0 1 38 0z"/><path class="m" d="M2 34h44v5H2z"/><circle class="b" cx="24" cy="11" r="3.500"/><path class="m w" d="M12 28q2-7 8-9"/>`,
  soup: `<path class="a" d="M3 21h42c0 9-5 16-12 19v4H15v-4C8 37 3 30 3 21z"/><g class="m"><ellipse cx="24" cy="30" rx="7" ry="5.200"/><circle cx="33.500" cy="28.500" r="2.300"/><path d="M18 34l-4 3M29 34l3 3M18 26l-3-2.500M28.500 26l2.500-3" fill="none" stroke-width="2.600" stroke-linecap="round"/></g><path class="l" d="M16 15c-3-3 2-5 0-9M24 15c-3-3 2-5 0-9M32 15c-3-3 2-5 0-9"/>`,
  gossip: `<path class="a" d="M4 6h26v18H15l-7 7v-7H4z"/><path class="m" d="M10 12h14M10 18h8"/><path class="b" d="M20 28h24v17H20z"/><circle class="a" cx="32" cy="34.500" r="3"/><path class="l" d="M32 37v4"/>`,
  letter: `<rect class="a" x="3" y="9" width="42" height="31" rx="3"/><path class="m" d="M4 12l20 16 20-16"/><circle class="a" cx="24" cy="29" r="7" stroke="var(--dp)" stroke-width="2.500"/><path class="m" d="M21 29h6"/>`,
  likely: `<path class="a" d="M3 19h15l1-3q2-4 6-3h19q4 1 4 4t-4 4H31q4 1 3 5-1 3-3 3 2 5-3 6 1 5-5 5H12l-4-3H3z"/><path class="m" d="M31 21H24M31 29h-6M28 35h-4"/>`,
  never: `<path class="a" d="M14 45V34Q7 27 4 22q-1-5 4-4l6 6V9q0-4 3-4t3 4V6q0-4 3-4t3 4v3q0-4 3-4t3 4v5q0-3 3-3t3 3v16q0 8-5 12v3z"/><path class="m w" d="M20 25l10 10M30 25L20 35"/>`,
  minor: `<path class="l" d="M24 4v40"/><circle class="a" cx="11" cy="24" r="6.500"/><circle class="a" cx="36" cy="10" r="6"/><circle class="a" cx="36" cy="24" r="6"/><circle class="a" cx="36" cy="38" r="6"/>`,
};
export const Mark = ({ k }) => html`<svg class="mk" viewBox="0 0 48 48" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: L[k] || "" }}/>`;
export const MARKS = Object.keys(L);

// 沿用菜單的圖樣，掛在桌邊燈籠之間
export function hanging(k) {
  if (!L[k]) return "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 174" stroke-linecap="round" stroke-linejoin="round" fill="none">
  <style>.a{fill:#a42317}.b{fill:#fff0cc}.l,.m{stroke:#a42317;stroke-width:3}.m{stroke:#fff0cc}.w{stroke-width:4}.x{stroke-width:8}</style>
  <defs><g id="lamp" stroke="#ffce70" stroke-width="2">
  <path d="M0 0v29m0 56v19m-4-9v9m8-9v9M-9 29H9M-9 85H9"/>
  <rect x="-21" y="33" width="42" height="48" rx="18" fill="#cd3721"/>
  <path d="M-5 34q-14 24 0 46M5 34q14 24 0 46M-20 51h40m0 12h-40"/></g></defs>
  <path stroke="#df9451" stroke-width="2" d="M5 9q155 52 310 0M32 137h41m174 0h41M61 146h21m156 0h21"/>
  <use href="#lamp" x="43" y="20"/><use href="#lamp" x="277" y="20"/>
  <circle cx="160" cy="92" r="74" fill="#ad2b19" stroke="#ffca57" stroke-width="3"/>
  <circle cx="160" cy="92" r="65" fill="#fff0cc"/>
  <g transform="translate(112 44) scale(2)">${L[k]}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
