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
import _localSearch from './_localSearch.mjs'
import _cloneSolution, { _keepLowest } from './_cloneSolution.mjs'
import _penalizeFitness from './_penalizeFitness.mjs'
import { _makeRandom } from './_random.mjs'


/**
 * 和聲搜尋演算法(Harmony Search)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p4.omlHS.test.mjs Github}
 * @memberOf w-optimization
 * @param {Array} dps 輸入設計變數陣列，各元素為{ values: [可用值], n: 可用值數量 }。種類：非空陣列，必給；元素為一般物件，values為非空陣列(元素為可用值，任意值，由funFit自行解讀，不檢)，n為有效數字，正整數(數字字串轉換後使用)且須等於values長度；不改寫呼叫端之陣列，亦不複製其可用值，適應函數、回呼與結果所得之value即為values內之同一個值
 * @param {Function} funFit 輸入適應函數，將傳入各設計變數所取之值陣列，需回傳適應函數值，以求解最小值為目標，回傳NaN或+-Infinity時一律視為最差(記為Infinity)而繼續搜尋。種類：函數，必給
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件為無效(因宣告opt.random此嚴格鍵，訊息為invalid opt: must be a readable object)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.Ni=10000] 輸入最大Improvisation迭代次數，預設10000，實際至多執行Ni+1次(序號0至Ni)，達上限而停止時stopNi為Ni。種類：有效數字，正整數
 * @param {Number|String} [opt.Ns=20] 輸入Harmony Memory Size，預設20。種類：有效數字，正整數，且不得小於opt.hsHMC所需之最小個數('Original'為1，'2M Consideration'與'2MB Consideration'為2，'3M Consideration'與'3MB Consideration'為3，'4M Consideration'與'4MB Consideration'為4)
 * @param {Number|String} [opt.NContiguous=100] 輸入最大最佳解連續未更新次數，預設100。種類：有效數字，正整數
 * @param {Number|String} [opt.NRepeat=1] 輸入最大再搜尋次數，預設1，僅於opt.UseRepeat為true時有作用。種類：有效數字，正整數
 * @param {Number|String} [opt.NCore=1000000] 輸入最大核心執行次數(適應函數之評估次數)，預設1000000，每次迭代結束時才比對，初始族群與進行中之迭代(含其局部搜尋)不中途停止，故實際次數stopExecutions可能超過此值。種類：有效數字，正整數
 * @param {String} [opt.ModeOutLimit='Mapping'] 輸入設計變數指標超過範圍之處理方式，預設'Mapping'，用於各次即興之結果，與局部搜尋'Neighbor'、'TA'、'SA'(其餘局部搜尋方法不使用本選項)。種類：列舉字串，'Mapping'、'Limit'、'Random'
 * @param {Boolean} [opt.UseRepeat=true] 輸入是否使用再搜尋策略，預設true。種類：布林，只收true或false('true'、'n'、1等皆為無效)
 * @param {Boolean} [opt.UseImmigration=true] 輸入是否使用移民策略，預設true，每opt.Ns次迭代才執行1次。種類：布林，說明同opt.UseRepeat
 * @param {String} [opt.LocalSearchMethod='NelderMead'] 輸入局部搜尋方法，預設'NelderMead'，每opt.Ns次迭代才執行1次。種類：列舉字串，'None'(不做局部搜尋)、'Neighbor'、'TA'、'SA'、'OneGold'、'Gold'、'NelderMead'
 * @param {Function} [opt.funGetBetter] 輸入有更優解出現時呼叫之函數，將傳入(最佳解,迭代序號)，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationBefore] 輸入每代開頭之自適應接口，將傳入{ params }，可回傳{ params: { 覆寫之鍵 } }以覆寫本代超參數(回傳值不檢測，惟覆寫hsHMC而其所需之最小個數大於opt.Ns時reject，字樣同opt.Ns之檢測)；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationAfter] 輸入每代結束後之自適應回饋接口，將傳入{ params, childrenBestFitness }，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Number|String} [opt.hsHMCRStart=0.9] 輸入初始HMCR(Harmony Memory Consideration Rate)，預設0.9。種類：有效數字
 * @param {Number|String} [opt.hsHMCREnd=0.9] 輸入最終HMCR，預設0.9。種類：有效數字
 * @param {Number|String} [opt.hsHMCRDynamic=0] 輸入動態HMCR，預設0，僅於opt.hsHMCRStart與opt.hsHMCREnd不同時有作用。種類：有效數字
 * @param {Number|String} [opt.hsPARStart=0.5] 輸入初始PAR(Pitch Adjustment Rate)，預設0.5，僅用於依HMCR取自記憶之變數。種類：有效數字
 * @param {Number|String} [opt.hsPAREnd=0.5] 輸入最終PAR，預設0.5。種類：有效數字
 * @param {Number|String} [opt.hsPARDynamic=0] 輸入動態PAR，預設0，僅於opt.hsPARStart與opt.hsPAREnd不同時有作用。種類：有效數字
 * @param {String} [opt.hsHMC='Original'] 輸入Harmony Memory Consideration運算子，預設'Original'，僅用於依HMCR取自記憶之變數。種類：列舉字串，'Original'、'2M Consideration'、'2MB Consideration'、'3M Consideration'、'3MB Consideration'、'4M Consideration'、'4MB Consideration'
 * @param {String} [opt.hsPA='Linear0.1'] 輸入Pitch Adjustment運算子，預設'Linear0.1'，僅用於依HMCR取自記憶且依PAR抽中之變數。種類：列舉字串，'Constant1'、'Constant2'、'Constant3'、'Linear0.1'、'Linear0.2'、'Linear0.3'、'Exponent0.1'、'Exponent0.2'、'Exponent0.3'、'Global Space'、'Available Space'、'Modified Global Best'
 * @param {Function} [opt.random] 輸入亂數產生函數，須回傳[0,1)之數字(同Math.random之約定，回傳值不檢測)。給了則該次呼叫之一切隨機取值(含初始和聲記憶、即興、音高調整、移民、再搜尋、局部搜尋)皆只經它，同題同選項同序列即得同結果(含適應函數被呼叫之序列)，同一函數勿同時交給多個進行中之呼叫；未給(undefined或null)則用Math.random(取整數時用wsemi之randomIntRange)。種類：函數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為結果物件，含鍵值bestSolution(全部已評估者中適應值最小者),hists,stopMode,stopNi,stopIteration(值同stopNi，為各演算法通用之別名),stopExecutions；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 */
async function omlHS(dps, funFit, opt = {}) {
    //Harmony Search, 和聲搜尋演算法

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值
    let c = chkParams([[dps, 'dps', kDps], [funFit, 'funFit', kFun]], opt, {
        Ni: [kPint, 10000], //最大Improvisation迭代次數
        Ns: [kPint, 20], //Harmony Memory Size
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
        hsHMCRStart: [kNum, 0.9], //初始HMCR (Harmony Memory Consideration Rate)
        hsHMCREnd: [kNum, 0.9], //最終HMCR
        hsHMCRDynamic: [kNum, 0], //動態HMCR
        hsPARStart: [kNum, 0.5], //初始PAR (Pitch Adjustment Rate)
        hsPAREnd: [kNum, 0.5], //最終PAR
        hsPARDynamic: [kNum, 0], //動態PAR
        hsHMC: [kEnum([ //Harmony Memory Consideration運算子
            'Original',
            '2M Consideration',
            '2MB Consideration',
            '3M Consideration',
            '3MB Consideration',
            '4M Consideration',
            '4MB Consideration',
        ]), 'Original'],
        hsPA: [kEnum([ //Pitch Adjustment運算子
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
            'Available Space',
            'Modified Global Best',
        ]), 'Linear0.1'],
        random: [kFun, undefined], //亂數產生函數(給了則一切隨機取值只經它)
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    dps = c.vs[0]
    let {
        Ni, Ns, NContiguous, NRepeat, NCore, ModeOutLimit, UseRepeat, UseImmigration, LocalSearchMethod,
        funGetBetter, funGenerationBefore, funGenerationAfter,
        hsHMCRStart, hsHMCREnd, hsHMCRDynamic,
        hsPARStart, hsPAREnd, hsPARDynamic,
        hsHMC, hsPA,
        random,
    } = c.o

    //R, 隨機取值之統一出口(見 _random.mjs)
    let R = _makeRandom(random)

    //Nd, 設計變數總數
    let Nd = size(dps)

    //funGenerationBefore, 每代開頭之自適應接口(可覆寫本代要用的超參數)
    //收 { params }, 可回傳 { params: { ... 覆寫的 keys } } 或 undefined
    //params 預設為 _dynamicValue 算出來的 hsHMCR/hsPAR 加上 hsHMC / hsPA / ModeOutLimit / LocalSearchMethod

    //funGenerationAfter, 每代結束後之自適應回饋接口
    //收 { params, childrenBestFitness }, 不需回傳
    //  params:              本代實際使用之超參數(已含 funGenerationBefore 之覆寫)
    //  childrenBestFitness: 本代所有 strategy(Immigration + LS, 每 Ns 代才跑)跑完後 memory[0].fitness
    //                       對齊 .bas history(i) 語意, 反映本代 params 全部影響(含 LS, 只在 strategy 代生效)

    //Ns最低需求檢查, 確保HMC內取memory index不會undefined
    //2M/2MB需2個不重複, 3M/3MB需3個, 4M/4MB需4個
    let hmcNsMin = {
        'Original': 1,
        '2M Consideration': 2,
        '2MB Consideration': 2,
        '3M Consideration': 3,
        '3MB Consideration': 3,
        '4M Consideration': 4,
        '4MB Consideration': 4,
    }
    let errMin = 'invalid opt.Ns: must be at least the minimum required by opt.hsHMC'
    if (Ns < hmcNsMin[hsHMC]) {
        return Promise.reject(errMin)
    }

    let iRepeat = 0 //初始化再搜尋次數
    let iContinue = 0 //初始化現在連續未更新次數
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
    let stopNi = 0 //停止時迭代次數
    let stopExecutions = 0 //停止時核心分析次數

    let memory = []

    //初始化harmony memory
    if (true) {

        for (let k = 0; k < Ns; k++) {

            //_genSolution
            let _s = _genSolution(dps, R)

            //calcFitness
            let s = await calcFitness(_s, 'init')

            //push
            memory.push(s)

        }

        //sortBy
        memory = sortBy(memory, 'fitness')

        //push
        hists.push(_cloneSolution(memory[0]))

        //bestSolution
        bestSolution = _cloneSolution(memory[0])

    }

    //pickMemoryIdxDiff, 從memory抽一個不在excludes內之idx
    let pickMemoryIdxDiff = (excludes = []) => {
        let excSet = new Set(excludes)
        let ia = R.randInt(0, Ns - 1)
        let safety = 0
        while (excSet.has(ia)) {
            ia = R.randInt(0, Ns - 1)
            safety++
            if (safety > Ns * 10) {
                //極端fallback, hmcNsMin已確保有足夠候選
                break
            }
        }
        return ia
    }

    //runHMCImpro, 即興一個新和聲, 對應AE_HS_HMC
    let runHMCImpro = (hsHMCR, hsPAR) => {

        let s = _defSolution(dps)

        for (let i = 0; i < Nd; i++) {

            let j = 0
            let n = dps[i].n

            //HMCR
            if (R.rand() < hsHMCR) {

                //從memory取ind, 依HMC模式
                if (hsHMC === 'Original') {
                    //隨機抽一個memory個體, 直接複製ind
                    let k = R.randInt(0, Ns - 1)
                    j = memory[k].ps[i].ind
                }
                else if (hsHMC === '2M Consideration') {
                    let ia = R.randInt(0, Ns - 1)
                    let ib = pickMemoryIdxDiff([ia])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    j = Math.round(0.6 * indexa + 0.6 * indexb)
                }
                else if (hsHMC === '2MB Consideration') {
                    let ia = 0 //最佳(memory已sortBy)
                    let ib = pickMemoryIdxDiff([ia])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    j = Math.round(0.6 * indexa + 0.6 * indexb)
                }
                else if (hsHMC === '3M Consideration') {
                    let ia = R.randInt(0, Ns - 1)
                    let ib = pickMemoryIdxDiff([ia])
                    let ic = pickMemoryIdxDiff([ia, ib])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    let indexc = memory[ic].ps[i].ind
                    //修正VB原碼疑似typo: 去除冗餘的 +rRatiod*indexd (預設0皆未指定)
                    j = Math.round(-0.4 * indexa + 0.5 * indexb + 0.7 * indexc)
                }
                else if (hsHMC === '3MB Consideration') {
                    let ia = 0
                    let ib = pickMemoryIdxDiff([ia])
                    let ic = pickMemoryIdxDiff([ia, ib])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    let indexc = memory[ic].ps[i].ind
                    j = Math.round(-0.4 * indexa + 0.5 * indexb + 0.7 * indexc)
                }
                else if (hsHMC === '4M Consideration') {
                    let ia = R.randInt(0, Ns - 1)
                    let ib = pickMemoryIdxDiff([ia])
                    let ic = pickMemoryIdxDiff([ia, ib])
                    let id = pickMemoryIdxDiff([ia, ib, ic])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    let indexc = memory[ic].ps[i].ind
                    let indexd = memory[id].ps[i].ind
                    j = Math.round(0.2 * indexa - 0.6 * indexb + 0.5 * indexc + 0.7 * indexd)
                }
                else if (hsHMC === '4MB Consideration') {
                    let ia = 0
                    let ib = pickMemoryIdxDiff([ia])
                    let ic = pickMemoryIdxDiff([ia, ib])
                    let id = pickMemoryIdxDiff([ia, ib, ic])
                    let indexa = memory[ia].ps[i].ind
                    let indexb = memory[ib].ps[i].ind
                    let indexc = memory[ic].ps[i].ind
                    let indexd = memory[id].ps[i].ind
                    j = Math.round(0.2 * indexa - 0.6 * indexb + 0.5 * indexc + 0.7 * indexd)
                }
                else {
                    throw new Error(`invalid hsHMC[${hsHMC}]`)
                }

                //PAR, Pitch Adjustment
                if (R.rand() < hsPAR) {

                    if (hsPA === 'Constant1') {
                        let im = 1
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Constant2') {
                        let im = R.randInt(1, 2)
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Constant3') {
                        let im = R.randInt(1, 3)
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Linear0.1') {
                        let im = R.randInt(1, Math.round(0.1 * n) + 1)
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Linear0.2') {
                        let im = R.randInt(1, Math.round(0.2 * n) + 1)
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Linear0.3') {
                        let im = R.randInt(1, Math.round(0.3 * n) + 1)
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Exponent0.1') {
                        let im = Math.floor(Math.pow(0.1 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Exponent0.2') {
                        let im = Math.floor(Math.pow(0.2 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Exponent0.3') {
                        let im = Math.floor(Math.pow(0.3 * n + 1, R.rand()))
                        j = (R.rand() < 0.5) ? j + im : j - im
                    }
                    else if (hsPA === 'Global Space') {
                        j = R.randInt(0, n - 1)
                    }
                    else if (hsPA === 'Available Space') {
                        //從memory該變數ind的[min, max]範圍內隨機
                        let iMax = memory[0].ps[i].ind
                        let iMin = memory[0].ps[i].ind
                        for (let k = 1; k < Ns; k++) {
                            if (iMax < memory[k].ps[i].ind) iMax = memory[k].ps[i].ind
                            if (iMin > memory[k].ps[i].ind) iMin = memory[k].ps[i].ind
                        }
                        //VB原碼假設j∈[iMin,iMax], 但HMC加權計算後j可能跑出範圍, 此處加swap防呆
                        if (R.rand() < 0.5) {
                            let lo = Math.min(j, iMax)
                            let hi = Math.max(j, iMax)
                            j = R.randInt(lo, hi)
                        }
                        else {
                            let lo = Math.min(j, iMin)
                            let hi = Math.max(j, iMin)
                            j = R.randInt(lo, hi)
                        }
                    }
                    else if (hsPA === 'Modified Global Best') {
                        //取目前最佳的該變數ind
                        j = memory[0].ps[i].ind
                    }
                    else {
                        throw new Error(`invalid hsPA[${hsPA}]`)
                    }
                }
            }
            else {
                //1-HMCR: 完全隨機
                j = R.randInt(0, n - 1)
            }

            //Limit
            j = _modifyParameter(j, n - 1, ModeOutLimit, R)

            //update
            s.ps[i].ind = j
            s.ps[i].value = dps[i].values[j]
        }

        return s
    }

    //paramsGiven, 使用端給之超參數, 每代皆由此組params, 使funGenerationBefore之覆寫只及於該代
    let paramsGiven = { hsHMC, hsPA, ModeOutLimit, LocalSearchMethod }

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
            hsHMCR: _dynamicValue(hsHMCRStart, hsHMCREnd, hsHMCRDynamic, iContinue, NContiguous),
            hsPAR: _dynamicValue(hsPARStart, hsPAREnd, hsPARDynamic, iContinue, NContiguous),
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

            //覆寫後之hsHMC可能需要更多個體, 以入口之同一張表重檢
            if (Ns < hmcNsMin[params.hsHMC]) {
                return Promise.reject(errMin)
            }
        }

        //把覆寫後的 params 賦值回 closure 變數(讓 runHMCImpro / strategyLocalSearch 自動讀)
        hsHMC = params.hsHMC
        hsPA = params.hsPA
        ModeOutLimit = params.ModeOutLimit
        LocalSearchMethod = params.LocalSearchMethod
        let hsHMCR = params.hsHMCR
        let hsPAR = params.hsPAR

        //Improvisation, 產生1個新和聲
        let _s = runHMCImpro(hsHMCR, hsPAR)

        //calcFitness
        let s = await calcFitness(_s, 'improvisation')

        //Replace: 若新和聲比memory最差好, 替換memory[Ns-1]
        if (memory[Ns - 1].fitness > s.fitness) {
            memory[Ns - 1] = s
            memory = sortBy(memory, 'fitness')
        }

        //strategyImmigration, 移民策略, 對應AE_HS_Strategy_Immigration
        //(對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        let strategyImmigration = async () => {

            //由後往前處理, 不變更當前最佳解memory[0], 故k是從Ns-1至1
            for (let k = Ns - 1; k >= 1; k--) {
                if (_isSameSolution(memory[k - 1], memory[k])) {

                    //_genSolution
                    let _s = _genSolution(dps, R)

                    //calcFitness
                    let s = await calcFitness(_s, 'strategyImmigration')

                    //update
                    memory[k] = s

                }
            }

            //sortBy
            memory = sortBy(memory, 'fitness')

        }

        //strategyLocalSearch, 局部搜尋策略 (對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        let strategyLocalSearch = async () => {

            //依LocalSearchMethod分派局部搜尋
            let s = await _localSearch(LocalSearchMethod, memory[0], dps, funFit, calcFitness, ModeOutLimit, { random })

            //check
            if (s.fitness >= memory[0].fitness) {
                return
            }

            //update
            memory[0] = s

        }

        //Strategy: 每Ns次迭代跑一次(對應VB之 If i Mod Ns = 0)
        if ((i + 1) % Ns === 0) {
            if (UseImmigration) {
                await strategyImmigration()
            }
            await strategyLocalSearch()
        }

        //push (對齊 .bas: hists 記錄 strategy 後之 final memory[0])
        hists.push(_cloneSolution(memory[0]))

        //iContinue (對齊 .bas: 反映 strategy 後之 final memory[0])
        if (fitnessLoop > memory[0].fitness) {
            fitnessLoop = memory[0].fitness
            iContinue = 0
        }
        else {
            iContinue += 1
        }

        //strategyRepeat, 再搜尋策略 (對齊 .bas 順序: 排在 bestSolution 更新後, 改善留到下代 evolution 才反映)
        let strategyRepeat = async () => {

            //由前往後處理, 不變更當前最佳解memory[0], 故k是從1至Ns-1
            for (let k = 1; k <= Ns - 1; k++) {

                //_genSolution
                let _s = _genSolution(dps, R)

                //calcFitness
                let s = await calcFitness(_s, 'strategyRepeat')

                //update
                memory[k] = s

            }

            //sortBy
            memory = sortBy(memory, 'fitness')

            //重產非最佳解未必會有更優最佳解, 仍須重置iContinue避免再搜尋策略弱化
            iContinue = 0

            //次數增加
            iRepeat += 1

        }
        if (UseRepeat && iContinue >= NContiguous && iRepeat < NRepeat) {
            await strategyRepeat()
        }

        //bestSolution, 於再搜尋之後才更新, 使其產生之較佳者亦計入(於本代停止者沒有下一代可反映); 再搜尋不變更memory[0], 故本代原有之最佳者仍在
        await updateBest(memory[0], i)

        //stopMode
        if (i >= Ni) {
            stopMode = `stop by Ni[${Ni}]`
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
                childrenBestFitness: memory[0].fitness,
            })
        }

        //stop
        if (isestr(stopMode)) {
            stopNi = i
            stopExecutions = iExecute
            break
        }

    }

    //r
    let r = {
        bestSolution,
        hists,
        stopMode,
        stopNi,
        stopIteration: stopNi, //跨演算法通用別名 (omlDE/RGA: stopNg / omlHS: stopNi / omlPSO/ACO: stopNl)
        stopExecutions,
    }

    return r
}


export default omlHS
