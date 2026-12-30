# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 輸入參數之檢測(2026-10-31,opt 修正輪)

### 判定與轉換不可借用 wsemi 既有函數

- `isnum` 收 `'0x10'`、`'0b11'`、`'Infinity'`;`cdbl`/`cint` 對非數字回 0(`cdbl('NP')` 為 0);`isbol` 無效即靜默改預設;`ispint`/`isint` 對 `Infinity`、`1e21` 之判定不一.入口檢測一律經 `src/_checkParam.mjs`(`toNum`),**不得**用這些函數作判定或轉換.
- 舊碼之共同形狀:`if (!isnum(x)) { x = 預設 }; x = cdbl(x)`(靜默改預設)、`if (!isnum(x)) { reject }` 後**未轉換**即使用(`goldenSection('1','5')` 回 `x:'1'`);同一套件內 `binarySearch` 有轉換、`goldenSection` 沒有,兄弟函數不對稱即屬缺陷.
- `arrHas(值, 列表)` 會把值包成陣列比對,故 `ModeOutLimit: ['Limit']` 通過檢測而值仍為陣列;列舉須以 `typeof v === 'string'` 加嚴格相等.

### 原碼中發現之「有宣告而無效果」

- `setpBracket` 之 `opt.dxR`:`isnum(dxR) && dxR === 'speed'` 恆為假(字串不是 isnum),任何 `dxR` 值皆被忽略成 2,但迴圈內 `'speed'` 分支與數值分支都存在.依 K3/K4「給了即生效」改為生效(`'speed'` 或正數);此為行為變化,README 已列.
- `binarySearch` 之 `opt.delta`:讀入後未被使用(原碼死變數),JSDoc 卻載為步長.依規則帳本「有宣告之預期功能不得當死碼刪」保留,僅檢測.
- `cobyla` 之 JSDoc 為 `nelderMead` 複製而來(載有 `delta`、`rho`、`chi` 等 cobyla 不使用之鍵,卻漏載實際使用之 `rhobeg`、`rhoend`),已改為實際使用之鍵.
- `nelderMead` 把呼叫端之 `params` 陣列直接放入 simplex 並寫入 `.y`、`.id`,排序後該陣列之元素內容亦可能被 `updateSimplex` 覆寫;改為轉換後之新陣列,不改寫呼叫端.
- `arrBinarySearch`(`Closest`)以 `filter` 後之索引作 `ind`,陣列含非數字時 `ind` 非原索引;改為保留原位置之索引.

### 測試之作法與陷阱

- **隨機演算法不能以種子逐值比對**:wsemi `random.mjs` 於模組載入時以時間為種子建立自有偽隨機(`fr`),不經 `Math.random`,測試無法重設;lodash-es 之 `baseRandom` 亦於載入時捕捉 `Math.random`.改以**退化之設計變數**(各變數僅一值,`n=1`)使搜尋確定化,再比對 `bestSolution`、`hists` 長度、停止資訊(投影排除 PSO 之 `inertia` 等隨機欄位).(2026-11-24 起 oml 系列與 `sdm` 可由 `opt.random` 確定化,見〈隨機來源可指定〉一節;未給時仍適用本條.)
- **adapter 之投影會操作其狀態**(以 `feedback` 腳本化後讀溫度、費洛蒙、memory):同一結果投影兩次會累加,表驅動輔助以 `WeakMap` 快取每個結果之投影.
- **limitBFGS 不收斂於二次函數**:前向差分梯度對二次函數之誤差約等於 `delta`(1e-5),大於預設收斂門檻 1e-6,恆 `iterator > maxIterations`;測試改用既有範例之 `sin` 函數由 `[87]` 起算.
- **修前紅**:以 `git archive HEAD src | tar -x -C ./tmp/opt/old/` 取舊版 src,連同新測試複製到 `./tmp/opt/old/test/` 執行(裸套件如 `wsemi`、`lodash-es` 由 `./tmp` 之上層 `node_modules` 解析,不需連結 `node_modules`).本輪舊碼:293 項失敗、221 項通過(同批 5 檔 514 項;通過者多為舊碼已具備之行為,如 `fun` 非函數之 reject、`opt` 取預設).
- **變異測試**:`tmp/opt/mutate.mjs` 在 `./tmp/opt/mut/run` 之 `src`+`test` 副本逐一套用單點變異並跑全部測試;`spawnSync` 期間事件迴圈被阻塞,`console.log` 要等全部結束才出現在 quiet-run 之 log,勿以為卡住.
- 全套 `npm test`(mocha --parallel)約 5 秒(639 項,含新增之 579 項).
- 變異測試之同步無窮迴圈:變異體讓 `toNum` 收 NaN/Infinity、或讓正數檢測收 0 時,某些演算法會同步無窮迴圈(mocha 之逾時救不了同步迴圈);`spawnSync` 必加 `timeout` 與 `killSignal: 'SIGKILL'`,逾時視為被殺.第一次未加逾時,背景任務卡住,以 `TaskStop` 停止後以 `quiet-run --release-stale --cwd <本套件>` 回收殘留鎖.
- **選項「給了即生效」須另測**:只比對「數字字串結果 = 數值結果」抓不到「該選項被忽略」(兩邊皆忽略仍相等);表驅動加 `effect`(指定值之結果須異於預設)才殺得死 `minTolerance`、`maxIterations`、`min`/`max` 被忽略之變異.`nelderMead` 之 `sigma` 只在收縮失敗時用到,需高原中之窄谷函數才觀察得到.
- 等價變異:下游本就會再轉換或 JS 強制轉型使數字字串結果相同者(如 `setpBracket` 會再轉 `x`、`arrBinarySearchClosest` 之減法、adapter ACO 之算術),不回寫轉換值之變異測試不到;實作仍回寫以守 K4.

### 決策

- **`kFit`(適應函數值收 ±Infinity)**:`initSolution.fitness` 與 adapter `feedback` 之 `fitness` 是目標函數之輸出而非輸入參數;使用者常以 `Infinity` 作懲罰值,且 `_localSearch` 以現解作 `initSolution` 傳給 sdm/omlSA/omlTA,若依 N2 收嚴會於最佳化中途失敗.舊碼 `isnum(Infinity)` 為真,故收之不構成回歸;NaN、標記字串、null、布林一律無效.
- **`arrBinarySearch(Closest)` 之 `arr` 取 N1**(非 N2):試驗數據陣列常含 `'-'`、`'NP'` 標記,舊碼即略過非數字(`filter(isnum)`),N1 保留此語意並修正 `ind` 為原索引;`null`、布林、NaN、Infinity 等改為報錯.若主控裁為 N2,只須把 `kNumArrN1` 換 `kNumArr` 並改測試.
- **跨鍵下限訊息不帶數值**(`invalid opt.Np: must be at least the minimum required by opt.deMutation`),最小值改載於 JSDoc.
- **回呼回傳值不檢**(`funFit` 輸出、`funGenerationBefore` 回傳之 `{ params }`):非入口參數,另案.

## 隨機來源可指定(2026-11-24,`opt.random` 修正輪)

### 取亂數之來源有三個,暫代 `Math.random` 只擋得住其中一個

- 舊碼之隨機取值經三處:`Math.random`(直接用)、wsemi 之 `randomIntRange`(其 `random.mjs` 於載入時以時間為種子建立自有偽隨機,**不經 `Math.random`**,測試無法重設)、wsemi 之 `randomIntsNdpRange`(經 lodash `sampleSize` 之 `baseRandom`,於載入時捕捉當時之 `Math.random`,事後暫代無效).故「暫代 `Math.random`」固定不了路徑,也數不到後兩者之呼叫;`opt.random` 給了時,整數與不重複整數皆改由同一產生器導出(`src/_random.mjs`,公式同 `randomIntRange`),才使一切取值只經呼叫端之函數.
- 未給時維持舊來源(整數仍經 wsemi),以不改變各處取值之分佈與範圍;因此未給時只有 `rand()` 之取值能被暫代之 `Math.random` 數到.

### 作法與陷阱

- **單一出口物件 `R` 套到多個呼叫點**:每個取值點(`R.rand()`、`R.randInt(`、`R.randIntsNdp(`)與每個轉傳點(輔助之最後引數 `R`、`_localSearch` 之 `{ random }`)都可能漏接,漏接時預設值會靜默退回舊來源,結果看似正常.故以逐點變異驗證:將每一處改回 `Math.random()`、`randomIntRange(`、`randomIntsNdpRange(` 或刪去轉傳引數(補回原 import,使變異體等同 1.0.73,而非因 `ReferenceError` 假性轉紅),須有測試轉紅;另以靜態守門(`unit-random-coverage`)擋「新增一處直接用 `Math.random`」.
- **變異體數須固定**:變異點之枚舉數須與獨立之 `Grep` 計數相符(`R.rand()` 41、`R.randInt(` 35、`R.randIntsNdp(` 1、`, R)` 29、`{ random }` 5、`random: opt.random` 3),枚舉數不符即失敗;錨點(第 k 個出現處)不存在或不唯一、變異後全文不變也失敗,不得靜默略過.mocha 無摘要行(通過數加失敗數為 0)判為未定,不判殺死.
- **預設參數、邊界與「次數」類變異體易存活**:輔助之預設參數(`R = _defaultRandom`)被改為常數產生器時,只驗「索引合法」之測試仍綠——須另斷言預設來源確實隨機(多次呼叫之相異結果數達下限,機率上可忽略誤報);部分 Fisher–Yates 之「迴圈少一次」在 `n` 等於範圍個數時為等價,方法層級測不到,須於輔助層以 `n` 小於範圍加腳本化產生器,斷言精確輸出與抽取次數;`lo === hi`(單一可用值)須有案.
- **後備分支走不到時,先簡化結構,不留存活變異體**:`_pickByWeights` 於全無正權重時原另取一個隨機整數,該分支於有限適應值下走不到(輪盤權重恆有正值、費洛蒙非零處恆正),使「把 `R` 轉給它」之變異體無從被殺;改為由已取得之 `rnd` 換算(分佈相同)後,轉傳點與後備分支一併消失.
- **走不到之分支要找走得到之輸入**:`omlACO` 之「全部節點皆無費洛蒙」分支(`noPheromoneN === pn`)在適應值有限時走不到(初始化即已更新費洛蒙),但適應值恆為 `Infinity`(全部個體不可行之懲罰值)時費洛蒙恆為 0,即走到;以此輸入補測.
- **各取值點須由涵蓋設定走到**:operator 軸(`rgaCrossover` 13 種、`rgaMutation` 10 種、`hsPA` 12 種、`hsHMC` 7 種、`deMutation` 7 種、局部搜尋 7 種、`ModeOutLimit` 3 種)逐軸輪替使每個取值至少出現一次;並需與 `ModeOutLimit: 'Random'`、局部搜尋交叉(越界重產與局部搜尋內之 `sdm`/`omlSA`/`omlTA` 只在該組合走到),及極小設計空間(族群出現重複個體才觸發移民).
- **暫代 `Math.random` 之計數窗**:適應函數為同步或回傳已解決之 Promise 時,整個呼叫只經微任務,不讓出給其他巨任務,計數不會混入 mocha 或其他碼之呼叫;函數結束即還原(`finally`).
- **`sdm` 之 `Gold`/`OneGold`** 固定以 `'Limit'` 處理越界,不取亂數;`sdm` 之 `Neighbor` 於下界越界且 `ModeOutLimit` 為 `'Random'` 時才重產(以 `initSolution` 置於下界測之).
- **編輯與換行**:此套件各檔之換行混用 CRLF 與 LF(`_genSolution.mjs`、`README.md` 為 CRLF,多數 `src`/`test`/`sgud` 為 LF);編輯工具會保留各檔原有形式,新檔用 LF.判定換行請用位元組檢查(如 node 之 `Buffer.indexOf('\r\n')`).
- **套用差異檔與換行**:差異檔只含 LF,`git -c core.autocrlf=false apply` 套到 CRLF 之檔時會把新增行轉為該檔之 CRLF(各檔仍為單一換行形);GNU `patch --binary` 則視換行不同而拒絕整檔.交叉驗證時,鏡像之改前檔須還原為改前工作樹之換行形(`git archive` 於 `core.autocrlf=true` 會把全部轉 CRLF,須以 `git -c core.autocrlf=false show` 取 blob 後自行轉換),再以兩種工具套用並逐檔比 sha.
- **盤點指令須先實跑**:以 `Math.random` 等字樣為 `git grep` 之判準時,JSDoc 與行註解之說明文字也會命中,須以 `grep -v` 略去註解列;新檔尚未入版控時 `git grep` 看不到,須加 `--untracked`.
- **「未給時行為不變」以前後對拍驗證**:兩份 `src`(改前、改後)之隨機來源皆改指同一個固定種子之來源(wsemi 之隨機函數 import 改指本地 shim、`Math.random` 以固定種子之產生器替換),逐設定比對適應函數呼叫序列、回傳與取亂數次數之雜湊;工具先以「多一次取亂數」「少一次」「改一個數字」三種變異驗過,各變異須用獨立之副本目錄載入(傳遞載入之模組會被模組快取,只以 query 區分頂層檔不足以載入被變異之輔助檔).

## 判定改用 wsemi `isenum`/`iseint`/`getOptReader` 與局部搜尋 fitness 推得之選項(2026-12-06,第 951 項④)

- **新舊判定只在少數輸入不同**:數字字串之下溢(`'1e-400'`、`'4.9e-325'`,舊式收為 0,新式拒收;`'0e-400'` 尾數為 0 仍為有效之 0)、整數字串之精度遺失(`'3.0000000000000001'`,舊式 `Number` 後 `isSafeInteger` 收,`iseint` 拒收;作為 number 型別之 `3.0000000000000001` 字面值已是 3,仍收)、N1 陣列元素之下溢字串由數字 0 變為標記字串、opt 非一般物件(見下)、梯度範數 NaN/Infinity.一般輸入兩版相同,對拍證其逐位相同.
- **舊式自寫數字正規式 `\d+\.?\d*` 於長數字串後接非法字元為 O(n²) 回溯**(實測 n=40000 約 3 秒,n 加倍耗時 4 倍).修前紅之測試若用 n=200000,舊式要數分鐘且為同步迴圈(mocha 逾時救不了),會使鏡像根之整批修前紅懸置;改 n=50000 並於**每次呼叫後即斷言耗時**,舊式首次即失敗(約 4.6 秒).同形:對舊版跑任何含長輸入之案,先以小 n 量增長率.
- **opt 非一般物件(規格 V4 丙)之落地不必另寫判斷**:`getOptReader` 於 opt 非一般物件(`rd.opt` 為 `'invalid'`/`'unreadable'`)時,各鍵之 `rd.status` 一律為 `'absent'`(取預設),而 `rd.strict` 一讀即拋 `invalid opt: must be a readable object`;故只要嚴格鍵(`strictKeys`,目前只有 `random`)經 `rd.strict` 讀取,宣告了它之函數即整份拒收、其餘函數各鍵取預設.初版曾於迴圈前另寫一段明確之 `rd.opt` 分支,機械變異檢查顯示該分支與上述行為完全重疊(`||` 改 `&&` 仍全綠),已刪除.其餘鍵仍以 `rd.status`+`rd.read`+`chkValue` 讀(不用 `rd()` 寬鬆讀取,否則「給了而無效」會靜默改用預設,與 R-PARAM-03 衝突),故保留各鍵原訊息(如 `invalid dps[0].n: ...` 之巢狀訊息).`getOptReader` 會另讀 `opt.debug`(為 true 時再讀 `opt.funLog`),本套件只用 `status`/`read`/`strict`,不產生警告.
- **對拍時未給 `opt.random` 之路徑含 wsemi 內部亂數**:`randomIntRange` 等經 wsemi `random.mjs`,其產生器於載入時以 `new Date().getTime()` 為種子、各案共用,**暫代 `Math.random` 擋不住**,同一份碼跑兩次即不同(未處理時改前改後對拍有數百案「不同」)。作法:載入 wsemi 與被測檔前先凍結 `Date.prototype.getTime`(載入後還原),使種子固定;因產生器跨案共用,**用到它之案(未給 `opt.random`、adapter、拒收案)一案一行程**,免得一案之差異使其後各案連帶不同;給了 `opt.random` 之案不經它,可同一行程.
- **`{ ...dp, n }` 展開會再讀一次存取器 `n`**(判定與取值已用第一次之值,展開後 `n` 被轉換值覆蓋),故 `dps[i].n` 為存取器時讀取兩次(舊式亦然,未改).
- **中5(局部搜尋 SA/TA 遇 `Infinity`)**:局部搜尋每代皆對 `children[0]`(最佳)執行,現解之 fitness 為 `Infinity` 時舊式 `Math.max(Infinity * 0.05, 1)` 為 `Infinity`,下層 `saInitialTemperature`/`taThresholdInitial`(有效數字)拒收而使整次呼叫 reject.測試以「適應函數前 M 次評估皆回 `Infinity`」使現解必為 `Infinity`,不依種子;驗證最佳解為全部評估值之最小者(懲罰值之點不被選為最佳).NaN 之 fitness 仍由 `opt.initSolution.fitness` 拒收(適應函數回傳值不檢之已知不修,訊息改由 initSolution 而非溫度指出).

## 一般物件之判定改用 wsemi `isPlainObj`(2026-12-01,第 789 項)

- **新舊判定只在兩類輸入不同**:①判型即拋錯之值(已撤銷之 Proxy、`getPrototypeOf` 陷阱拋錯之 Proxy)——自寫版之 `Object.getPrototypeOf` 拋 `TypeError` 穿出 `chkParams`(回傳 Promise 之入口以 `TypeError` reject、同步入口 throw `TypeError`),wsemi 版判為非一般物件而經一般失敗通道;②他 realm(`vm` 新 context)之一般物件——自寫版拒、wsemi 版收.測試以這兩類輸入即可分辨各站點是否已改用 wsemi(5 站點逐一改回自寫判定之變異皆被殺);一般輸入(`{}`、陣列、類別實例等)兩版相同,只用一般輸入之測試分辨不出.
- **已撤銷之 Proxy 為測試輸入時**:斷言以 `assert.ok(<條件>, <固定訊息>)`,不 inspect 該值;產生器集中於 `test/tools/paramMatrix.mjs`(`revokedProxy`、`protoThrowProxy`、`otherRealm`),表驅動之「opt 本身」案一次涵蓋 21 個入口.
- **wsemi 升版影響之核對分兩種進入點**:本套件 src 以深層匯入(`wsemi/src/*.mjs`)取用 wsemi,範例與測試以套件名(`dist/wsemi.umd.js`)取用;前者以遞移 import 之封閉集比對新舊 src,後者以新舊 dist 對同一組輸入實算比對.w-package-tools 內嵌 wsemi(`wsemip.umd.js`),頂層 wsemi 之升版不及於 `toolg/`.

## 單值與陣列檢測改用 wsemi `chkValue`/`chkValues`、取整數改用 `opt.random`(2026-12-19,第 1368 項)

- **對照表要含「讀取方式」不同之輸入**:只用一般值時改前改後全同;改用 `chkValues` 之差異只在存取器元素、由原型鏈補上之空洞、撤銷或回報不實長度之 Proxy、有 `get` 陷阱之 Proxy;`chkValue` O1 之差異只在原型被改掉之陣列與包裝物件.這些類別須明列於語料,否則「全同」不代表無差.
- **固定種子之最佳化全流程對拍**須同時記適應函數呼叫序列與亂數抽取次數:只比最佳解會漏掉多取或少取亂數.
- **用 wsemi 之共用函數會以效能換取對怪異輸入之一致處置**:單值約慢 0.3 µs(每次宣告解析),10 萬元素陣列約慢 12 倍(14 ms);本套件之檢測每次呼叫只做一次,接受之.

## 適應值非有限、寫死之界與 adapter 狀態(2026-12-28,op1725)

- **不可行之點集中於入口轉成同一個值**:適應值在各演算法內有數十處比較與相減,`NaN` 之比較恆為假、`Infinity - Infinity` 為 `NaN`,逐處補判斷必有遺漏;改在取得適應值之 18 個入口一律轉為 `Infinity`,其後只剩「兩個 `Infinity` 相減」要處理(`sdm` 之梯度、SA 與 TA 之差值).
- **最佳解與評估序列相同不代表內部狀態相同**:新舊對拍原只比回傳值、評估點序列與亂數次數,植入 6 個差異漏驗 3 個(費洛蒙之權重略有不同時,挑選結果常不變).改以模組掛鉤一併記錄每次 `_pickByWeights` 收到之權重後 6 個全驗出.
- **兩處看似相同之算式,捨入可能不同**:適應值小於 1 時之沉積值,`omlACO` 為 `1 / (exp(f) / exp(1))`、`_adapterACO` 為 `exp(1 - f)`,抽成共用函數時由呼叫端各自算好傳入,才能逐位不變.
- **「兩次執行相同」之測試驗不出兩次一起改變**:以「`NaN` 與 `Infinity` 得同一路徑」「平移後得同一路徑」為斷言者,`omlACO` 之更新式與權重被改壞時兩邊同變而仍綠(首輪機械變異存活 45 個,`omlACO` 占 14 個).補固定種子之評估次數、最佳值與路徑雜湊(`test/unit-seed-regression.test.mjs`)後才驗得出,同時守住使用端既存結果.
- **改前沒有之模組要備原式替身才能見紅**:新測試匯入 `_penalizeFitness`、`_pheromone`,改前之 `src` 無此二檔,整檔會因載入失敗而全紅,看不出各案之鑑別力;在改前副本放入「照原式計算」之替身後,逐案之紅綠才有意義.
- **迭代上限之差一不修**:改動即改變固定種子之結果;以 `test/unit-loop-counts.test.mjs` 釘住現況,JSDoc 與 README 寫明各函數之輪數.

## 最佳解之記錄(2026-12-28,op1744)

- **新舊相同不代表正確**:「有效輸入之結果不變」之對拍只能證明沒有改壞,證不出舊有之錯.本缺陷在 1.0.115 之前即存在,經多輪對拍皆為 0 差異,直到以「回傳者須為全部已評估者之最小」這種與實作無關之性質檢查才發現.隨機演算法之測試至少要有一條這類性質.
- **每代步驟之先後決定會不會遺失**:`omlACO` 與 `omlPSO` 於下一代改寫全部個體,更新最佳解之後才評估者即消失;`omlDE`、`omlRGA`、`omlHS` 保留個體,只有恰在該代停止者才遺失.
- **修正而不改評估序列**:連續未更新次數若改以新的最佳解比較,固定種子之評估序列與停止時機都會變.把「流程用之比較基準」與「回傳之最佳解」分開,即只有遺失之案改變結果.

## 外審發現之修正:溢位、不可列舉之鍵、無作用之選項(2026-12-31,fc1928)

- **寫錯之選項名不會報錯,值又恰為預設時看不出來**:`omlHS` 之示範與測試把 `Ns` 寫成 `Np`,值 20 與預設相同.以程式比對「各處所給之鍵」與「各函數宣告之鍵」才找得全;測試改用不同於預設之值,並斷言起始評估次數隨之改變.
- **比對鍵名須另列「宣告而不經共同讀取器」者**:以字面鍵名掃描時,計算出之鍵(`[k]`)判不了,須逐筆看;其餘不符者才是寫錯.
- **依另一選項才有作用之選項,說明須寫生效條件**:`ModeOutLimit` 只用於取鄰點之局部搜尋、`deLanda*` 只用於 7 字元之 `deMutation`;核對方式為改變該選項而固定種子之結果逐位相同.
- **停止之那一輪是否呼叫 `funEndLoop`,依停止條件之檢查位置而不同**:於輪末檢查者不呼叫,於下一輪開頭檢查者各輪皆已呼叫;說明須以各函數、各停止原因之實際次數寫成,不由一個函數推論其餘.
- **溢位之修法只在溢位時換式**:`0.5 * xU + 0.5 * xL` 與 `0.5 * (xU + xL)` 於次正規數之捨入不同,一律換式會改變一般輸入之末位;故和為有限數者維持原式.

## 外審發現之修正:下限、收斂、最佳解、候選值與回呼(2026-12-29,op1853)

- **外審之重現程式未重現,不等於發現不成立**:「候選值被複製」一條,所附程式得 0 筆不符(該題之初始解與局部搜尋皆未走到複製處);改為逐函數、逐局部搜尋比對參照後,35 種組合皆不符.反之,外審所評之嚴重度多偏高,判準為真實使用是否會遇到.
- **修一處即以性質檢查掃全部同類**:「最佳解為全部已評估者之最小」只在 `omlTA` 之負門檻被提出;以同一性質檢查全部 `oml*`、`sdm` × 各局部搜尋,另得 `'Neighbor'` 一處:現解不可行時各鄰點之改善量皆為無限大,走向先評估者而遺失後評估之較低者.前一輪之檢查用的題目多為可行點,故未現形;性質檢查之題目須含「多數點不可行」與「適應值大到差值被捨入」.
- **局部搜尋回傳較佳者會改變其後之序列**:直接讓 `sdm` 回傳補計後之最佳解,族群演算法之下一代即不同.主體分出 `_sdm`,局部搜尋仍取路徑之終點,較低者另以 `sLow` 只在更新最佳解時計入,固定種子之評估序列才逐位不變.
- **無結果之表達方式改變,須查每一個呼叫端**:`goldenSection` 遇 `NaN` 改回 `null` 後,`limitBFGS` 之方向搜尋提早拒絕而字樣不同;以 10 個定義域外為 `NaN` 之函數各 40 個起點比對,沒有一案由有結果變為拒絕,才採用.
- **複製解不用 `cloneDeep`**:候選值可為類別實例或函數,`cloneDeep` 使函數成為 `{}`、實例成為另一個物件;改用 `cloneDeepWith` 於鍵 `value` 處原樣交回,結構照樣獨立.
- **對拍工具之植入差異沒驗出時,先看差異有沒有植在執行碼、案例有沒有走到**:首輪 8 項有 3 項未驗出,一項取代到同字樣之註解,一項因 `NContiguous` 用預設值而從未到達該停止條件,一項之題目沒有「較低者遺失」之情形;補案例後全驗出.植入時應要求恰命中一處並印出該列.
- **回呼之每一個引數、同值時之取捨,都要各有斷言**:首輪機械變異存活 36 個中,12 個為 `funGetBetter` 之輪次引數從未被斷言,9 個為適應值同值時取哪一點.後者以「兩個可行層級加多數不可行」之隨機題目挑出改前改後相同而 `<` 改 `<=` 即不同之種子,才驗得出;處處相異之適應值驗不出.
