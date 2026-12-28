import randomIntRange from 'wsemi/src/randomIntRange.mjs'
import { kNum, kObj, kFit, chkParams } from './_checkParam.mjs'
import { kSchema, _copySchema } from './_validateDps.mjs'
import _pickByWeights from './_pickByWeights.mjs'
import _penalizeFitness from './_penalizeFitness.mjs'
import { _createPheromone, _updatePheromone } from './_pheromone.mjs'


//_adapterACO, ACO meta-optimizer 工廠
//用於把 ACO 機制(pheromone 加權抽選 + fitness 強化)作為「**控制器**」接入任意最佳化方法之
//funXxxBefore / funXxxAfter 兩個自適應接口。
//
//演算法對映: 對齊 omlACO 之 runBehavior + pheromoneUpdate 邏輯(凸組合公式 + Exploitation/Exploration
//定義同 ACO 標準理論),不採用 VB AE_ACO_Support_* 之累加公式與顛倒命名。
//
//schema: caller 提供, 列出要 adapt 的超參數 (D1 風格 — 完全由 caller 控制顆粒度)
//格式同 dps: { name: string, values: Array }
//  - 數值型參數: values = 預先離散化的數列, 例 w.rang(0, 2, 21) = [0, 0.1, ..., 2.0]
//  - 列舉型參數: values = enum 陣列, 例 ['1R2RR', '1B2RR', ...]
//caller 完全控制離散化顆粒度與候選清單
//
//opt:
//  acoExploitationRate: number, 開發(按 pheromone 加權選有 pheromone 者) vs 探索(隨機選沒 pheromone 者)比例, 預設 0.8
//  acoAlpha:            number, pheromone 更新率(凸組合 (1-α)·old + α·reward), 預設 0.1
//
//API:
//  suggest()                     —抽一組 params 物件, 對應 omlACO 單一螞蟻路徑
//  feedback(params, fitness)     —用 fitness 強化 params 對應之 pheromone 位置
//  getPheromones()               —讀目前 pheromone 二維陣列之複本 (除錯/觀察用); fitness 約 -709 以下使沉積值溢位後改為相對值, 只有同列之比例有意義
//  getSchema()                   —讀目前 schema 之複本 (除錯/觀察用)
//
//種類(dspec 輸入參數之檢測機制), 輸入無效時同步 throw Error(訊息格式 `invalid <名稱>: must be <種類描述>`, 不含輸入值):
//  schema                 非空陣列, 元素為一般物件 { name, values }: name 為非空字串且不得重複, values 為非空陣列(候選值, 任意值)
//  opt                    一般物件, undefined、null 與非一般物件(陣列、函數、數字、字串、類別實例等)視為未給; 各鍵給了而不符種類即無效, 不改用預設
//  opt.acoExploitationRate, opt.acoAlpha   有效數字(數字字串轉換後使用)
//  feedback(params, fitness)  params 為一般物件; fitness 為適應函數值(數字或數字字串, 轉換後使用, 另收 +-Infinity 作為懲罰值)
function _adapterACO(schema, opt = {}) {

    //check, 檢測之值即使用之值
    let c = chkParams([[schema, 'schema', kSchema]], opt, {
        acoExploitationRate: [kNum, 0.8],
        acoAlpha: [kNum, 0.1],
    })
    if (c.err !== '') {
        throw new Error(c.err)
    }
    schema = c.vs[0]
    let { acoExploitationRate, acoAlpha } = c.o

    //對每個 schema item 維護 pheromone 陣列(長度 = values 陣列長度)
    let pheromone = _createPheromone(schema.map((s) => s.values.length))

    //idx → 實際值
    let idxToValue = (s, idx) => {
        return s.values[idx]
    }

    //實際值 → idx
    let valueToIdx = (s, value) => {
        return s.values.indexOf(value)
    }

    return {

        //suggest, 按 pheromone 加權抽一組 params(對應 omlACO 之 runBehavior 單一螞蟻邏輯)
        suggest() {

            let params = {}

            schema.forEach((s, i) => {

                let row = pheromone.values[i]
                let pn = row.length

                //計算沒費洛蒙的節點數
                let noPheromoneN = 0
                for (let j = 0; j < pn; j++) {
                    if (row[j] === 0) {
                        noPheromoneN++
                    }
                }

                let idx

                if (Math.random() < acoExploitationRate) {
                    //Exploitation 開發: 選有費洛蒙的節點(按權重)
                    if (noPheromoneN === pn) {
                        //全部都沒費洛蒙 → 隨機任一
                        idx = randomIntRange(0, pn - 1)
                    }
                    else {
                        //至少有1點有費洛蒙 → 按權重加權挑選
                        idx = _pickByWeights(row, Math.random())
                    }
                }
                else {
                    //Exploration 探索: 選沒費洛蒙的節點
                    if (noPheromoneN === pn || noPheromoneN === 0) {
                        //全部沒 / 全部有費洛蒙 → 隨機任一
                        idx = randomIntRange(0, pn - 1)
                    }
                    else {
                        //收集沒費洛蒙的節點清單, 隨機選一
                        let excList = []
                        for (let jj = 0; jj < pn; jj++) {
                            if (row[jj] === 0) {
                                excList.push(jj)
                            }
                        }
                        idx = excList[randomIntRange(0, excList.length - 1)]
                    }
                }

                params[s.name] = idxToValue(s, idx)
            })

            return params
        },

        //feedback, 用本次 fitness 強化 params 對應之 pheromone(對應 omlACO 之 pheromoneUpdate)
        feedback(params, fitness) {

            //check, 檢測之值即使用之值
            let cf = chkParams([[params, 'params', kObj], [fitness, 'fitness', kFit]])
            if (cf.err !== '') {
                throw new Error(cf.err)
            }
            fitness = _penalizeFitness(cf.vs[1])

            //rPheromone: fitness 越小, pheromone 強化越大
            let rPheromone
            if (fitness >= 1) {
                rPheromone = 1 / fitness
            }
            else {
                //對齊 omlACO: rPh = exp(fitness)/exp(1), 再取 1/rPh = exp(1)/exp(fitness) = exp(1-fitness)
                rPheromone = Math.exp(1 - fitness)
            }

            //凸組合公式(對齊 omlACO 主版, 非 VB Support 版之累加公式)
            _updatePheromone(pheromone, schema.map((s) => valueToIdx(s, params[s.name])), acoAlpha, fitness, rPheromone)
        },

        getPheromones: () => pheromone.values.map((row) => [...row]),

        getSchema: () => _copySchema(schema),

    }
}


export default _adapterACO
