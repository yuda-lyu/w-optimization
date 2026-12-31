import randomIntRange from 'wsemi/src/randomIntRange.mjs'
import { kNum, kObj, kFit, chkParams } from './_checkParam.mjs'
import { kModeOutLimit } from './_optDecl.mjs'
import { kSchema, _copySchema } from './_validateDps.mjs'
import _modifyParameter from './_modifyParameter.mjs'
import _penalizeFitness, { _diffFitness } from './_penalizeFitness.mjs'
import { _indToParams, _paramsToInd } from './_schemaParams.mjs'


//_adapterSA, Simulated Annealing meta-optimizer 工廠
//用於把 SA 機制(單點軌跡 + 溫度退火)作為「**控制器**」接入任意最佳化方法之
//funXxxBefore / funXxxAfter 兩個自適應接口。
//
//演算法對映: 對齊 omlSA 之單點搜尋邏輯(隨機鄰點 + 改善必接受降溫 / 惡化機率接受)
//
//schema: caller 提供, 列出要 adapt 的超參數 (格式同 dps: { name, values })
//
//opt:
//  saInitialTemperature: number, 初始溫度, 預設 1
//                        提示: 溫度應跟 fitness 量級匹配, 例 fitness ≈ 1000 時建議 T ≈ 10-100
//  saAlpha:              number, 溫度衰減率 (改善時 T = α·T), 預設 0.9
//  ModeOutLimit:         string, 'Mapping' / 'Limit' / 'Random', 預設 'Mapping'
//  debug:                boolean, 恰為 true 時 opt 含未宣告之鍵(如拼錯)即提示其鍵名, 預設 false, 該鍵仍忽略
//  funLog:               function, 提示之輸出函數, 僅 debug 為 true 時才讀, 未給用 console.warn
//
//API:
//  suggest()                    —抽一組 params 物件(第 1 次為隨機初始, 之後為當前點之鄰點)
//  feedback(params, fitness)    —SA 接受判定: 改善必接受+降溫; 惡化機率接受 exp(-ΔF/T)
//  getCurrent()                 —讀目前 current point (除錯/觀察用)
//  getBestEver()                —讀歷史最佳 (除錯/觀察用)
//  getTemperature()             —讀目前溫度
//  getSchema()                  —讀目前 schema
//
//種類(dspec 輸入參數之檢測機制), 輸入無效時同步 throw Error(訊息格式 `invalid <名稱>: must be <種類描述>`, 不含輸入值):
//  schema                 非空陣列, 元素為一般物件 { name, values }: name 為非空字串且不得重複, values 為非空陣列(候選值, 任意值)
//  opt                    一般物件, undefined、null 與非一般物件(陣列、函數、數字、字串、類別實例等)視為未給; 各鍵給了而不符種類即無效, 不改用預設
//  opt.saInitialTemperature, opt.saAlpha   有效數字(數字字串轉換後使用)
//  opt.ModeOutLimit       列舉字串 'Mapping' / 'Limit' / 'Random'
//  feedback(params, fitness)  params 為一般物件; fitness 為適應函數值(數字或數字字串, 轉換後使用, 另收 +-Infinity 作為懲罰值)
function _adapterSA(schema, opt = {}) {

    //check, 檢測之值即使用之值
    let c = chkParams([[schema, 'schema', kSchema]], opt, {
        saInitialTemperature: [kNum, 1],
        saAlpha: [kNum, 0.9],
        ModeOutLimit: [kModeOutLimit, 'Mapping'],
    })
    if (c.err !== '') {
        throw new Error(c.err)
    }
    schema = c.vs[0]
    let { saInitialTemperature, saAlpha, ModeOutLimit } = c.o

    //Nd = schema 維度數
    let Nd = schema.length

    //state
    let temperature = saInitialTemperature
    let current = {
        ind: schema.map((s) => randomIntRange(0, s.values.length - 1)),
        fitness: null,
    }
    let proposed = null //待 caller feedback 之鄰點 ind 向量, null 表示尚未進入 SA 主迴圈
    let bestEver = null

    //pickNeighbor: 從 current.ind 隨機選一個變數 ±1, 對應 omlSA / omlTA 之 RandPickNeighbor
    let pickNeighbor = () => {
        let ind = [...current.ind]
        let i = randomIntRange(0, Nd - 1)
        let k = (Math.random() < 0.5) ? -1 : 1
        let j = ind[i] + k
        j = _modifyParameter(j, schema[i].values.length - 1, ModeOutLimit)
        ind[i] = j
        return ind
    }

    return {

        //suggest: 第 1 次 yield current (初始隨機 ind); 之後 yield current 之鄰點
        suggest() {
            if (current.fitness === null) {
                //第 1 次: yield current (尚未算 fitness)
                proposed = current.ind
                return _indToParams(schema, current.ind)
            }
            //後續: 隨機鄰點
            proposed = pickNeighbor()
            return _indToParams(schema, proposed)
        },

        //feedback: 用 SA 接受機制更新 current(改善必接受+降溫; 惡化機率接受)
        feedback(params, fitness) {

            //check, 檢測之值即使用之值
            let cf = chkParams([[params, 'params', kObj], [fitness, 'fitness', kFit]])
            if (cf.err !== '') {
                throw new Error(cf.err)
            }
            fitness = _penalizeFitness(cf.vs[1])

            //沒有待回饋之提案(未經 suggest 或重複 feedback)時, 由 params 反推其指標, 同 _adapterHS; 對應不到候選值者不更新狀態
            let ind = proposed !== null ? proposed : _paramsToInd(schema, params)
            proposed = null
            if (ind.indexOf(-1) >= 0) {
                return
            }

            if (current.fitness === null) {
                //第 1 次: 設 current
                current = { ind, fitness }
                bestEver = { ind: [...ind], fitness }
                return
            }

            //後續: SA 接受判定
            let delta = _diffFitness(fitness, current.fitness)
            if (delta < 0) {
                //改善 → 必接受, 降溫
                current = { ind, fitness }
                temperature = saAlpha * temperature
            }
            else {
                //惡化 → 機率接受 exp(-ΔF/T)
                if (Math.random() < Math.exp(-delta / temperature)) {
                    current = { ind, fitness }
                }
                //else: 拒絕, current 保持不變
            }

            //更新歷史最佳
            if (bestEver.fitness > current.fitness) {
                bestEver = { ind: [...current.ind], fitness: current.fitness }
            }
        },

        getCurrent: () => ({ ind: [...current.ind], fitness: current.fitness }),
        getBestEver: () => bestEver ? { ind: [...bestEver.ind], fitness: bestEver.fitness } : null,
        getTemperature: () => temperature,
        getSchema: () => _copySchema(schema),
    }
}


export default _adapterSA
