# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

## 索引

| 類型 | 檔 | 內容 |
|---|---|---|
| R-PARAM 輸入參數之檢測 | `sgud/rule/rulebook_param.md` | 全部入口(17 個匯出函數與 4 個 adapter 工廠)之一般參數與 opt 之種類、失敗通道、訊息、轉換、站點全集與測試矩陣;上位規格 跨套件規格〈輸入參數之檢測機制〉 |
| R-FIT、R-BEST、R-VALUE、R-CALLBACK、R-ADAPTER、R-GEN、R-GOLDEN、R-LOOP、R-BINARY、R-BFGS、R-NM、R-BRACKET、R-RGA、R-TA、R-PSO 搜尋過程之數值與狀態 | `sgud/rule/rulebook_search.md` | 適應值為 `NaN`、`±Infinity` 時之處置(單一處)、不寫死初始界限、最佳解之記錄、候選值維持同一參照、回呼之等待、費洛蒙之更新與溢位、adapter 之狀態與複本、`funGenerationBefore` 之覆寫範圍與下限、`goldenSection` 有無結果之判定、各函數實際執行之輪數、一維與梯度搜尋須求得之最小值、起點與初始單體、親代之選擇、再搜尋後之全域最佳、各函數做不到之情形 |
| R-RANDOM 隨機來源可指定(`opt.random`) | `sgud/rule/rulebook_random.md` | oml 系列(omlSA、omlTA、omlDE、omlRGA、omlHS、omlPSO、omlACO)與局部搜尋用之 sdm:一次呼叫之一切隨機取值只經呼叫端給定之函數(結果可重現);未給時行為不變;各取值點與轉傳點之全集、測試對應、已知限制 |
