# 回饋

本檔記任務中發現之自有套件、全域技能、全域設定之調整與抽提提案(只增不改;處置結果另記一列並寫明承接哪一列).回饋是紀錄與提案,實際修改仍走通報管道.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-11-24 | 自有套件 | wsemi `randomIntRange`、`randomIntsNdpRange` | 隨機來源無法由呼叫端注入:`randomIntRange` 之 `random.mjs` 於載入時以時間為種子建立自有偽隨機(不經 `Math.random`),`randomIntsNdpRange` 經 lodash `sampleSize` 之 `baseRandom`(載入時捕捉當時之 `Math.random`),故依賴它們之套件無法確定化結果,暫代 `Math.random` 亦無效.本套件(`opt.random`)以自有之 `_random.mjs` 於給了時導出整數與不重複整數(公式同 `randomIntRange`),未給時仍用 wsemi.建議 wsemi 提供可注入亂數來源之選項(如 `opt.random`,契約同 `Math.random`),各依賴者即可取消各自之導出 | `src/_random.mjs:19-24`、`sgud/exp/experience.md`〈取亂數之來源有三個〉 |
| 2026-11-24 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md`(L3 對拍) | 補一條:以 ESM 對拍時,植入變異須各用獨立之副本目錄載入;同一目錄僅以 query 區分頂層檔時,被傳遞載入之輔助檔受模組快取,變異不生效,工具會把「變異未被載入」誤判為「工具抓不到變異」或反之(撰寫對拍工具時推演發現,改為每個變異一份副本目錄) | `sgud/exp/experience.md`〈「未給時行為不變」以前後對拍驗證〉 |
| 2026-12-06 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md`(L3 對拍) | 補三點(第 951 項④對拍 1516 案實作所得):①被測碼經 wsemi `random()`(載入時以 `new Date().getTime()` 為種子之共用產生器)或 lodash(載入時捕捉 `Math.random`)取亂數時,對拍須於載入任何被測檔之前換上可切換之 `Math.random` 包裝並凍結 `Date.prototype.getTime`(載入後還原),且用到共用產生器之案一案一行程,否則同一份碼跑兩次即不同(未處理時舊版對舊版有 56 案不同);②對拍語料須觸及被改動之每個數值分支:首版語料之適應值皆小於 20,局部搜尋尺度恆取下限 1,把乘數 0.05 改 0.06 之變異全數未被偵測,加入大尺度適應值之案後才偵測到;驗工具本身之變異須含各數值常數一項;③「舊版對舊版」須先跑兩次比對為 0 差異,再比新舊 | `sgud/exp/experience.md`〈判定改用 wsemi…〉 |
| 2026-12-06 | 全域技能 | role-coder-for-test 之 §6.2 第 6 點(統計量之鑑別前提) | 補一點:以「尺度取自某式(如 `Math.max(x * 0.05, 1)`)」之軌跡比對測試,前提斷言須對每個被變異之常數之相鄰值(下限 1 之 0、0.5、2)各驗至少一組(起點、種子)之軌跡相異,且須涵蓋使接受判定有別之起點(隨機接受法於遠離最佳處敏感,門檻法於最佳處敏感);首版以單一起點與兩個種子比對,機械變異檢查(mutcheck)顯示下限改 2 或 0 皆存活 | `test/unit-localsearch-penalty.test.mjs` 之前提案;mutcheck 之 survivors(M046、M047) |
| 2026-12-06 | 自有套件 | wsemi `getOptReader` | 呼叫端只用 `rd.status`、`rd.read`、`rd.strict`、不用 `debug` 警告時,`getOptReader` 仍讀一次 `opt.debug`(為 `true` 時再讀 `opt.funLog`)與以 `Map` 快取各鍵;對讀取次數有嚴格要求之使用端(V11 每鍵一次)多了兩個非宣告鍵之讀取.建議:於 JSDoc 明載此二鍵必讀(現載於規則 3 之讀取時點,未於〈用途〉前置說明),或提供不讀 `debug` 之選項;本套件已於 README 載明,不阻擋 | `src/_checkParam.mjs` 之 `getOptReader(` 呼叫;`wsemi/src/getOptReader.mjs` 之 `entry('debug')` |
