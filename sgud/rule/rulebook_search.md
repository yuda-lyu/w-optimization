# 規則帳本:搜尋過程之數值與狀態

本檔記搜尋過程(適應值、界限、最佳解、候選值、回呼、費洛蒙、adapter 狀態、每代覆寫、收斂判定、輪數)之程式碼須長成什麼樣.輸入參數之檢測見 `rulebook_param.md`,隨機來源見 `rulebook_random.md`.

共通前提:**同一種子、有效輸入之結果不得改變**.使用端以固定種子重現既存結果,故修正只可影響「原本懸置、拋錯、回 `null` 或無限大」之情形,並以新舊對拍證明其餘逐位相同.另有晚於 1.0.120 之一輪修正,原本之結果為錯誤而非僅不佳,經裁定可改變結果,範圍以〈前提之例外〉一表為限;表列以外之輸入,結果、評估次數、評估點序列與亂數取用次數皆逐位不變.固定種子之評估次數、最佳解與路徑雜湊由 `test/unit-seed-regression.test.mjs` 釘住(期望值取自 1.0.115;7 個 `oml*` 含各局部搜尋,與 `sdm` 之三種模式,共 35 組);該檔轉紅即表示既存結果已變,不得以重產期望值處理,須先取得裁示.R-BEST-01 為唯一例外:評估序列與停止不變,只有原本遺失之較佳者改為回傳.

### 前提之例外(晚於 1.0.120)

| 規則 | 可改變之情形 | 理由 |
|---|---|---|
| R-BINARY-01 | `binarySearch` 之全部呼叫 | 原式只比較兩端與中點而丟掉含最小值之一側,最小值在內部之 800 題有 768 題求錯 |
| R-BFGS-01 | `limitBFGS` 之全部呼叫 | 單邊差分之梯度誤差大於預設收斂門檻,二次函數多不收斂 |
| R-NM-01 | `nelderMead` 之起點有非 0 而初始位移小於收斂門檻之分量;候選值為該量級而局部搜尋為 `'NelderMead'` 之族群演算法連帶改變 | 單純形一開始即可能視為收斂而原地結束 |
| R-GOLDEN-02 | 兩端皆低於內部,且 `xU` 較低 | 原本回傳較高之一端 |
| R-BRACKET-01 | 起點在界限外,或 `guess` 與 `fGuess` 原本不為同一點 | 於使用端所給範圍外評估;位置與函數值不相符 |
| R-FIT-04 | 現解與鄰點皆不可行;`sdm` 之 `OneGold`、`Gold` 另含現解不可行而只有一側可行之變數 | 兩者相減為 `NaN`,停在原處無法離開不可行區 |
| R-RGA-01 | `Np` 恰為交配運算子所需之親代數,或輪盤選擇之候選者皆不可行 | 同一子代之親代常為同一個體,交配無作用.27 格各 200 種子配對比較:12 格顯著較佳、2 格較差、13 格無顯著差異 |
| R-PSO-01 | 再搜尋得到較目前全域最佳更低之粒子 | 下一輪仍往舊的最佳處移動.6 題各 200 種子配對比較:勝 16、負 10 |

`test/unit-seed-regression.test.mjs` 之 35 組於該輪全數未變.`test/unit-best-of-all.test.mjs` 與 `unit-best-rejected` 之 `omlPSO` 雜湊依 R-PSO-01 更新,把該條改回即得原值.

## 規則

| 編號 | 規則 | 測試 |
|---|---|---|
| R-FIT-01 | 適應值為 `NaN`、`Infinity`、`-Infinity` 時一律視為最差,記為 `Infinity` 而繼續搜尋,不懸置、不拋錯.判定只在 `src/_penalizeFitness.mjs` 一處,於適應值進入演算法之各入口套用(站點全集見下);其後各處之比較與相減只會遇到有限數或 `Infinity`.非數字之回傳值(數字字串、`null`、`undefined`)不在本規則內,原樣使用 | `test/unit-fitness-worst.test.mjs` |
| R-FIT-02 | 求最小值之初始最佳值用 `Infinity` 或第一個候選,不寫死界限(如 `1e20`);任何有效輸入皆取得到候選.沒有做過任何搜尋即結束者,最佳解為起點 | `test/unit-large-values.test.mjs` |
| R-FIT-03 | 費洛蒙之建立與更新只在 `src/_pheromone.mjs`(`omlACO` 與 `_adapterACO` 共用).沉積值 `exp(1 - fitness)` 溢位時改存相對值(先減去最大指數再取指數),使有限之適應值不得到無限大之權重;改尺度之倍數分兩次乘,倍數本身下溢而縮放後仍可表示之值不得成為 0;未溢位者走原式,逐位不變.`_pickByWeights` 之權重總和為 `Infinity` 時先以最大權重正規化再挑.更新率為 0,或各列皆對應不到候選者,不改變任何狀態(含尺度 `logScale`) | `test/unit-pheromone.test.mjs` |
| R-FIT-04 | 兩適應值之差一律經 `_penalizeFitness.mjs` 之 `_diffFitness`,兩者皆為 `Infinity` 時取 0(視為等高),不直接相減.用於 SA、TA(含 adapter)之接受判定、`sdm` 之改善量與 `omlRGA` 之輪盤權重(站點見下) | `test/unit-oml-moves.test.mjs`、`unit-fitness-worst` |
| R-BEST-01 | 回傳之 `bestSolution` 為全部已評估者中適應值最小者(全為 `Infinity` 者除外;只比較有限數,`funFit` 回數字字串等非數字者不計).5 個族群演算法改寫 `bestSolution` 只經 `updateBest`,每代於再搜尋與強制探索之後、停止判斷之前呼叫一次(兩者不變更該代之最佳個體);`omlACO` 之 `Na` 為 1 時強制探索會取代該個體,故其前另呼叫一次.連續未更新次數以 `fitnessLoop`(每代再搜尋之前之最小值)比較,不以 `bestSolution` 比較,使評估序列與停止時機不受影響.新增會評估適應函數之步驟者,須排在該次 `updateBest` 之前.**是否被採用無關**:①5 個族群演算法與 `sdm` 於 `calcFitness` 內以 `_keepLowest` 記下已評估之最小者(`sLow`),更新最佳解時一併比較,補計局部搜尋未走到之較低鄰點(多個鄰點之改善量相同者);嚴格較低者才改取 `sLow`,同值者仍取族群或路徑中之一者;`_localSearch.mjs` 用 `_sdm` 之路徑終點而不用補計後之最佳解,使後續序列不變.②`omlTA` 之門檻為負時,未被採用之較佳鄰點計入最佳解,連續未更新次數仍以現解歷來之最小值(`fitnessLoop`)計.`omlSA` 之改善必採用,無此情形 | `test/unit-best-of-all.test.mjs`(8 個函數各 200 題,`omlPSO` 1,500 題;評估次數與序列雜湊之期望值取自 1.0.116)、`test/unit-best-rejected.test.mjs`(負門檻、多數點不可行、最小值不只一點之題;雜湊與所選之點取自 1.0.117)、`test/unit-callback-await.test.mjs`(`funEndLoop` 之 `best` 於同一輪更新) |
| R-VALUE-01 | 候選值可為任意值,一律維持 `dps[i].values[ind]` 之同一參照,不複製:解之複製只經 `src/_cloneSolution.mjs`(複製結構而不複製鍵 `value` 之值),不得對解用 `cloneDeep`.`opt.initSolution` 之 `value` 以 `_takeValues` 依 `ind` 自 `dps` 取 | `test/unit-value-identity.test.mjs` |
| R-CALLBACK-01 | 使用端之回呼(`funGetBetter`、`funEndLoop`、`funGenerationBefore`、`funGenerationAfter`)一律 `await` 後才繼續,拋錯或拒絕即整次以同一原因拒絕;交給回呼者為複本(候選值除外),回呼改寫所收到之物件不影響搜尋.`funGetBetter` 之第 2 引數為該輪之序號(自 0 起) | `test/unit-callback-await.test.mjs`、`unit-value-identity` |
| R-CALLBACK-02 | 交給適應函數之陣列為複本:適應函數改寫或保留所收到之陣列,不影響搜尋與結果.`cobyla`、`limitBFGS`、`nelderMead` 以 `.slice()` 交付;7 個 `oml*` 與 `sdm` 每次以 `map(_s.ps, 'value')` 產生新陣列(候選值本身不複製,R-VALUE-01);`goldenSection`、`goldenSectionLiberate`、`setpBracket`、`binarySearch` 只傳數字;adapter 之 `suggest` 回新物件.**刻意不套**:`opt.calcFitness` 所收之解與其回傳之 `ps` 依契約即為採用者,不複製 | `test/unit-searchnd-minimum.test.mjs` |
| R-ADAPTER-01 | 4 個 adapter 自留 `schema` 之複本(`_validateSchema` 回傳者),`getSchema`、`getPheromones`、`getMemory`、`getCurrent`、`getBestEver` 回複本;外部改動不影響內部狀態.候選值本身不複製(維持同一參考,`params` 之反查以同值判定) | `test/unit-adapter-state.test.mjs` |
| R-ADAPTER-02 | `_adapterSA`、`_adapterTA` 之 `feedback` 沒有待回饋之提案(未經 `suggest`,或重複呼叫)時,由 `params` 反推指標並走一般之接受判定;對應不到候選值者不更新狀態,`_adapterHS` 亦同;`_adapterACO` 各參數之費洛蒙互不相依,只略過對應不到之參數.`bestEver` 只會變好,為全部已回饋者中最小者(`_adapterTA` 含因負門檻而未採用者) | 同上、`test/unit-best-rejected.test.mjs` |
| R-ADAPTER-03 | `params` 之鍵名由使用端決定,可與 `Object.prototype` 之成員同名:指標與 `params` 之互轉只經 `src/_schemaParams.mjs`,寫入用 wsemi `setOwnKey`,讀取只認自有鍵 | `test/unit-adapter-state.test.mjs` |
| R-GEN-01 | `funGenerationBefore` 回傳之覆寫只及於該代:每代之 `params` 由使用端給之超參數(`paramsGiven`)與該代之動態值重新組成,不以上一代覆寫後之變數為底 | `test/unit-generation-before.test.mjs` |
| R-GEN-02 | 覆寫後以與入口同一張下限表、同一則訊息(`errMin`)重檢族群大小,不足者於該代評估之前拒絕.可覆寫之鍵與相依見下表;新增可覆寫之鍵而與他鍵相依者須補入重檢 | `test/unit-override-min.test.mjs` |
| R-GOLDEN-01 | `goldenSection` 有無結果以區間是否收斂判定,不以迭代次數判定;收斂區間之內點適應值非數字(含 `NaN`)者,或起始範圍之寬度超出數值上限而位置不是有限數者為 `null`.兩端皆有限而其和溢位者,位置以兩端各半相加;和為有限數者維持 `0.5 * (xU + xL)`,逐位不變;兩內點適應值之平均亦同.`y` 為兩內點適應值之平均而非 `x` 處之值(只寫明,改動會改變下游既有結果).呼叫端須處理 `null`:`goldenSectionLiberate` 照回 `null`,`limitBFGS` 以固定字串拒絕 | `test/unit-golden-result.test.mjs` |
| R-GOLDEN-02 | `goldenSection` 之兩端皆低於內部時回傳較低之一端,等高取 `xL`;只有一端較低者回該端 | `test/unit-search1d-minimum.test.mjs` |
| R-BINARY-01 | `binarySearch` 對 `[xMin,xMax]` 內單谷(先降後升、只降、只升)之函數須求得最小值位置.任一時刻保留已評估之最低點與其左右相鄰點,每輪於較寬一側、距最低點為該側寬度 0.382 倍處多評估一點,區間只往最低點兩側縮小;相鄰點等高時只縮小該點之外側,不丟掉兩點之間.回傳全部已評估中最低者,最小值在端點者恰為該端點.`opt.delta` 為收斂之區間寬度(未給為初始寬度之 1e-9 倍),達 `opt.maxIterations` 仍未收斂回 `null`;函數值非有限數視為最差,沒有任何有限值回 `null`;`xMin` 大於 `xMax` 者互換 | 同上 |
| R-BFGS-01 | `limitBFGS` 之梯度為中央差分,分母用兩點之實際距離 `(x+delta)-(x-delta)` 而不用 `2*delta`.左側為非有限數而右側為有限數者,改以 `x` 處計單邊差分;較低之一側恰等於目前最低值者(平底之邊緣)該分量取 0,否則於平底兩端來回至迭代上限.起點即收斂者另評估 1 次起點以取得 `y` | `test/unit-searchnd-minimum.test.mjs` |
| R-NM-01 | `nelderMead` 初始單體之位移(絕對值)小於 `minTolerance` 與 `delta` 之較小者時改用 `delta`;其餘維持原式.取較小者之理由:`delta` 不大於原位移時,改用它只會使單體更小 | 同上 |
| R-BRACKET-01 | `setpBracket` 之起點落在 `opt.min`、`opt.max` 之外者先夾入,任何評估皆在範圍內(`min` 大於 `max` 者無範圍可夾,不處理);`guess` 與 `fGuess` 為同一點,即已評估之最低者 | `test/unit-search1d-minimum.test.mjs` |
| R-RGA-01 | `omlRGA` 之 `runSelection` 有未被排除之候選時,必回未被排除者:連續抽到被排除者時往後取第一個未排除者;競爭式選擇之候選少於 2 個時由唯一者勝出.輪盤選擇之權重為 1/(適應值與最低者之差 + 1),皆不可行時權重相等.抽得到者之亂數取用次序不變 | `test/unit-oml-moves.test.mjs` |
| R-TA-01 | `omlTA` 之門檻逐輪計算(`makeThreshold`),不預先配置與 `Nl` 等長之陣列;各輪之值與逐項列出者逐位相同 | 同上 |
| R-PSO-01 | `omlPSO` 凡重產或改善粒子之步驟(移民、局部搜尋、再搜尋)之後,全域最佳 `gs` 須與 `particles[0]` 同步 | 同上、`test/unit-best-of-all.test.mjs` |
| R-LOOP-01 | 各函數之迭代上限與實際執行之輪數以下表為準,只寫明而不更動程式(改動會改變固定種子之結果).JSDoc、README〈Iteration limits〉與本表須一致 | `test/unit-loop-counts.test.mjs` |

## 各函數之輪數(R-LOOP-01)

| 函數 | 上限之鍵 | 上限為 N 時至多執行 | 達上限時 |
|---|---|---|---|
| `omlSA`、`omlPSO`、`omlACO` | `Nl` | N + 1 輪(序號 0 至 N) | resolve,`stopNl` 為 N |
| `omlDE`、`omlRGA` | `Ng` | N + 1 代(序號 0 至 N) | resolve,`stopNg` 為 N |
| `omlHS` | `Ni` | N + 1 次(序號 0 至 N) | resolve,`stopNi` 為 N |
| `omlTA` | `Nl` | N 輪(序號 0 至 N - 1) | resolve,`stopNl` 為 N |
| `goldenSection` | `maxIterations` | 縮減區間 N - 1 次 | 區間未收斂者 resolve `null`,已收斂者 resolve 結果(R-GOLDEN-01) |
| `binarySearch` | `maxIterations` | 檢查 N 輪,每輪未收斂者多評估 1 點後再檢查,故至多評估 N + 2 點(預設 `delta` 約需 45 輪) | 回 `null` |
| `nelderMead` | `maxIterations` | N 輪 | resolve 當時之最佳點 |
| `limitBFGS` | `maxIterations` | 方向搜尋 N + 2 次 | reject |
| `cobyla` | `maxIterations` | 評估 N 次 | reject |

`funEndLoop` 於停止之那一輪不呼叫:因 `NContiguous`、`NCore` 停止者 4 個函數皆然,達 `Nl` 者 `omlSA`、`omlPSO`、`omlACO` 亦然;`omlTA` 於下一輪之開頭才比對 `Nl`,故達 `Nl` 而停止時各輪皆呼叫.`funGenerationBefore` 與 `funGenerationAfter` 每代皆呼叫.`hists` 另含初始一筆.`opt.NCore` 只於每輪(每代)結束時比對,不中途截斷,實際評估次數會超過(JSDoc 與 README 已寫明,程式不改).

## `funGenerationBefore` 可覆寫之鍵(R-GEN-01、R-GEN-02)

| 函數 | 可覆寫之鍵 | 與他鍵之相依 | 重檢 |
|---|---|---|---|
| `omlDE` | `deCrossoverFactor`、`deF`、`deLanda`、`deMutation`、`ModeOutLimit`、`LocalSearchMethod` | `Np` ≥ `deMutation` 所需 | 每代 |
| `omlRGA` | `rgaMutationRate`、`rgaSelection`、`rgaCrossover`、`rgaMutation`、`rgaElitism`、`ModeOutLimit`、`LocalSearchMethod` | `Np` ≥ `rgaCrossover` 所需 | 每代 |
| `omlHS` | `hsHMCR`、`hsPAR`、`hsHMC`、`hsPA`、`ModeOutLimit`、`LocalSearchMethod` | `Ns` ≥ `hsHMC` 所需 | 每代 |
| `omlPSO` | `psoC1`、`psoC2`、`psoBeta`、`psoGamma`、`psoInertiaMin`、`ModeOutLimit`、`LocalSearchMethod` | 無 | 不需 |
| `omlACO` | `acoExploitationRate`、`acoAlpha`、`acoRo`、`ModeOutLimit`、`LocalSearchMethod` | 無 | 不需 |
| `omlSA`、`omlTA` | 無此回呼 | | |

族群大小(`Np`、`Ns`、`Na`)不可覆寫.覆寫值本身之種類不檢(`rulebook_param.md`〈已知不修〉1).

## 依另一選項才有作用之選項(R-DOC-01)

各選項之生效條件寫於該選項之 JSDoc,並與 README〈Common options〉一致;示範、README 與測試只給各函數宣告之鍵(未宣告之鍵依規格忽略而不報錯,寫錯鍵名不會有任何訊息).

| 選項 | 函數 | 生效條件 | 依據 |
|---|---|---|---|
| `NRepeat` | 5 個族群演算法 | `UseRepeat` 為 true | `UseRepeat && iContinue >= NContiguous && iRepeat < NRepeat` |
| 各 `...Dynamic` | 5 個族群演算法 | 對應之 `...Start` 與 `...End` 不同 | `_dynamicValue.mjs` 之首個判斷 |
| `ModeOutLimit` | `omlACO` | `LocalSearchMethod` 為 `'Neighbor'`、`'TA'`、`'SA'` | 螞蟻自候選清單選點;`_localSearch.mjs` 只轉給 `_sdm`、`omlSA`、`omlTA` |
| 同上 | `sdm` | `sdmMode` 為 `'Neighbor'` | `sdmGold` 固定用 `'Limit'` |
| 同上 | `omlDE`、`omlRGA`、`omlHS`、`omlPSO` | 無(本體亦使用);局部搜尋之適用同 `omlACO` | 各檔之 `_modifyParameter(` |
| `deLanda...` | `omlDE` | `deMutation` 為 7 字元之 4 種 | `size(deMutation) === 7` |
| `rgaSelection` | `omlRGA` | `rgaCrossover` 不是 `'Guiding Function'` | 該分支不呼叫 `runSelection` |
| `rgaMutation` | `omlRGA` | 依突變率抽中之變數 | `runMutation` |
| `UseImmigration`、`LocalSearchMethod` | `omlHS` | 每 `Ns` 次迭代執行 1 次 | `(i + 1) % Ns === 0` |
| `hsHMC`、`hsPAR...` | `omlHS` | 依 HMCR 取自記憶之變數 | `runHMCImpro` |
| `hsPA` | `omlHS` | 同上且依 PAR 抽中 | 同上 |
| `UseForcedExplore` | `omlACO` | 該代沒有執行再搜尋 | `else if (UseForcedExplore)` |
| `NCore` | `omlSA`、`omlTA` | 沒有給 `calcFitness` | 次數只在內建之計算函數累加 |
| `x`、`delta`、`dxR` | `goldenSectionLiberate` | `min` 與 `max` 沒有皆給 | 皆給時不呼叫 `setpBracket` |
| `funLog` | 全部 | `debug` 為 true | wsemi `getOptReader` |

## 站點全集與盤點指令(可重跑)

```
# R-FIT-01 適應值之入口(預期 18 處: 5 個族群演算法之 calcFitness 各 1; sdm、omlSA、omlTA 之內建 calcFitness、注入之 calcFitness、initSolution 各 3; 4 個 adapter 之 feedback 各 1)
git grep -n --untracked "_penalizeFitness(" -- src ":!src/_penalizeFitness.mjs"
# R-FIT-04 兩適應值之差(預期第一式 7 處: omlSA、omlTA、_adapterSA、_adapterTA、omlRGA 各 1、sdm 2; 第二式即直接相減者 0 處)
git grep -n --untracked "_diffFitness(" -- src ":!src/_penalizeFitness.mjs"
git grep -n --untracked -E "\.fitness - |fitness - current" -- src
# R-CALLBACK-02 交給適應函數之複本(預期 3 處: cobyla、limitBFGS、nelderMead)
git grep -n --untracked -E "fun\((ps|params)\.slice\(\)\)" -- src
# R-PSO-01 全域最佳之同步(預期 4 處: 移動、移民、局部搜尋、再搜尋)
git grep -n --untracked "if (gs.fitness >" -- src/omlPSO.mjs
# R-FIT-02 寫死之界(預期 5 處, 皆為刻意之界限, 見下表)
git grep -n --untracked -E "\b1e[0-9]{2,}\b|\b32768\b|, 10000\), psoInertiaMin" -- src | grep -v -E ":[0-9]+:\s*(\*|//)"
# R-FIT-03 費洛蒙更新(預期: 建立 2 處、更新 2 處, 皆在 omlACO 與 _adapterACO)
git grep -n --untracked -E "_(create|update)Pheromone\(" -- src ":!src/_pheromone.mjs"
# R-ADAPTER-01 schema 之複本(預期: 4 個 adapter 各取 c.vs[0] 一次、getSchema 各回複本一次)
git grep -n --untracked -E "schema = c\.vs\[0\]|_copySchema\(schema\)" -- "src/_adapter*.mjs"
# R-BEST-01 最佳解之更新(預期: omlACO 9 行, 其餘 4 個族群演算法各 8 行, omlTA 4 行, 各含註解)
git grep -c --untracked -E "updateBest|fitnessLoop" -- src
# R-BEST-01 已評估之最小者(預期 7 處: 5 個族群演算法之 calcFitness 各 1、sdm 之內建與注入之 calcFitness 各 1)
git grep -n --untracked "= _keepLowest(" -- src
# R-VALUE-01 解之複製(預期 cloneDeep( 11 處, 皆非解: limitBFGS 之初始變數組 1、族群演算法交給回呼之超參數 params 各 2)
git grep -n --untracked "cloneDeep(" -- src
# R-VALUE-01 initSolution 之取值(預期 3 處: omlSA、omlTA、sdm)
git grep -n --untracked "= _takeValues(" -- src
# R-CALLBACK-01 回呼之呼叫(預期第一式 21 處, 第二式即未等待者 0 處)
git grep -n --untracked -E "fun(GetBetter|EndLoop|GenerationBefore|GenerationAfter)\(" -- src
git grep -n --untracked -E "fun(GetBetter|EndLoop|GenerationBefore|GenerationAfter)\(" -- src | grep -v await
# R-GEN-02 下限之檢測(預期 6 處: omlDE、omlRGA、omlHS 之入口與每代各 1)
git grep -n --untracked "Promise.reject(errMin)" -- src
# R-ADAPTER-03 params 之互轉(預期 11 處, 皆在 4 個 adapter)
git grep -n --untracked -E "_indToParams\(|_paramsToInd\(" -- src ":!src/_schemaParams.mjs"
# R-GEN-01 每代由使用端之超參數重組(預期: omlRGA、omlHS、omlPSO、omlACO 各宣告 1 次、展開 1 次; omlDE 以區域變數達成同一結果)
git grep -n --untracked "paramsGiven" -- src
```

| 寫死之界 | 判準 |
|---|---|
| `_optDecl.mjs` 之 `setpBracket` 之 `opt.min`、`opt.max` 預設 `-1e20`、`1e20` | 刻意不套:JSDoc 載明之搜尋範圍預設值,使用端可指定 |
| `sdm.mjs` 之 `rDistanceMax` 上限 `32768`(2 處) | 刻意不套:步長之上限,非最佳值之初始值;改動會改變既有結果 |
| `omlPSO.mjs` 之慣性權重上限 `10000` | 刻意不套:演算法參數之夾取 |

### 刻意不套 R-FIT-01 之處

- 連續變數之函數(`limitBFGS`、`nelderMead`、`cobyla`、`goldenSection`、`goldenSectionLiberate`、`setpBracket`、`binarySearch`):皆有迭代上限或既有之 reject,適應函數回 `NaN` 或 `±Infinity` 時不懸置;其中 `limitBFGS` 之梯度範數非有限即 reject(R-PARAM-12),`binarySearch` 自行視為最差(R-BINARY-01).其餘改為視作最差會改變其既有結果.
- `_localSearch.mjs`:現解由已套用之 `calcFitness` 取得,不另判.

### 已知限制

1. 費洛蒙改存相對值後,相差約 745 以上之指數下溢為 0,視同尚無費洛蒙.
2. `sdm` 之 `OneGold`、`Gold` 於現解不可行時,改善量皆為無限大而無從比大小,只取各變數之改善方向.
3. `setpBracket` 沒有迭代上限,靠步長逐次放大(`opt.dxR` 大於 1)圍住最小值或走到 `opt.min`、`opt.max` 而結束,步長先溢位而仍未圍住者回 `null`;`opt.dxR` 小於或等於 1 而函數持續遞減或為常數時可能長時間不結束(README〈Iteration limits〉已載明,程式未改).
4. `limitBFGS` 求不得結果(多為拒絕)之情形,README〈What the continuous searches can and can not do〉已載明:①兩側斜率不等之折點、絕對值之和等不可微者,與最小值距不可行區約 `opt.delta` 以內者;②適應函數帶 1e-9 量級之相對雜訊,梯度之雜訊大於預設門檻;③變數尺度遠離 1(谷寬約 1e-6 或 1e6):方向搜尋與收斂門檻皆為絕對值;④預設 `delta` 下變數約 1.4e11 以上,`x+delta` 與 `x-delta` 為同一數;⑤Rosenbrock 5、10 維分別為 10 題成功 8、7.
5. `nelderMead` 之 `minErrorDelta`、`minTolerance` 為絕對值,起點處函數平坦時原地結束;3 維以上之折點函數、5 維以上之平底函數與 Rosenbrock 函數成功率低(原樣各 10 題:折點 3 維 6、5 維 0;平底 5 維 2;Rosenbrock 5 維 6、10 維 0).改善須另加重啟等策略,不屬缺陷修正.
6. `binarySearch` 對非單谷之函數不保證;最小值附近之 `x` 精度受函數值之浮點精度限制(二次函數約為尺度之 1e-8 倍).
