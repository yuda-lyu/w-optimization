# 規則帳本:搜尋過程之數值與狀態

本檔記搜尋過程(適應值、界限、費洛蒙、adapter 狀態、每代覆寫、輪數)之程式碼須長成什麼樣.輸入參數之檢測見 `rulebook_param.md`,隨機來源見 `rulebook_random.md`.

共通前提:**同一種子、有效輸入之結果不得改變**.使用端以固定種子重現既存結果,故修正只可影響「原本懸置、拋錯、回 `null` 或無限大」之情形,並以新舊對拍證明其餘逐位相同.固定種子之評估次數、最佳解與路徑雜湊由 `test/unit-seed-regression.test.mjs` 釘住(期望值取自 1.0.115;7 個 `oml*` 含各局部搜尋,與 `sdm` 之三種模式,共 35 組);該檔轉紅即表示既存結果已變,不得以重產期望值處理,須先取得裁示.R-BEST-01 為唯一例外:評估序列與停止不變,只有原本遺失之較佳者改為回傳.

## 規則

| 編號 | 規則 | 測試 |
|---|---|---|
| R-FIT-01 | 適應值為 `NaN`、`Infinity`、`-Infinity` 時一律視為最差,記為 `Infinity` 而繼續搜尋,不懸置、不拋錯.判定只在 `src/_penalizeFitness.mjs` 一處,於適應值進入演算法之各入口套用(站點全集見下);其後各處之比較與相減只會遇到有限數或 `Infinity`.非數字之回傳值(數字字串、`null`、`undefined`)不在本規則內,原樣使用 | `test/unit-fitness-worst.test.mjs` |
| R-FIT-02 | 求最小值之初始最佳值用 `Infinity` 或第一個候選,不寫死界限(如 `1e20`);任何有效輸入皆取得到候選.沒有做過任何搜尋即結束者,最佳解為起點 | `test/unit-large-values.test.mjs` |
| R-FIT-03 | 費洛蒙之建立與更新只在 `src/_pheromone.mjs`(`omlACO` 與 `_adapterACO` 共用).沉積值 `exp(1 - fitness)` 溢位時改存相對值(先減去最大指數再取指數),使有限之適應值不得到無限大之權重;未溢位者走原式,逐位不變.`_pickByWeights` 之權重總和為 `Infinity` 時先以最大權重正規化再挑 | `test/unit-pheromone.test.mjs` |
| R-BEST-01 | 回傳之 `bestSolution` 為全部已評估者中適應值最小者(全為 `Infinity` 者除外).5 個族群演算法改寫 `bestSolution` 只經 `updateBest`,每代於再搜尋與強制探索之後、停止判斷之前呼叫一次(兩者不變更該代之最佳個體);`omlACO` 之 `Na` 為 1 時強制探索會取代該個體,故其前另呼叫一次.連續未更新次數以 `fitnessLoop`(每代再搜尋之前之最小值)比較,不以 `bestSolution` 比較,使評估序列與停止時機不受影響.新增會評估適應函數之步驟者,須排在該次 `updateBest` 之前 | `test/unit-best-of-all.test.mjs`(8 個函數各 200 題,`omlPSO` 1,500 題;評估次數與序列雜湊之期望值取自 1.0.116) |
| R-ADAPTER-01 | 4 個 adapter 自留 `schema` 之複本(`_validateSchema` 回傳者),`getSchema`、`getPheromones`、`getMemory`、`getCurrent`、`getBestEver` 回複本;外部改動不影響內部狀態.候選值本身不複製(維持同一參考,`params` 之反查以同值判定) | `test/unit-adapter-state.test.mjs` |
| R-ADAPTER-02 | `_adapterSA`、`_adapterTA` 之 `feedback` 沒有待回饋之提案(未經 `suggest`,或重複呼叫)時,由 `params` 反推指標並走一般之接受判定;對應不到候選值者不更新狀態.`bestEver` 只會變好 | 同上 |
| R-GEN-01 | `funGenerationBefore` 回傳之覆寫只及於該代:每代之 `params` 由使用端給之超參數(`paramsGiven`)與該代之動態值重新組成,不以上一代覆寫後之變數為底 | `test/unit-generation-before.test.mjs` |
| R-LOOP-01 | 各函數之迭代上限與實際執行之輪數以下表為準,只寫明而不更動程式(改動會改變固定種子之結果).JSDoc、README〈Iteration limits〉與本表須一致 | `test/unit-loop-counts.test.mjs` |

## 各函數之輪數(R-LOOP-01)

| 函數 | 上限之鍵 | 上限為 N 時至多執行 | 達上限時 |
|---|---|---|---|
| `omlSA`、`omlPSO`、`omlACO` | `Nl` | N + 1 輪(序號 0 至 N) | resolve,`stopNl` 為 N |
| `omlDE`、`omlRGA` | `Ng` | N + 1 代(序號 0 至 N) | resolve,`stopNg` 為 N |
| `omlHS` | `Ni` | N + 1 次(序號 0 至 N) | resolve,`stopNi` 為 N |
| `omlTA` | `Nl` | N 輪(序號 0 至 N - 1;門檻陣列之長度為 N) | resolve,`stopNl` 為 N |
| `goldenSection` | `maxIterations` | 縮減區間 N - 1 次 | resolve `null` |
| `binarySearch` | `maxIterations` | 檢查 N 輪 | 回 `null` |
| `nelderMead` | `maxIterations` | N 輪 | resolve 當時之最佳點 |
| `limitBFGS` | `maxIterations` | 方向搜尋 N + 2 次 | reject |
| `cobyla` | `maxIterations` | 評估 N 次 | reject |

`funEndLoop` 於停止之那一輪不呼叫;`funGenerationBefore` 與 `funGenerationAfter` 每代皆呼叫.`hists` 另含初始一筆.

## 站點全集與盤點指令(可重跑)

```
# R-FIT-01 適應值之入口(預期 18 處: 5 個族群演算法之 calcFitness 各 1; sdm、omlSA、omlTA 之內建 calcFitness、注入之 calcFitness、initSolution 各 3; 4 個 adapter 之 feedback 各 1)
git grep -n --untracked "_penalizeFitness(" -- src ":!src/_penalizeFitness.mjs"
# R-FIT-02 寫死之界(預期 5 處, 皆為刻意之界限, 見下表)
git grep -n --untracked -E "\b1e[0-9]{2,}\b|\b32768\b|, 10000\), psoInertiaMin" -- src | grep -v -E ":[0-9]+:\s*(\*|//)"
# R-FIT-03 費洛蒙更新(預期: 建立 2 處、更新 2 處, 皆在 omlACO 與 _adapterACO)
git grep -n --untracked -E "_(create|update)Pheromone\(" -- src ":!src/_pheromone.mjs"
# R-ADAPTER-01 schema 之複本(預期: 4 個 adapter 各取 c.vs[0] 一次、getSchema 各回複本一次)
git grep -n --untracked -E "schema = c\.vs\[0\]|_copySchema\(schema\)" -- "src/_adapter*.mjs"
# R-BEST-01 最佳解之更新(預期: omlACO 8 行, 其餘 4 個各 7 行, 各含註解 2 行)
git grep -n --untracked -E "updateBest|fitnessLoop" -- src
# R-GEN-01 每代由使用端之超參數重組(預期: omlRGA、omlHS、omlPSO、omlACO 各宣告 1 次、展開 1 次; omlDE 以區域變數達成同一結果)
git grep -n --untracked "paramsGiven" -- src
```

| 寫死之界 | 判準 |
|---|---|
| `_optDecl.mjs` 之 `setpBracket` 之 `opt.min`、`opt.max` 預設 `-1e20`、`1e20` | 刻意不套:JSDoc 載明之搜尋範圍預設值,使用端可指定 |
| `sdm.mjs` 之 `rDistanceMax` 上限 `32768`(2 處) | 刻意不套:步長之上限,非最佳值之初始值;改動會改變既有結果 |
| `omlPSO.mjs` 之慣性權重上限 `10000` | 刻意不套:演算法參數之夾取 |

### 刻意不套 R-FIT-01 之處

- 連續變數之函數(`limitBFGS`、`nelderMead`、`cobyla`、`goldenSection`、`goldenSectionLiberate`、`setpBracket`、`binarySearch`):皆有迭代上限或既有之 reject,適應函數回 `NaN` 或 `±Infinity` 時不懸置;其中 `limitBFGS` 之梯度範數非有限即 reject(R-PARAM-12).改為視作最差會改變其既有結果.
- `_localSearch.mjs`:現解由已套用之 `calcFitness` 取得,不另判.

### 已知限制

1. 現解之適應值為 `Infinity` 時,`omlSA` 與 `omlTA` 只在鄰點為有限值時移動(`Infinity - Infinity` 非數字,不接受);整個鄰域皆不可行時停在原處,由 `NContiguous` 或 `Nl` 結束.
2. 費洛蒙改存相對值後,相差約 745 以上之指數下溢為 0,視同尚無費洛蒙.
3. `sdm` 之 `OneGold`、`Gold` 於現解不可行時,改善量皆為無限大而無從比大小,只取各變數之改善方向.現解不可行而只有一側可行之變數,方向分量維持為 0(1.0.115 之行為),該側鄰點仍列入最佳解之比較.
4. `setpBracket` 沒有迭代上限,靠步長逐次放大(`opt.dxR` 大於 1)圍住最小值或走到 `opt.min`、`opt.max` 而結束,步長先溢位者回 `null`;`opt.dxR` 小於或等於 1 而函數持續遞減或為常數時可能長時間不結束(README〈Iteration limits〉已載明,程式未改).
