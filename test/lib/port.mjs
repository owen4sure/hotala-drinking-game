// 跟系統要一個空的埠，兩份測試同時跑才不會互撞
import net from "node:net";
export const freePort = () => new Promise((ok, no) => {
  const s = net.createServer().once("error", no);
  s.listen(0, () => { const { port } = s.address(); s.close(() => ok(port)); });
});
