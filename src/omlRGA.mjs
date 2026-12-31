import size from 'lodash-es/size.js'
import map from 'lodash-es/map.js'
import sortBy from 'lodash-es/sortBy.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import { kNum, kPint, kBol, kFun, kEnum, chkParams } from './_checkParam.mjs'
import { kModeOutLimit, kLocalSearchMethod } from './_optDecl.mjs'
import { kDps } from './_validateDps.mjs'
import _defSolution from './_defSolution.mjs'
import _genSolution from './_genSolution.mjs'
import _modifyParameter from './_modifyParameter.mjs'
import _isSameSolution from './_isSameSolution.mjs'
import _dynamicValue from './_dynamicValue.mjs'
import _pickByWeights from './_pickByWeights.mjs'
import _localSearch from './_localSearch.mjs'
import _cloneSolution, { _keepLowest } from './_cloneSolution.mjs'
import _penalizeFitness, { _diffFitness } from './_penalizeFitness.mjs'
import { _makeRandom } from './_random.mjs'
// import randomIntsNdpRange from 'wsemi/src/randomIntsNdpRange.mjs'


//arrStd, 計算陣列標準差, 對應VB之Std_Long
function arrStd(arr) {
    let n = size(arr)
    if (n === 0) {
        return 0
    }
    let mean = 0
    for (let v of arr) {
        mean += v
    }
    mean /= n
    let sq = 0
    for (let v of arr) {
        sq += (v - mean) * (v - mean)
    }
    return Math.sqrt(sq / n)
}


/**
 * 實數編碼基因演算法(Real-coded Genetic Algorithm)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p4.omlRGA.test.mjs Github}
 * @memberOf w-optimization
 * @param {Array} dps 輸入設計變數陣列，各元素為{ values: [可用值], n: 可用值數量 }。種類：非空陣列，必給；元素為一般物件，values為非空陣列(元素為可用值，任意值，由funFit自行解讀，不檢)，n為有效數字，正整數(數字字串轉換後使用)且須等於values長度；不改寫呼叫端之陣列，亦不複製其可用值，適應函數、回呼與結果所得之value即為values內之同一個值
 * @param {Function} funFit 輸入適應函數，將傳入各設計變數所取之值陣列，需回傳適應函數值，以求解最小值為目標，回傳NaN或+-Infinity時一律視為最差(記為Infinity)而繼續搜尋。種類：函數，必給
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件為無效(因宣告opt.random此嚴格鍵，訊息為invalid opt: must be a readable object)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.Ng=10000] 輸入總世代數，預設10000，實際至多執行Ng+1代(序號0至Ng)，達上限而停止時stopNg為Ng。種類：有效數字，正整數
 * @param {Number|String} [opt.Np=40] 輸入族群個體數，預設40。種類：有效數字，正整數，且不得小於opt.rgaCrossover所需之最小個體數('DE2 Crossover'、'4P Crossover'與'4PB Crossover'為4，'DE1 Crossover'、'3P Crossover'與'3PB Crossover'為3，其餘為2)；opt.rgaSelection為'Roulette Wheel Selection'或'Ranking Selection'，或opt.rgaCrossover為'Guiding Function'時，每代耗時約與opt.Np之平方成正比，取大值前宜先估算
 * @param {Number|String} [opt.NContiguous=100] 輸入最大最佳解連續未更新次數，預設100。種類：有效數字，正整數
 * @param {Number|String} [opt.NRepeat=1] 輸入最大再搜尋次數，預設1，僅於opt.UseRepeat為true時有作用。種類：有效數字，正整數
 * @param {Number|String} [opt.NCore=1000000] 輸入最大核心執行次數(適應函數之評估次數)，預設1000000，每代結束時才比對，初始族群與進行中之一代(含其局部搜尋)不中途停止，故實際次數stopExecutions可能超過此值。種類：有效數字，正整數
 * @param {String} [opt.ModeOutLimit='Mapping'] 輸入設計變數指標超過範圍之處理方式，預設'Mapping'，用於交配與突變之結果，與局部搜尋'Neighbor'、'TA'、'SA'(其餘局部搜尋方法不使用本選項)。種類：列舉字串，'Mapping'、'Limit'、'Random'
 * @param {Boolean} [opt.UseRepeat=true] 輸入是否使用再搜尋策略，預設true。種類：布林，只收true或false('true'、'n'、1等皆為無效)
 * @param {Boolean} [opt.UseImmigration=true] 輸入是否使用移民策略，預設true。種類：布林，說明同opt.UseRepeat
 * @param {String} [opt.LocalSearchMethod='NelderMead'] 輸入局部搜尋方法，預設'NelderMead'。種類：列舉字串，'None'(不做局部搜尋)、'Neighbor'、'TA'、'SA'、'OneGold'、'Gold'、'NelderMead'
 * @param {Function} [opt.funGetBetter] 輸入有更優解出現時呼叫之函數，將傳入(最佳解,世代序號)，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationBefore] 輸入每代開頭之自適應接口，將傳入{ params }，可回傳{ params: { 覆寫之鍵 } }以覆寫本代超參數(回傳值不檢測，惟覆寫rgaCrossover而其所需之最小個體數大於opt.Np時reject，字樣同opt.Np之檢測)；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationAfter] 輸入每代結束後之自適應回饋接口，將傳入{ params, childrenBestFitness }，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Number|String} [opt.rgaMutationRateStart=0.05] 輸入初始突變率，預設0.05。種類：有效數字
 * @param {Number|String} [opt.rgaMutationRateEnd=0.05] 輸入最終突變率，預設0.05。種類：有效數字
 * @param {Number|String} [opt.rgaMutationRateDynamic=0] 輸入動態突變率，預設0，僅於opt.rgaMutationRateStart與opt.rgaMutationRateEnd不同時有作用。種類：有效數字
 * @param {String} [opt.rgaSelection='Tournament Selection'] 輸入選擇運算子，預設'Tournament Selection'，opt.rgaCrossover為'Guiding Function'時不使用。種類：列舉字串，'Roulette Wheel Selection'、'Tournament Selection'、'Ranking Selection'、'Uniform Selection'
 * @param {String} [opt.rgaCrossover='BLX-a Crossover'] 輸入交配運算子，預設'BLX-a Crossover'。種類：列舉字串，'Flat Crossover'、'BLX-a Crossover'、'Linear Crossover'、'Arithmetical Crossover'、'Chung Crossover'、'DE1 Crossover'、'3P Crossover'、'3PB Crossover'、'DE2 Crossover'、'4P Crossover'、'4PB Crossover'、'HS Crossover'、'Guiding Function'
 * @param {String} [opt.rgaMutation='Linear0.1'] 輸入突變運算子，預設'Linear0.1'，僅用於依突變率抽中之變數。種類：列舉字串，'Constant1'、'Constant2'、'Constant3'、'Linear0.1'、'Linear0.2'、'Linear0.3'、'Exponent0.1'、'Exponent0.2'、'Exponent0.3'、'Global Space'
 * @param {String} [opt.rgaElitism='BestOne'] 輸入菁英策略，預設'BestOne'。種類：列舉字串，'None'、'BestOne'、'HalfPop'、'AllPop'
 * @param {Function} [opt.random] 輸入亂數產生函數，須回傳[0,1)之數字(同Math.random之約定，回傳值不檢測)。給了則該次呼叫之一切隨機取值(含初始族群、選擇、交配、突變、移民、再搜尋、局部搜尋)皆只經它，同題同選項同序列即得同結果(含適應函數被呼叫之序列)，同一函數勿同時交給多個進行中之呼叫；未給(undefined或null)則用Math.random(取整數時用wsemi之randomIntRange)。種類：函數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為結果物件，含鍵值bestSolution(全部已評估者中適應值最小者),hists,stopMode,stopNg,stopIteration(值同stopNg，為各演算法通用之別名),stopExecutions；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 */
async function omlRGA(dps, funFit, opt = {}) {
    //Real-coded Genetic Algorithm, 實數編碼基因演算法

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值
    let c = chkParams([[dps, 'dps', kDps], [funFit, 'funFit', kFun]], opt, {
        Ng: [kPint, 10000], //總世代數
        Np: [kPint, 40], //族群個體數
        NContiguous: [kPint, 100], //最大最佳解連續未更新次數
        NRepeat: [kPint, 1], //最大再搜尋次數
        NCore: [kPint, 1000000], //最大核心執行次數
        ModeOutLimit: [kModeOutLimit, 'Mapping'], //設計變數指標超過範圍之處理方式
        UseRepeat: [kBol, true], //是否使用再搜尋策略
        UseImmigration: [kBol, true], //是否使用移民策略
        LocalSearchMethod: [kLocalSearchMethod, 'NelderMead'], //局部搜尋方法 ('None' = 不做局部搜尋)
        funGetBetter: [kFun, undefined], //當有更優解出現時呼叫函數
        funGenerationBefore: [kFun, undefined], //每代開頭之自適應接口(可覆寫本代要用的超參數)
        funGenerationAfter: [kFun, undefined], //每代結束後之自適應回饋接口
        rgaMutationRateStart: [kNum, 0.05], //初始突變率
        rgaMutationRateEnd: [kNum, 0.05], //最終突變率
        rgaMutationRateDynamic: [kNum, 0], //動態突變率
        rgaSelection: [kEnum([ //選擇運算子
            'Roulette Wheel Selection',
            'Tournament Selection',
            'Ranking Selection',
            'Uniform Selection',
        ]), 'Tournament Selection'],
        rgaCrossover: [kEnum([ //交配運算子
            'Flat Crossover',
            'BLX-a Crossover',
            'Linear Crossover',
            'Arithmetical Crossover',
            'Chung Crossover',
            'DE1 Crossover',
            '3P Crossover',
            '3PB Crossover',
            'DE2 Crossover',
            '4P Crossover',
            '4PB Crossover',
            'HS Crossover',
            'Guiding Function',
        ]), 'BLX-a Crossover'],
        rgaMutation: [kEnum([ //突變運算子
            'Constant1',
            'Constant2',
            'Constant3',
            'Linear0.1',
            'Linear0.2',
            'Linear0.3',
            'Exponent0.1',
            'Exponent0.2',
            'Exponent0.3',
            'Global Space',
        ]), 'Linear0.1'],
        rgaElitism: [kEnum([ //菁英策略
            'None',
            'BestOne',
            'HalfPop',
            'AllPop',
        ]), 'BestOne'],
        random: [kFun, undefined], //亂數產生函數(給了則一切隨機取值只經它)
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    dps = c.vs[0]
    let {
        Ng, Np, NContiguous, NRepeat, NCore, ModeOutLimit, UseRepeat, UseImmigration, LocalSearchMethod,
        funGetBetter, funGenerationBefore, funGenerationAfter,
        rgaMutationRateStart, rgaMutationRateEnd, rgaMutationRateDynamic,
        rgaSelection, rgaCrossover, rgaMutation, rgaElitism,
        random,
    } = c.o

    //R, 隨機取值之統一出口(見 _random.mjs)
    let R = _makeRandom(random)

    //Nd, 設計變數總數
    let Nd = size(dps)

    //funGenerationBefore, 每代開頭之自適應接口(可覆寫本代要用的超參數)
    //收 { params }, 可回傳 { params: { ... 覆寫的 keys } } 或 undefined
    //params 預設為 _dynamicValue 算出來的 rgaMutationRate 加上 rgaSelection / rgaCrossover / rgaMutation / rgaElitism / ModeOutLimit / LocalSearchMethod

    //funGenerationAfter, 每代結束後之自適應回饋接口
    //收 { params, childrenBestFitness }, 不需回傳
    //  params:              本代實際使用之超參數(已含 funGenerationBefore 之覆寫)
    //  childrenBestFitness: 本代所有 strategy(Elitism + Immigration + LS)跑完後 children[0].fitness
    //                       對齊 .bas history(i) 語意, 反映本代 params 全部影響(含 LS)

    //Np最低需求檢查, 確保各crossover/selection內取parent index不會undefined
    //3P類需3個不重複親代, 4P類需4個, HS/Guiding需有完整族群
    let crossoverNpMin = {
        'Flat Crossover': 2,
        'BLX-a Crossover': 2,
        'Linear Crossover': 2,
        'Arithmetical Crossover': 2,
        'Chung Crossover': 2,
        'DE1 Crossover': 3,
        '3P Crossover': 3,
        '3PB Crossover': 3,
        'DE2 Crossover': 4,
        '4P Crossover': 4,
        '4PB Crossover': 4,
        'HS Crossover': 2,
        'Guiding Function': 2,
    }
    let errMin = 'invalid opt.Np: must be at least the minimum required by opt.rgaCrossover'
    if (Np < crossoverNpMin[rgaCrossover]) {
        return Promise.reject(errMin)
    }

    let iRepeat = 0 //初始化再搜尋次數
    let iContinue = 0 //初始化現在連續世代數
    let iExecute = 0 //初始化核心分析次數

    //sLow, 全部已評估者中適應值最小者之複本, 只供updateBest計入最佳解, 不參與搜尋過程
    let sLow = null

    //calcFitness
    let calcFitness = async (_s, from) => {
        iExecute++
        let _ps = map(_s.ps, 'value')
        let f = funFit(_ps)
        if (ispm(f)) {
            f = await f
        }
        let s = {
            ps: _s.ps,
            fitness: _penalizeFitness(f),
        }
        sLow = _keepLowest(sLow, s)
        return s
    }

    let bestSolution = null //最佳解
    let hists = [] //求解最佳解之紀錄清單
    let stopMode = '' //觸發停止之機制
    let stopNg = 0 //停止時世代數
    let stopExecutions = 0 //停止時核心分析次數

    let parents = []
    let children = []

    //初始化族群
    if (true) {

        for (let k = 0; k < Np; k++) {

            //_genSolution
            let _s = _genSolution(dps, R)

            //calcFitness
            let s = await calcFitness(_s, 'init')

            //push
            parents.push(s)

        }

        //sortBy
        parents = sortBy(parents, 'fitness')

        //push
        hists.push(_cloneSolution(parents[0]))

        //bestSolution
        bestSolution = _cloneSolution(parents[0])

    }

    //runSelection, 選擇運算子, 對應AE_RGA_Selection
    //excludes為要排除之index陣列(0-based)
    let runSelection = (excludes = []) => {

        let excSet = new Set(excludes)
        let randomPickNonExc = () => {
            let ia = R.randInt(0, Np - 1)
            let safety = 0
            while (excSet.has(ia)) {
                ia = R.randInt(0, Np - 1)
                safety++
                if (safety > Np * 10) {
                    //連續抽到被排除者(未排除者少時會發生), 改自該處往後取第一個未排除者; 全數被排除時只得同一者(crossoverNpMin已確保不發生)
                    for (let i = 1; i < Np && excSet.has(ia); i++) {
                        ia = (ia + 1) % Np
                    }
                    break
                }
            }
            return ia
        }

        if (rgaSelection === 'Roulette Wheel Selection') {

            //隨機抽一個非exclude之親代
            let ia = randomPickNonExc()

            //找族群中除排除外, 適應度值最小者
            let rFitnessTempMin = parents[ia].fitness
            for (let i = 0; i < Np; i++) {
                if (!excSet.has(i)) {
                    if (rFitnessTempMin > parents[i].fitness) {
                        rFitnessTempMin = parents[i].fitness
                    }
                }
            }

            //計算族群適應度值倒數陣列
            let weights = new Array(Np).fill(0)
            for (let i = 0; i < Np; i++) {
                if (!excSet.has(i)) {
                    weights[i] = 1.0 / (_diffFitness(parents[i].fitness, rFitnessTempMin) + 1.0) //候選者皆不可行時權重相等, 不落入_pickByWeights之全體均勻挑選而取到被排除者
                }
            }

            //加權挑選
            return _pickByWeights(weights, R.rand())

        }
        else if (rgaSelection === 'Tournament Selection') {

            //隨機抽一個非exclude之親代
            let ia = randomPickNonExc()

            //沒有另一個可競爭之親代, 由唯一之候選者勝出
            if (Np - excSet.size < 2) {
                return ia
            }

            //隨機抽另一個不同且非exclude之親代
            let ib = ia
            let safety = 0
            while (ib === ia || excSet.has(ib)) {
                ib = R.randInt(0, Np - 1)
                safety++
                if (safety > Np * 10) {
                    //連續抽不到另一個親代, 由ia勝出
                    return ia
                }
            }

            //取較小fitness勝出
            if (parents[ia].fitness < parents[ib].fitness) {
                return ia
            }
            else {
                return ib
            }

        }
        else if (rgaSelection === 'Ranking Selection') {

            //計算族群排名陣列, 採用線性分佈, parents已sortBy fitness, 故第0個最佳
            let weights = new Array(Np).fill(0)
            for (let i = 0; i < Np; i++) {
                if (!excSet.has(i)) {
                    weights[i] = Np - i
                }
            }

            //加權挑選
            return _pickByWeights(weights, R.rand())

        }
        else if (rgaSelection === 'Uniform Selection') {

            //均勻隨機挑選非exclude之親代
            return randomPickNonExc()

        }
        else {
            throw new Error(`invalid rgaSelection[${rgaSelection}]`)
        }
    }

    //crossover2pRange, 由兩親代基因區間擴張後隨機挑選, 對應AE_RGA_Crossover_2Parents_Range
    //Flat Crossover (rExpandRatio=0) 與 BLX-a Crossover (rExpandRatio=0.25) 共用
    let crossover2pRange = (ia, ib, rExpandRatio) => {

        let s = _defSolution(dps)

        for (let i = 0; i < Nd; i++) {

            let indexa = parents[ia].ps[i].ind
            let indexb = parents[ib].ps[i].ind
            let indexLow = Math.min(indexa, indexb)
            let indexUp = Math.max(indexa, indexb)

            //Expand
            let indexAdd = Math.round(rExpandRatio * (indexUp - indexLow))
            indexUp = indexUp + indexAdd
            indexLow = indexLow - indexAdd

            //Limit, 由於後面採用從區間隨機挑選, 不能使用_modifyParameter
            indexUp = Math.min(indexUp, dps[i].n - 1)
            indexLow = Math.max(indexLow, 0)

            //RandInt
            let j = R.randInt(indexLow, indexUp)

            //Parameter
            s.ps[i].ind = j
            s.ps[i].value = dps[i].values[j]

        }

        return s
    }

    //crossover2pRatio, 由兩親代基因依比例疊加, 對應AE_RGA_Crossover_2Parents_Ratio
    let crossover2pRatio = (ia, ib, rRatioa, rRatiob) => {

        let s = _defSolution(dps)

        for (let i = 0; i < Nd; i++) {

            let indexa = parents[ia].ps[i].ind
            let indexb = parents[ib].ps[i].ind

            //疊加, 利用真實設計變數值跟Index皆相同之結果, Index只是一種座標轉換而已
            let j = Math.round(rRatioa * indexa + rRatiob * indexb)

            //Limit
            j = _modifyParameter(j, dps[i].n - 1, ModeOutLimit, R)

            //Parameter
            s.ps[i].ind = j
            s.ps[i].value = dps[i].values[j]

        }

        return s
    }

    //crossover2pChung, 對應AE_RGA_Crossover_2Parents_Chung
    //鍾仁傑(2006)提出之交配技術: 隨機選一變數做BLX-a, 其他變數做Simple Crossover
    let crossover2pChung = (ia, ib, rExpandRatio) => {

        let sA = _defSolution(dps)
        let sB = _defSolution(dps)

        //隨機選一個變數做BLX-a
        let iSplit = R.randInt(0, Nd - 1)

        let indexa = parents[ia].ps[iSplit].ind
        let indexb = parents[ib].ps[iSplit].ind
        let indexLow = Math.min(indexa, indexb)
        let indexUp = Math.max(indexa, indexb)
        let indexAdd = Math.round(rExpandRatio * (indexUp - indexLow))
        indexUp = indexUp + indexAdd
        indexLow = indexLow - indexAdd
        indexUp = Math.min(indexUp, dps[iSplit].n - 1)
        indexLow = Math.max(indexLow, 0)
        let j = R.randInt(indexLow, indexUp)

        //該變數兩子代都用相同的BLX-a結果
        sA.ps[iSplit].ind = j
        sA.ps[iSplit].value = dps[iSplit].values[j]
        sB.ps[iSplit].ind = j
        sB.ps[iSplit].value = dps[iSplit].values[j]

        //其他變數做Simple Crossover, 分裂點前後互換
        for (let i = 0; i < iSplit; i++) {
            sA.ps[i].ind = parents[ia].ps[i].ind
            sA.ps[i].value = parents[ia].ps[i].value
            sB.ps[i].ind = parents[ib].ps[i].ind
            sB.ps[i].value = parents[ib].ps[i].value
        }
        for (let i = iSplit + 1; i < Nd; i++) {
            sA.ps[i].ind = parents[ib].ps[i].ind
            sA.ps[i].value = parents[ib].ps[i].value
            sB.ps[i].ind = parents[ia].ps[i].ind
            sB.ps[i].value = parents[ia].ps[i].value
        }

        return [sA, sB]
    }

    //crossover3pRatio, 對應AE_RGA_Crossover_3Parents_Ratio
    let crossover3pRatio = (ia, ib, ic, rRatioa, rRatiob, rRatioc) => {

        let s = _defSolution(dps)

        for (let i = 0; i < Nd; i++) {

            let indexa = parents[ia].ps[i].ind
            let indexb = parents[ib].ps[i].ind
            let indexc = parents[ic].ps[i].ind

            let j = Math.round(rRatioa * indexa + rRatiob * indexb + rRatioc * indexc)

            //Limit
            j = _modifyParameter(j, dps[i].n - 1, ModeOutLimit, R)

            s.ps[i].ind = j
            s.ps[i].value = dps[i].values[j]

        }

        return s
    }

    //crossover4pRatio, 對應AE_RGA_Crossover_4Parents_Ratio
    let crossover4pRatio = (ia, ib, ic, id, rRatioa, rRatiob, rRatioc, rRatiod) => {

        let s = _defSolution(dps)

        for (let i = 0; i < Nd; i++) {

            let indexa = parents[ia].ps[i].ind
            let indexb = parents[ib].ps[i].ind
            let indexc = parents[ic].ps[i].ind
            let indexd = parents[id].ps[i].ind

            let j = Math.round(rRatioa * indexa + rRatiob * indexb + rRatioc * indexc + rRatiod * indexd)

            //Limit
            j = _modifyParameter(j, dps[i].n - 1, ModeOutLimit, R)

            s.ps[i].ind = j
            s.ps[i].value = dps[i].values[j]

        }

        return s
    }

    //runCrossover, 對應AE_RGA_Crossover, 產生Np個子代
    let runCrossover = () => {

        let childs = []

        //2Parents類: Flat / BLX-a / Linear / Arithmetical / Chung
        if (rgaCrossover === 'Flat Crossover' ||
            rgaCrossover === 'BLX-a Crossover' ||
            rgaCrossover === 'Linear Crossover' ||
            rgaCrossover === 'Arithmetical Crossover' ||
            rgaCrossover === 'Chung Crossover') {

            while (childs.length < Np) {

                //選2個不同親代
                let ia = runSelection()
                let ib = runSelection([ia])

                if (rgaCrossover === 'Flat Crossover') {
                    childs.push(crossover2pRange(ia, ib, 0))
                }
                else if (rgaCrossover === 'BLX-a Crossover') {
                    childs.push(crossover2pRange(ia, ib, 0.25))
                }
                else if (rgaCrossover === 'Linear Crossover') {
                    childs.push(crossover2pRatio(ia, ib, 0.5, 0.5))
                    if (childs.length >= Np) break
                    childs.push(crossover2pRatio(ia, ib, 1.5, -0.5))
                    if (childs.length >= Np) break
                    childs.push(crossover2pRatio(ia, ib, -0.5, 1.5))
                }
                else if (rgaCrossover === 'Arithmetical Crossover') {
                    let rLanda = R.rand()
                    childs.push(crossover2pRatio(ia, ib, rLanda, 1 - rLanda))
                    if (childs.length >= Np) break
                    childs.push(crossover2pRatio(ia, ib, 1 - rLanda, rLanda))
                }
                else if (rgaCrossover === 'Chung Crossover') {
                    let [sA, sB] = crossover2pChung(ia, ib, 0.25)
                    childs.push(sA)
                    if (childs.length >= Np) break
                    childs.push(sB)
                }
            }
        }

        //3Parents類: DE1 / 3P / 3PB
        else if (rgaCrossover === 'DE1 Crossover' ||
            rgaCrossover === '3P Crossover' ||
            rgaCrossover === '3PB Crossover') {

            while (childs.length < Np) {

                let ia, ib, ic
                let rRatioa, rRatiob, rRatioc

                if (rgaCrossover === 'DE1 Crossover') {
                    ia = runSelection()
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    let rF = 1
                    rRatioa = 1
                    rRatiob = rF
                    rRatioc = -rRatiob
                }
                else if (rgaCrossover === '3P Crossover') {
                    ia = runSelection()
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    rRatioa = -0.4
                    rRatiob = 0.5
                    rRatioc = 0.7
                }
                else if (rgaCrossover === '3PB Crossover') {
                    ia = 0 //親代最佳解(parents已sortBy fitness)
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    rRatioa = -0.4
                    rRatiob = 0.5
                    rRatioc = 0.7
                }

                childs.push(crossover3pRatio(ia, ib, ic, rRatioa, rRatiob, rRatioc))
            }
        }

        //4Parents類: DE2 / 4P / 4PB
        else if (rgaCrossover === 'DE2 Crossover' ||
            rgaCrossover === '4P Crossover' ||
            rgaCrossover === '4PB Crossover') {

            while (childs.length < Np) {

                let ia, ib, ic, id
                let rRatioa, rRatiob, rRatioc, rRatiod

                if (rgaCrossover === 'DE2 Crossover') {
                    ia = 0
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    id = runSelection([ia, ib, ic])
                    let rF = 1
                    let rLanda = 0.2
                    rRatioa = rF
                    rRatiob = 1 - rRatioa
                    rRatioc = rLanda
                    rRatiod = -rRatioc
                }
                else if (rgaCrossover === '4P Crossover') {
                    ia = runSelection()
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    id = runSelection([ia, ib, ic])
                    rRatioa = 0.2
                    rRatiob = -0.6
                    rRatioc = 0.5
                    rRatiod = 0.7
                }
                else if (rgaCrossover === '4PB Crossover') {
                    ia = 0
                    ib = runSelection([ia])
                    ic = runSelection([ia, ib])
                    id = runSelection([ia, ib, ic])
                    rRatioa = 0.2
                    rRatiob = -0.6
                    rRatioc = 0.5
                    rRatiod = 0.7
                }

                childs.push(crossover4pRatio(ia, ib, ic, id, rRatioa, rRatiob, rRatioc, rRatiod))
            }
        }

        //AllParents類: HS / Guiding Function
        else if (rgaCrossover === 'HS Crossover') {

            //各子代之各設計變數獨立用Selection從族群抽取對應變數
            for (let k = 0; k < Np; k++) {
                let s = _defSolution(dps)
                for (let i = 0; i < Nd; i++) {
                    let ia = runSelection()
                    s.ps[i].ind = parents[ia].ps[i].ind
                    s.ps[i].value = parents[ia].ps[i].value
                }
                childs.push(s)
            }
        }
        else if (rgaCrossover === 'Guiding Function') {

            //各設計變數計算族群中該變數的Index直方圖標準差
            //rStd[i]越大代表分佈越不均勻, 越有"導引方向"
            let iGF = [] //iGF[i][n] = 第n個個體在第i變數的ind
            let rStd = []
            for (let m = 0; m < Nd; m++) {
                let iIndex = []
                let row = []
                for (let n = 0; n < Np; n++) {
                    iIndex.push(parents[n].ps[m].ind)
                    row.push(parents[n].ps[m].ind)
                }
                iGF.push(row)
                let iSepN = dps[m].n
                let iCount = new Array(iSepN).fill(0)
                for (let v of iIndex) {
                    if (v >= 0 && v < iSepN) {
                        iCount[v]++
                    }
                }
                rStd.push(arrStd(iCount))
            }

            //各子代從rStd挑1個變數, 該變數從族群iGF用權重抽1個個體, 其餘變數承襲第k個親代
            for (let k = 0; k < Np; k++) {
                let i = _pickByWeights(rStd, R.rand())
                let rIndex = iGF[i].map(v => v)
                let n = _pickByWeights(rIndex, R.rand())
                let s = _cloneSolution(parents[k])
                s.ps[i].ind = parents[n].ps[i].ind
                s.ps[i].value = parents[n].ps[i].value
                childs.push(s)
            }
        }
        else {
            throw new Error(`invalid rgaCrossover[${rgaCrossover}]`)
        }

        //保險: 若邏輯多產(如Linear/Arithmetical/Chung最後一輪超過Np), 截掉尾端
        if (childs.length > Np) {
            childs.length = Np
        }

        return childs
    }

    //runMutation, 對應AE_RGA_Mutation
    let runMutation = (childs, rgaMutationRate) => {

        for (let k = 0; k < Np; k++) {
            for (let i = 0; i < Nd; i++) {

                if (R.rand() < rgaMutationRate) {

                    let j = childs[k].ps[i].ind
                    let n = dps[i].n

                    if (rgaMutation === 'Constant1') {
                        let indexAdd = 1
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Constant2') {
                        let indexAdd = R.randInt(1, 2)
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Constant3') {
                        let indexAdd = R.randInt(1, 3)
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Linear0.1') {
                        let indexAdd = R.randInt(1, Math.round(0.1 * n) + 1)
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Linear0.2') {
                        let indexAdd = R.randInt(1, Math.round(0.2 * n) + 1)
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Linear0.3') {
                        let indexAdd = R.randInt(1, Math.round(0.3 * n) + 1)
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Exponent0.1') {
                        let indexAdd = Math.floor(Math.pow(0.1 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Exponent0.2') {
                        let indexAdd = Math.floor(Math.pow(0.2 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Exponent0.3') {
                        let indexAdd = Math.floor(Math.pow(0.3 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + indexAdd : j - indexAdd
                    }
                    else if (rgaMutation === 'Global Space') {
                        j = R.randInt(0, n - 1)
                    }
                    else {
                        throw new Error(`invalid rgaMutation[${rgaMutation}]`)
                    }

                    //Limit
                    j = _modifyParameter(j, n - 1, ModeOutLimit, R)

                    //update
                    childs[k].ps[i].ind = j
                    childs[k].ps[i].value = dps[i].values[j]

                }
            }
        }

        return childs
    }

    //runElitism, 對應AE_RGA_Strategy_Elitism, parents與childs皆已sortBy fitness
    let runElitism = (childs) => {

        if (rgaElitism === 'None') {
            //不做菁英
            return childs
        }
        else if (rgaElitism === 'BestOne') {
            //用親代最佳取代子代最差, 因外部已先sortBy故最差在尾, 但親代最佳有可能超過子代全部成為最佳, 故外部仍須再sortBy
            childs[Np - 1] = _cloneSolution(parents[0])
            return childs
        }
        else if (rgaElitism === 'HalfPop') {
            //子代後半換成親代前半, 親代前半可能有更佳, 故外部仍須再sortBy
            let half = Math.floor(Np / 2)
            for (let k = half; k < Np; k++) {
                childs[k] = _cloneSolution(parents[k - half])
            }
            return childs
        }
        else if (rgaElitism === 'AllPop') {
            //親代+子代合併排序取前Np個, 最佳必然在頭
            let all = []
            for (let k = 0; k < Np; k++) {
                all.push(parents[k])
                all.push(childs[k])
            }
            all = sortBy(all, 'fitness')
            return all.slice(0, Np)
        }
        else {
            throw new Error(`invalid rgaElitism[${rgaElitism}]`)
        }
    }

    //paramsGiven, 使用端給之超參數, 每代皆由此組params, 使funGenerationBefore之覆寫只及於該代
    let paramsGiven = { rgaSelection, rgaCrossover, rgaMutation, rgaElitism, ModeOutLimit, LocalSearchMethod }

    //updateBest, 較目前最佳解更優者即記為最佳解, 並告知funGetBetter; 局部搜尋評估過而未回傳之更低者亦計入
    let updateBest = async (s, i) => {
        if (sLow !== null && sLow.fitness < s.fitness) {
            s = sLow
        }
        if (bestSolution.fitness > s.fitness) {

            //update
            bestSolution = _cloneSolution(s)

            //funGetBetter
            if (isfun(funGetBetter)) {
                await funGetBetter(_cloneSolution(bestSolution), i)
            }

        }
    }

    //fitnessLoop, 各代於再搜尋之前之最小適應值, 供計算連續未更新次數; 不以bestSolution比較, 使再搜尋所得之較佳者計入最佳解後, 固定種子之評估序列與停止時機不變
    let fitnessLoop = bestSolution.fitness

    //搜尋
    let i = -1
    while (true) {
        i++

        //params: 本代要用的超參數, 預設由 _dynamicValue + opt 提供, 外部可透過 funGenerationBefore 覆寫
        let params = {
            rgaMutationRate: _dynamicValue(rgaMutationRateStart, rgaMutationRateEnd, rgaMutationRateDynamic, iContinue, NContiguous),
            ...paramsGiven,
        }

        //funGenerationBefore: 自適應接口, 讓外部覆寫本代要用的超參數
        if (isfun(funGenerationBefore)) {
            let r = await funGenerationBefore({
                params: cloneDeep(params),
            })
            if (r && r.params) {
                params = { ...params, ...r.params }
            }

            //覆寫後之rgaCrossover可能需要更多個體, 以入口之同一張表重檢
            if (Np < crossoverNpMin[params.rgaCrossover]) {
                return Promise.reject(errMin)
            }
        }

        //把覆寫後的 params 賦值回 closure 變數(讓既有 runCrossover / runMutation / runElitism / strategyLocalSearch 自動讀)
        rgaSelection = params.rgaSelection
        rgaCrossover = params.rgaCrossover
        rgaMutation = params.rgaMutation
        rgaElitism = params.rgaElitism
        ModeOutLimit = params.ModeOutLimit
        LocalSearchMethod = params.LocalSearchMethod
        let rgaMutationRate = params.rgaMutationRate

        //Crossover, 產生Np個子代
        children = runCrossover()

        //Mutation
        children = runMutation(children, rgaMutationRate)

        //calcFitness, 對每個子代計算適應度
        for (let k = 0; k < Np; k++) {
            children[k] = await calcFitness(children[k], 'evolution')
        }

        //sortBy children
        children = sortBy(children, 'fitness')

        //Elitism
        children = runElitism(children)

        //sortBy, 菁英策略可能是不做菁英, 故仍須排序
        children = sortBy(children, 'fitness')

        //strategyImmigration, 移民策略 (對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        //對應VB之AE_RGA_Strategy_Immigration, 重複個體重新生成
        let strategyImmigration = async () => {

            //由後往前處理, 不變更當前最佳解children[0], 故k是從Np-1至1
            for (let k = Np - 1; k >= 1; k--) {
                if (_isSameSolution(children[k - 1], children[k])) {

                    //_genSolution
                    let _s = _genSolution(dps, R)

                    //calcFitness
                    let s = await calcFitness(_s, 'strategyImmigration')

                    //update
                    children[k] = s

                }
            }

            //sortBy
            children = sortBy(children, 'fitness')

        }
        if (UseImmigration) {
            await strategyImmigration()
        }

        //strategyLocalSearch, 局部搜尋策略 (對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        let strategyLocalSearch = async () => {

            //依LocalSearchMethod分派局部搜尋
            let s = await _localSearch(LocalSearchMethod, children[0], dps, funFit, calcFitness, ModeOutLimit, { random })

            //check
            if (s.fitness >= children[0].fitness) {
                return
            }

            //update
            children[0] = s

        }
        await strategyLocalSearch()

        //push (對齊 .bas: hists 記錄 strategy 後之 final children[0])
        hists.push(_cloneSolution(children[0]))

        //iContinue (對齊 .bas: 反映 strategy 後之 final children[0])
        if (fitnessLoop > children[0].fitness) {
            fitnessLoop = children[0].fitness
            iContinue = 0
        }
        else {
            iContinue += 1
        }

        //strategyRepeat, 再搜尋策略 (對齊 .bas 順序: 排在 bestSolution 更新後, 改善留到下代 evolution 才反映)
        let strategyRepeat = async () => {

            //由前往後處理, 不變更當前最佳解children[0], 故k是從1至Np-1
            for (let k = 1; k <= Np - 1; k++) {

                //_genSolution
                let _s = _genSolution(dps, R)

                //calcFitness
                let s = await calcFitness(_s, 'strategyRepeat')

                //update
                children[k] = s

            }

            //sortBy
            children = sortBy(children, 'fitness')

            //重產非最佳解未必會有更優最佳解, 仍須重置iContinue避免再搜尋策略弱化
            iContinue = 0

            //次數增加
            iRepeat += 1

        }
        if (UseRepeat && iContinue >= NContiguous && iRepeat < NRepeat) {
            await strategyRepeat()
        }

        //bestSolution, 於再搜尋之後才更新, 使其產生之較佳者亦計入(於本代停止者沒有下一代可反映); 再搜尋不變更children[0], 故本代原有之最佳者仍在
        await updateBest(children[0], i)

        //stopMode
        if (i >= Ng) {
            stopMode = `stop by Ng[${Ng}]`
        }
        else if (iContinue >= NContiguous) {
            stopMode = `stop by iContinue[${iContinue}] >= NContiguous[${NContiguous}]`
        }
        else if (iExecute >= NCore) {
            stopMode = `stop by iExecute[${iExecute}] >= NCore[${NCore}]`
        }

        //funGenerationAfter, 自適應回饋接口
        //放在 stop 判斷之前, 確保末代 suggest() 也有配對 feedback()
        if (isfun(funGenerationAfter)) {
            await funGenerationAfter({
                params: cloneDeep(params),
                childrenBestFitness: children[0].fitness,
            })
        }

        //stop
        if (isestr(stopMode)) {
            stopNg = i
            stopExecutions = iExecute
            break
        }

        //update parents
        parents = _cloneSolution(children)

    }

    //r
    let r = {
        bestSolution,
        hists,
        stopMode,
        stopNg,
        stopIteration: stopNg, //跨演算法通用別名 (omlDE/RGA: stopNg / omlHS: stopNi / omlPSO/ACO: stopNl)
        stopExecutions,
    }

    return r
}


export default omlRGA
