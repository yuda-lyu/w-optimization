# 回饋

本檔記任務中發現之自有套件、全域技能、全域設定之調整與抽提提案(只增不改;處置結果另記一列並寫明承接哪一列).回饋是紀錄與提案,實際修改仍走通報管道.

| 日期 | 類別 | 對象 | 內容 | 依據 |
|---|---|---|---|---|
| 2026-11-24 | 自有套件 | wsemi `randomIntRange`、`randomIntsNdpRange` | 隨機來源無法由呼叫端注入:`randomIntRange` 之 `random.mjs` 於載入時以時間為種子建立自有偽隨機(不經 `Math.random`),`randomIntsNdpRange` 經 lodash `sampleSize` 之 `baseRandom`(載入時捕捉當時之 `Math.random`),故依賴它們之套件無法確定化結果,暫代 `Math.random` 亦無效.本套件(`opt.random`)以自有之 `_random.mjs` 於給了時導出整數與不重複整數(公式同 `randomIntRange`),未給時仍用 wsemi.建議 wsemi 提供可注入亂數來源之選項(如 `opt.random`,契約同 `Math.random`),各依賴者即可取消各自之導出 | `src/_random.mjs:19-24`、`sgud/exp/experience.md`〈取亂數之來源有三個〉 |
| 2026-11-24 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md`(L3 對拍) | 補一條:以 ESM 對拍時,植入變異須各用獨立之副本目錄載入;同一目錄僅以 query 區分頂層檔時,被傳遞載入之輔助檔受模組快取,變異不生效,工具會把「變異未被載入」誤判為「工具抓不到變異」或反之(撰寫對拍工具時推演發現,改為每個變異一份副本目錄) | `sgud/exp/experience.md`〈「未給時行為不變」以前後對拍驗證〉 |
| 2026-12-06 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md`(L3 對拍) | 補三點(第 951 項④對拍 1516 案實作所得):①被測碼經 wsemi `random()`(載入時以 `new Date().getTime()` 為種子之共用產生器)或 lodash(載入時捕捉 `Math.random`)取亂數時,對拍須於載入任何被測檔之前換上可切換之 `Math.random` 包裝並凍結 `Date.prototype.getTime`(載入後還原),且用到共用產生器之案一案一行程,否則同一份碼跑兩次即不同(未處理時舊版對舊版有 56 案不同);②對拍語料須觸及被改動之每個數值分支:首版語料之適應值皆小於 20,局部搜尋尺度恆取下限 1,把乘數 0.05 改 0.06 之變異全數未被偵測,加入大尺度適應值之案後才偵測到;驗工具本身之變異須含各數值常數一項;③「舊版對舊版」須先跑兩次比對為 0 差異,再比新舊 | `sgud/exp/experience.md`〈判定改用 wsemi…〉 |
| 2026-12-06 | 全域技能 | role-coder-for-test 之 §6.2 第 6 點(統計量之鑑別前提) | 補一點:以「尺度取自某式(如 `Math.max(x * 0.05, 1)`)」之軌跡比對測試,前提斷言須對每個被變異之常數之相鄰值(下限 1 之 0、0.5、2)各驗至少一組(起點、種子)之軌跡相異,且須涵蓋使接受判定有別之起點(隨機接受法於遠離最佳處敏感,門檻法於最佳處敏感);首版以單一起點與兩個種子比對,機械變異檢查(mutcheck)顯示下限改 2 或 0 皆存活 | `test/unit-localsearch-penalty.test.mjs` 之前提案;mutcheck 之 survivors(M046、M047) |
| 2026-12-06 | 自有套件 | wsemi `getOptReader` | 呼叫端只用 `rd.status`、`rd.read`、`rd.strict`、不用 `debug` 警告時,`getOptReader` 仍讀一次 `opt.debug`(為 `true` 時再讀 `opt.funLog`)與以 `Map` 快取各鍵;對讀取次數有嚴格要求之使用端(V11 每鍵一次)多了兩個非宣告鍵之讀取.建議:於 JSDoc 明載此二鍵必讀(現載於規則 3 之讀取時點,未於〈用途〉前置說明),或提供不讀 `debug` 之選項;本套件已於 README 載明,不阻擋 | `src/_checkParam.mjs` 之 `getOptReader(` 呼叫;`wsemi/src/getOptReader.mjs` 之 `entry('debug')` |
| 2026-12-19 | 自有套件 | wsemi `chkValues` | 大型資料陣列之檢測較一般迴圈慢約 12 倍(元素 N2,長度 10 萬:約 1.2 ms → 約 14 ms;長度 10:0.13 → 1.5 µs):主要成本在長度檢核之 `Object.keys` 全列舉與逐元素 `Object.getOwnPropertyDescriptor`.建議:真陣列(非 Proxy)走快速路徑,或提供文件化之效能預期;本套件目前接受此成本(每次呼叫一次) | `wsemi/src/chkValues.mjs` 之 `judge`、`wsemi/src/_arrayLength.mjs` 之 `isArrayLengthOk`;本套件 `src/_checkParam.mjs` 之 `kNumArr`、`kNumArrN1` |
| 2026-12-28 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md` | #7 補一點:含隨機挑選之搜尋類函數,對拍只比回傳值、評估點序列與亂數次數不足以驗出權重層級之差異(植入 6 個差異漏驗 3 個);須以模組掛鉤或注入之替身一併記錄內部挑選所用之權重,補上後 6 個全驗出.驗工具之差異須含「只改變中間量而常不改變輸出」者 | `sgud/exp/experience.md`〈適應值非有限、寫死之界與 adapter 狀態〉 |
| 2026-12-28 | 全域技能 | role-coder-for-test 之 `references/mutation.md` | #8 補一點:以「兩種輸入得同一路徑」為斷言之測試,被測式改壞時兩邊同時改變而仍綠;須另有以已發布版產生之固定種子期望值(評估次數、最佳值、路徑雜湊)或可獨立推算之期望值.首輪機械變異存活 45 個中,同一函數之 13 個皆屬此類 | `test/unit-seed-regression.test.mjs`;同上經驗 |
| 2026-12-29 | 全域技能 | role-coder-for-validate 之 `references/對拍工具.md` | #9 補一點(現有〈植入註解不算自驗〉之外):案例須走到各停止條件.停止條件之門檻用預設值(如「連續 100 輪未更新」)而案例只跑數輪者,植入該條件之差異驗不出;每一種停止原因至少各有一組案例,並印出各停止原因之案數為證 | `sgud/exp/experience.md`〈外審發現之修正〉 |
| 2026-12-29 | 全域技能 | role-coder-for-test 之 `references/synthetic-data.md` | #10 補一點:以「回傳者須為全部已評估者之最小」等性質檢查搜尋類函數時,題目須含多數點不可行(適應值為無限大)、適應值大到差值被捨入、門檻或溫度取界外值三類;只用平滑而處處可行之題目,同一性質檢查前一輪全綠而仍有遺漏 | `test/unit-best-rejected.test.mjs`;同上經驗 |
| 2026-12-31 | 全域技能 | role-coder-for-test 之 `references/source-scan-tests.md` | #11 第 14 點(文件所列之列舉值與程式相同)補反向一項:示範、README 與測試**所給之選項鍵**亦逐一與各函數宣告之鍵比對.未宣告之鍵依規格忽略而不報錯,值恰為預設時結果亦無異,只有比對鍵名才找得到 | 以 acorn 掃描 124 檔 324 次呼叫,14 筆不符,其中 `omlHS` 之 5 支示範與 4 支測試把 `Ns` 寫成 `Np`;`sgud/exp/experience.md`〈外審發現之修正:溢位…〉 |
| 2026-12-31 | 自有套件 | w-optimization | #12 建議 `opt.debug` 為 true 時提示未宣告之鍵(wsemi `getOptReader` 之 `known`),與 w-tmper-docx 一致;現況寫錯鍵名沒有任何訊息 | 同上一列 |
| 2026-12-31 | 處置 | w-optimization | 承接 #11:採納,併入全域技能之「文件清單與程式相符」一節 | 主控核對 |
| 2026-12-31 | 處置 | w-optimization | 承接 #12:採納,列入主控排程(低),隨本套件下次改動一併處理 | 主控核對 |
| 2026-12-31 | 處置 | w-optimization | 承接 #12:已完成(晚於 1.0.120).17 個匯出函數與 4 個 adapter 於 `opt.debug` 為 true 時提示未宣告之鍵,未給者無任何輸出 | `src/_checkParam.mjs` 之 `parseOpt`、`test/unit-option-debug.test.mjs` |
| 2026-12-31 | 全域技能 | role-researcher-for-calculation 之 Step 5 | #13 最佳化一類補兩點:①題組須含不可微(折點、絕對值之和)與平底者.單邊差分改為中央差分後,可微題之成功率由 0 成為全數,平底題卻由全數成功變為全數拒絕(於平底兩端來回至迭代上限),只測可微題看不出;②改前之「有結果」不等於正確:某擬合示範原本回傳之點經較嚴之搜尋證實非最小值,比較時須以參考解判定,不以「由有結果變為拒絕」即認定為退步 | `src/limitBFGS.mjs` 之梯度函數;`sgud/exp/experience.md`〈最小值求錯之修正〉 |
| 2026-12-31 | 處置 | w-optimization | 承接 #13:兩點皆採納,已寫入該技能 Step 5 之最佳化一類,另加「最小值之三種位置」 | 主控核對 |
