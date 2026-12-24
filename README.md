# 呼乾啦 HOTALA

三十款酒桌遊戲。一人一支手機，用四個字母的桌號就能坐同一桌，免下載、免註冊。

**開始玩：https://owen4sure.github.io/hotala-drinking-game/**

![呼乾啦](icons/og.png)

## 玩法

| 模式 | 說明 |
| --- | --- |
| 開一桌 | 朋友掃碼或輸入桌號入座，最多 12 人，斷線會自動回到座位 |
| 跟電腦練 | 一個人先熟悉規則，也能離線玩 |
| 一支手機輪流玩 | 輪到誰就把手機交給誰，祕密資訊會先遮住 |

- **比手腳**：熱炒大亂鬥、酒蟲大戰、醉步回家、打蟑螂、接毛豆、疊蒸籠、搶杯、拔河、憋八秒
- **拚輸贏、炒氣氛、聊真心**：吹牛骰、誰是臥底、酒後畫家、地雷啤酒、國王牌、賽蝦、深聊到打烊等 21 款

題庫共 2,700 多題。每支手機會記住玩過哪些題目，換局、換桌、隔天再玩都先抽沒玩過的，整份抽完才會重複。

玩完按「結帳」會印出當晚的收據，可以分享連結；個人戰績、常同桌的朋友、自訂題庫都存在資料庫。

## 架構

```
index.html, js/, css/   畫面（GitHub Pages，沒有建置步驟）
shared/                 規則引擎，伺服器和瀏覽器跑同一份
worker/                 Cloudflare Worker：每桌一個 Durable Object，戰績存 D1
vendor/                 three.js、preact、htm、qrcode-generator
test/                   規則模擬與角色平衡
```

伺服器決定所有結果，別人的骰子、身分、答案不會送到你的手機。大亂鬥和酒蟲由伺服器每秒計算 30 次，手機端先行預測自己的移動。

## 開發

```bash
python3 -m http.server 8000   # 開 http://localhost:8000
npm test                      # 三十款遊戲的規則模擬
npm run balance               # 四個角色的勝率
npx wrangler deploy           # 部署伺服器
```

未滿十八歲請勿飲酒。喝酒不開車。

第三方套件授權見 [vendor/LICENSES.md](vendor/LICENSES.md)。
