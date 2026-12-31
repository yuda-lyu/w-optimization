# 現況

本檔記當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),只記現況、不寫過程(過程寫入 `sgud/exp/experience.md`).規則帳本為藍圖、本檔為現況,兩者比對即知尚未做到者.過長時依功能類型拆為 `state_<類型>.md`,本檔只留索引.

## 輸入參數之檢測(R-PARAM)

- **範圍**:17 個匯出函數(`arrBinarySearch`、`arrBinarySearchClosest`、`binarySearch`、`cobyla`、`goldenSection`、`goldenSectionLiberate`、`limitBFGS`、`nelderMead`、`setpBracket`、`sdm`、`omlSA`、`omlTA`、`omlDE`、`omlRGA`、`omlHS`、`omlPSO`、`omlACO`)與 4 個 adapter 工廠(`_adapterACO`、`_adapterHS`、`_adapterSA`、`_adapterTA`,含其 `feedback`)之一般參數與 opt 全部已套(站點全集 258 列見 `sgud/rule/rulebook_param.md`,其中 8 列為 `opt.random`,見下節).
- **做到哪裡**:
  - 種類由程式碼以 `chkParams` 宣告(`src/_checkParam.mjs`、`src/_optDecl.mjs`、`src/_validateDps.mjs`);數字字串轉換後只用轉換值;opt 給了而無效即報錯,不改用預設;失敗通道依函數型態(Promise 者 reject 字串、同步者 throw Error);訊息不帶輸入值.
  - 單一值經 wsemi `chkValue`、資料陣列經 wsemi `chkValues`、opt 讀鍵經 `getOptReader`(R-PARAM-12);O1 一般物件:`kObj` 為 `chkValue` 之 O1(改過原型之陣列、包裝物件亦拒收),`dps[i]`、`opt.initSolution`、`schema[i]` 為 `isPlainObj`,opt 本身經 `getOptReader`;已撤銷之 Proxy 等判型即拋錯者經失敗通道回報,他 realm 之一般物件可收.
  - 給 `opt.random` 時之取整數為 wsemi `randomIntRange`、`randomIntsNdpRange`(R-RANDOM-04);本套件已無自寫之取整數公式.
  - 規格:跨套件規格〈輸入參數之檢測機制〉(草案);本套件只適用已確定之部分(N2、範圍子型、B1、K3~K6、§6).
- **對應規則帳本**:`sgud/rule/rulebook_param.md`(R-PARAM-01~15).
- **對應測試**:`test/unit-opt-once.test.mjs`(R-PARAM-14)、`test/unit-param-checkParam.test.mjs`、`unit-param-search1d`、`unit-param-arrSearch`、`unit-param-multi`、`unit-param-oml`、`unit-param-adapters`、`unit-param-coverage`(表驅動輔助 `test/tools/paramMatrix.mjs`);判定經 wsemi 之行為案與靜態守門 `unit-param-wsemi`;局部搜尋之 Infinity 缺陷 `unit-localsearch-penalty`;`dps`、`schema`、`opt.initSolution` 之讀取拋錯 `unit-param-unreadable`(R-PARAM-15).
- **對外行為變化**:見 README〈Breaking changes〉(原本靜默改用預設或回奇怪結果者,現在報錯;`version` 未改,發布由主控處理).

### 已知缺口與待辦

- dspec K3(2026-10-31):opt 各鍵「給了而無效」依規格應改用預設,本套件仍報錯(R-PARAM-03,K3 改版前之既定契約);改為預設為破壞性變更,待裁示(僅 `opt.random` 依 §11 維持拒絕).
- 已完成(2026-12-06,排程第 951 項④):判定經 wsemi `isenum`/`iseint`/`isfun`/`isestr`、opt 讀鍵經 `getOptReader`(R-PARAM-12);規格 V4 丙(R-PARAM-11:7 個 oml 與 `sdm` 因 `opt.random` 拒收非一般物件之 opt,其餘函數視為未給);局部搜尋 SA/TA 之初始溫度與門檻遇 fitness 為 ±Infinity 取 1(R-PARAM-13,中5);`limitBFGS` 梯度範數 NaN/Infinity 為未收斂(O9).版本未改(發布由主控處理).
- 已知不修(理由見規則帳本):回呼回傳值不檢型別(`funFit` 回傳非數字者原樣使用,`NaN`、`±Infinity` 則視為最差,見下節 R-FIT-01;`funGenerationBefore` 回傳之覆寫值)、`dps[i].values` 元素為任意值、係數類 opt 只收 N2 未加範圍.
- 未宣告之鍵:`opt.debug` 為 true 時提示其鍵名(R-PARAM-12,晚於 1.0.120;`test/unit-option-debug.test.mjs`).
- 範圍外發現(未修):`setpBracket` 之 `opt.dxR` 小於或等於 1 而函數持續遞減或為常數時可能長時間不結束(只檢測為有效數字,沒有下限,亦沒有迭代上限).

### 最近一次驗證

- 2026-12-19(排程第 1368 項,參數檢查與取整數改用 wsemi `chkValue`/`chkValues`/`randomIntRange`/`randomIntsNdpRange`):`npm test`(並行)934 passing、0 failing,最終樹連跑 3 次同;機械變異檢查(改動行)87 個變異殺 86、存活 1 個為等價(傳給 wsemi chkValue 之名稱引數,其訊息未被採用);一個下游套件之複本以 HEAD 版與本輪版各跑全套皆 795 passing;`eslint src test --ext .mjs` 無錯誤;固定種子之完整最佳化 366 次前後逐位相同(含亂數抽取次數),收拒與訊息之差異僅限改過原型之陣列與包裝物件、陣列之存取器/繼承空洞/不實長度/撤銷之 Proxy 元素(使用端可觀察者列於 README〈Breaking changes〉),以及呼叫端走不到之不安全整數範圍與違約產生器(內部函數 `_random.mjs`,見 `rulebook_random.md`);`package.json` 之 `version` 未改.
- 2026-12-06(排程第 951 項④,判定改用 wsemi、V4 丙、局部搜尋 SA/TA 之 Infinity 缺陷):`npm test`(並行)929 passing、0 failing、0 pending,連跑 5 次同;非並行 1 次同;`npm pack` 發布包解開之目錄(依賴解析自本套件 `node_modules`,未另行網路安裝)並行 1 次同;新增與改動之 3 個測試檔(`unit-localsearch-penalty`、`unit-param-wsemi`、`unit-param-checkParam`)各連跑 20 次皆過;`eslint src test --ext .mjs` 無錯誤;修前紅(舊 src 鏡像根跑最終測試,11 個測試檔 851 案)183 案失敗、修後 0;機械變異檢查(改動行 35 個變異)全殺(首輪 57 個變異存活 5 個:3 個隨冗餘分支刪除而消失、2 個補局部搜尋尺度之前提與起點種子後被殺);前後對拍(L3,各演算法 × 7 種局部搜尋 × 6 種目標函數含懲罰值 × 2 種亂數來源等 1516 案)1467 案逐位相同、49 案差異皆為預期之行為改變(下溢字串 21、非一般物件之 opt 24、下溢與精度遺失之拒收 4);`package.json` 之 `version` 未改(1.0.95).

- 2026-12-01(第 789 項,wsemi 升 1.9.91、`isPlainObj` 改用 wsemi):`npm test`(並行)887 passing、0 failing、0 pending,非並行再跑一次同為 887 passing;受影響之 `unit-param-*` 7 檔與 `unit-random-coverage` 630 passing;修前紅 59 案(皆為新增案);逐站點變異(5 站點各改回自寫判定)5/5 被殺;`eslint src test --ext .mjs` 無錯誤.
- 2026-10-31:`npm test`(`quiet-run --lock`)639 passing、0 failing(52 個測試檔,其中新增 `unit-param-*` 7 檔共 579 項);`eslint src test` 無錯誤;範例 g1~g4(29 個,含 omlDE 之四種 adapter)執行無 `invalid` 報錯.
- 變異測試:60 個變異體,被殺 55、存活 5(皆為等價變異或預設值變動,分析見修正報告第 5 節).
- `package.json` 之 `version` 為 1.0.43(本輪未改).

## 搜尋過程之數值與狀態(R-FIT、R-BEST、R-VALUE、R-CALLBACK、R-ADAPTER、R-GEN、R-GOLDEN、R-LOOP、R-BINARY、R-BFGS、R-NM、R-BRACKET、R-RGA、R-TA、R-PSO)

- **範圍**:7 個 oml、`sdm`、`limitBFGS`、`arrBinarySearchClosest`、`goldenSection`、`goldenSectionLiberate` 與 4 個 adapter 工廠,晚於 1.0.115 之版起;`binarySearch`、`nelderMead`、`cobyla`、`setpBracket` 晚於 1.0.120 之版起.
- **做到哪裡**:
  - 適應值為 `NaN`、`±Infinity` 者視為最差而繼續搜尋,18 個入口共用 `src/_penalizeFitness.mjs`(R-FIT-01).adapter 之 `feedback(params, NaN)` 與 `opt.initSolution.fitness: NaN` 仍依 R-PARAM 拒收.
  - 初始最佳值不寫死界限(R-FIT-02);費洛蒙溢位時改存相對值,更新率為 0 時不改變任何狀態,共用 `src/_pheromone.mjs`(R-FIT-03).
  - 5 個族群演算法之再搜尋與 `omlACO` 之強制探索所得較佳者計入最佳解,評估序列不變(R-BEST-01,晚於 1.0.116);`omlTA` 負門檻未採用者、`sdm` 與局部搜尋 `'Neighbor'` 未走到之較低鄰點亦計入(晚於 1.0.117).
  - 候選值維持 `dps` 之同一參照(R-VALUE-01);四種回呼皆等待其完成(R-CALLBACK-01);覆寫運算子後每代重檢 `Np`、`Ns` 之下限(R-GEN-02);`goldenSection` 有無結果以是否收斂判定(R-GOLDEN-01);以上晚於 1.0.117.
  - adapter 自留 `schema` 複本且取值函數回複本,重複 `feedback` 不改寫最佳解(R-ADAPTER-01、02);`params` 之鍵名可為任意非空字串(R-ADAPTER-03);`funGenerationBefore` 之覆寫只及於該代(R-GEN-01);`goldenSectionLiberate` 之 `opt` 每鍵只讀一次(R-PARAM-14).
  - 迭代上限之實際輪數(`omlSA` 與 5 個族群演算法為 N + 1、`omlTA` 為 N、`limitBFGS` 為 N + 2)、`opt.NCore` 只於每輪結束時比對、`goldenSection` 之 `y` 為兩內點之平均、`Np` 之耗時為平方成長,皆只寫明不改(R-LOOP-01、R-GOLDEN-01).
  - 一維與多變數搜尋之最小值(晚於 1.0.120):`binarySearch` 求得單谷函數之最小值(R-BINARY-01),`limitBFGS` 用中央差分(R-BFGS-01),`nelderMead` 之初始單體不小於收斂門檻(R-NM-01),`goldenSection` 兩端皆低者取較低(R-GOLDEN-02),`setpBracket` 不於範圍外評估且 `guess` 與 `fGuess` 同點(R-BRACKET-01).
  - 不可行區內可移動(R-FIT-04)、適應函數所收之陣列為複本(R-CALLBACK-02)、`omlRGA` 同一子代之親代不同(R-RGA-01)、`omlTA` 之門檻逐輪計算(R-TA-01)、`omlPSO` 再搜尋後同步全域最佳(R-PSO-01),以上晚於 1.0.120.
- **已知缺口**:`limitBFGS` 於不可微、帶雜訊、尺度遠離 1 之題多為拒絕,`nelderMead` 於 3 維以上之折點題、5 維以上之平底與 Rosenbrock 題成功率低;逐項見帳本〈已知限制〉4、5 與 README,改善須另加尺度換算或重啟策略,未排入.
- **對應規則帳本**:`sgud/rule/rulebook_search.md`(前提之例外、站點全集、盤點指令、刻意不套、已知限制).
- **對應測試**:`test/unit-fitness-worst`、`unit-large-values`、`unit-adapter-state`、`unit-pheromone`、`unit-generation-before`、`unit-loop-counts`、`unit-best-of-all`、`unit-best-rejected`、`unit-value-identity`、`unit-callback-await`、`unit-override-min`、`unit-golden-result`、`unit-search1d-minimum`、`unit-searchnd-minimum`、`unit-oml-moves`;固定種子之結果由 `unit-seed-regression` 釘住(期望值取自 1.0.115).
- **對外行為變化**:見 README〈Breaking changes〉「version after 1.0.115」「version after 1.0.116」「version after 1.0.117」「version after 1.0.120」等節.

### 最近一次驗證(oq2067,2026-12-31,版本晚於 1.0.120)

- 最小值求錯之修正輪:條目見上列〈一維與多變數搜尋之最小值〉與其下一項;行為改變見 README「version after 1.0.120」.
- `npm test`(並行)1727 passing、0 failing(新增 4 檔:`unit-search1d-minimum`、`unit-searchnd-minimum`、`unit-oml-moves`、`unit-option-debug`);`eslint src test --ext .mjs` 無錯誤.未做:連跑多次、發布包解開目錄之另一種配置.
- 解析解對照(改前 → 改後):`binarySearch`、`goldenSection` 288 格 28,800 題 24,028 → 28,800;`nelderMead` 212 格 2,120 題 1,726 → 1,843(變差 0 格);`limitBFGS` 同題組 352 → 970(變差 2 格,皆為帶雜訊者).
- 新舊對拍 23 組 60,080 例:宣告不變者逐位相同;固定種子之 35 組結果不變.修前紅 113 案,逐條改回 20 處有 19 處轉紅,另 1 處(`sdm` 之 `'Neighbor'` 改善量)為等價.
- 機械變異檢查(改動行)265 個變異:殺 258、等價 7、逾時 0.JSDoc、README 與示範之輸出 32 份實跑,除未給種子之 `g2.sdm` 外皆與所記相符.

### 前一次驗證(fc1928,2026-12-31,版本晚於 1.0.119)

- 外審發現之修正輪:`goldenSection` 兩端之和、兩適應值之和溢位時仍算得位置與平均(R-GOLDEN-01)、陣列參數之長度判定於讀取保護之內、`opt.initSolution` 之 `ps`、`fitness` 不可列舉者可收(R-PARAM-15);依另一選項才有作用之選項列於 R-DOC-01.行為改變見 README〈version after 1.0.119〉.
- `npm test`(並行)1541 passing、0 failing;和為有限數之輸入新舊對拍逐位相同;機械變異檢查(改動行)53 個變異:殺 51(含補案後轉殺 1)、等價 2、逾時 0.

### 更早之驗證(2026-12-31,版本晚於 1.0.118)

- 外審兩條:費洛蒙改尺度之倍數分兩次乘(R-FIT-03)、`setpBracket` 於圍住最小值之同一輪步長溢位時回結果;新增 3 案,前者對修前 `src` 轉紅.

### op1853(2026-12-29,外審發現之修正輪)

- `npm test`(並行)1516 passing、0 failing(新增 6 個測試檔,擴充 `unit-adapter-state`、`unit-pheromone`、`unit-random-coverage`);`eslint src test --ext .mjs` 無錯誤.
- 修前紅:新增與擴充之 8 個檔 328 案對 1.0.117 之 `src` 紅 175,其餘為行為保持與現況釘住;39 處修正逐一改回皆轉紅.另補 `goldenSection` 起始範圍寬度溢位者回 `null`(修前為 `x: NaN`).
- 新舊對拍 7,309 案:評估序列、停止原因、評估次數於有效輸入逐位相同;差異只落在 README「version after 1.0.117」所列者;工具先植入 8 個差異全部驗出.
- 機械變異檢查(改動行)728 個變異:殺 717(含補案後轉殺 26)、等價 11(附哨兵或成對移除之證據)、逾時 0.

### 前一次驗證(op1744,2026-12-28,最佳解之記錄)

- `npm test`(並行)1227 passing、0 failing(新增 `unit-best-of-all` 8 案);`eslint src test --ext .mjs` 無錯誤.
- 修前紅:`unit-best-of-all` 之 5 個族群演算法案對 1.0.116 之 `src` 皆紅.
- 新舊對拍(1.0.116 對新版)10,500 案:評估序列、`hists`、停止原因與評估次數全同;最佳解變好 154 案、變差 0 案,且皆為全部評估之最小值.
- 手工變異 22 項皆轉紅,只改註解之對照項存活.

## 隨機來源可指定(R-RANDOM,`opt.random`)

- **範圍**:7 個 oml(`omlSA`、`omlTA`、`omlDE`、`omlRGA`、`omlHS`、`omlPSO`、`omlACO`)與局部搜尋所用之 `sdm` 各收選配之 `opt.random`(回傳 `[0,1)` 之函數);給了則該次呼叫之一切隨機取值(含局部搜尋內巢狀之 `sdm`/`omlSA`/`omlTA`、`ModeOutLimit` 為 `'Random'` 之越界重產、依權重挑選)只經它,結果與適應函數被呼叫之序列可重現;未給(`undefined`/`null`)行為不變.4 個 adapter 工廠不在範圍(仍用 `Math.random`).
- **做到哪裡**:`src/_random.mjs` 為單一出口;各入口以 `random: [kFun, undefined]` 宣告並以 `_makeRandom(random)` 建出口 `R`;輔助(`_genSolution`、`_randPickNeighbor`、`_modifyParameter`)以最後引數收 `R`(省略即預設),`_localSearch` 以 `{ random }` 轉給 `sdm`/`omlSA`/`omlTA`;`_pickByWeights` 之全無正權重後備改由已取得之 `rnd` 換算(分佈同).README 已補〈oml*〉一節(用法、選項、可重現之範例).
- **對應規則帳本**:`sgud/rule/rulebook_random.md`(R-RANDOM-01~06;站點全集、測試對應、已知限制).
- **對應測試**:`test/unit-random-oml.test.mjs`、`unit-random-helper.test.mjs`、`unit-random-coverage.test.mjs`(輔助 `test/tools/randomKit.mjs`).
- **已裁定不做(主控,Gitea #211)**:(1) 4 個 adapter 工廠不納入 `opt.random`(非死碼:為 R-PARAM 站點,有 25 個範例腳本與 21 個測試檔使用,使用方清單見 `rulebook_random.md` 已知限制 3);(2) 不另收 `opt.seed`,使用端自備產生器;(3) 產生器之回傳值不檢測;(4) 逐點變異之腳本不納入套件.
- **待辦(本案不做)**:類別型設計變數(值無大小次序,如數百個因子之序號).現以值之清單之索引做鄰近搜尋,各演算法之位置更新(`omlPSO` 之速度更新、`omlDE`/`omlRGA` 之算術疊加與 ±整數突變、`omlHS` 之音高調整、`omlSA`/`omlTA`/`sdm` 之 ±1 鄰點、預設局部搜尋 `'NelderMead'`)皆假設「索引相近即值相近」,類別型之索引差無意義,運算退化為近乎隨機之跳動而收斂差;只有 `omlACO` 之依費洛蒙選點不做索引算術.另預設局部搜尋 `'NelderMead'` 把各值當數字,`dps[i].values` 含非數字時整個呼叫以 `invalid params[0]: must be a valid number` reject(須改 `LocalSearchMethod`,如 `'None'`).可行方向(供評估):(a) `dps[i].kind`(預設 `'ordinal'`,行為不變;`'categorical'` 改用不依賴索引差之運算:離散化 PSO、均勻交叉與以突變率重抽、SA/TA/Neighbor 以重抽或交換取代 ±1,忽略 `ModeOutLimit`,局部搜尋之 `NelderMead`/`Gold` 對其跳過);(b) `dps[i].order`(各值之排序鍵)或 `dps[i].distance(a, b)`,使索引有意義而現有運算子不必改.二者可並存,與 `opt.random` 無相依(重抽同樣只經 `R`).出處:使用端建議(Gitea #211〈觀察〉).
- **最近一次驗證(2026-11-24)**:`npm test` 870 passing(既有 639 不改一字 + 新增 231:`unit-random-oml` 179、`unit-random-helper` 18、`unit-random-coverage` 34)、0 failing、0 pending(本庫並行 5 次與非並行 1 次;`npm pack` 發布包解開之目錄並行 2 次與非並行 1 次,掛解析守門);含隨機之新測試三檔各單獨連跑 20 次皆過;`eslint src test --ext .mjs` 無錯誤;逐點變異 176 個(取值點與轉傳點 114、入口與預設 19、`_pickByWeights` 後備 6、`_random.mjs` 內部 37),175 個由動態測試殺死、存活 1 個為等價變異(見 `rulebook_random.md`);未給時行為不變之前後對拍 384 次 0 處不同.`package.json` 之 `version` 本輪未改(發布由主控處理).
