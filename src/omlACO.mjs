import size from 'lodash-es/size.js'
import map from 'lodash-es/map.js'
import sortBy from 'lodash-es/sortBy.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import isestr from 'wsemi/src/isestr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import { kNum, kPint, kBol, kFun, chkParams } from './_checkParam.mjs'
import { kModeOutLimit, kLocalSearchMethod } from './_optDecl.mjs'
import { kDps } from './_validateDps.mjs'
import _genSolution from './_genSolution.mjs'
import _isSameSolution from './_isSameSolution.mjs'
import _dynamicValue from './_dynamicValue.mjs'
import _pickByWeights from './_pickByWeights.mjs'
import _localSearch from './_localSearch.mjs'
import _cloneSolution, { _keepLowest } from './_cloneSolution.mjs'
import _penalizeFitness from './_penalizeFitness.mjs'
import { _createPheromone, _updatePheromone } from './_pheromone.mjs'
import { _makeRandom } from './_random.mjs'


/**
 * 蟻群最佳化(Ant Colony Optimization)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p4.omlACO.test.mjs Github}
 * @memberOf w-optimization
 * @param {Array} dps 輸入設計變數陣列，各元素為{ values: [可用值], n: 可用值數量 }。種類：非空陣列，必給；元素為一般物件，values為非空陣列(元素為可用值，任意值，由funFit自行解讀，不檢)，n為有效數字，正整數(數字字串轉換後使用)且須等於values長度；不改寫呼叫端之陣列，亦不複製其可用值，適應函數、回呼與結果所得之value即為values內之同一個值
 * @param {Function} funFit 輸入適應函數，將傳入各設計變數所取之值陣列，需回傳適應函數值，以求解最小值為目標，回傳NaN或+-Infinity時一律視為最差(記為Infinity)而繼續搜尋。種類：函數，必給
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件為無效(因宣告opt.random此嚴格鍵，訊息為invalid opt: must be a readable object)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.Nl=10000] 輸入最大總迴圈數，預設10000，實際至多執行Nl+1輪(序號0至Nl)，達上限而停止時stopNl為Nl。種類：有效數字，正整數
 * @param {Number|String} [opt.Na=40] 輸入螞蟻數，預設40。種類：有效數字，正整數
 * @param {Number|String} [opt.NContiguous=100] 輸入最大最佳解連續未更新次數，預設100。種類：有效數字，正整數
 * @param {Number|String} [opt.NRepeat=1] 輸入最大再搜尋次數，預設1，僅於opt.UseRepeat為true時有作用。種類：有效數字，正整數
 * @param {Number|String} [opt.NCore=1000000] 輸入最大核心執行次數(適應函數之評估次數)，預設1000000，每代結束時才比對，初始族群與進行中之一代(含其局部搜尋)不中途停止，故實際次數stopExecutions可能超過此值。種類：有效數字，正整數
 * @param {Boolean} [opt.UseRepeat=true] 輸入是否使用再搜尋策略，預設true。種類：布林，只收true或false('true'、'n'、1等皆為無效)
 * @param {Boolean} [opt.UseImmigration=true] 輸入是否使用移民策略，預設true。種類：布林，說明同opt.UseRepeat
 * @param {String} [opt.LocalSearchMethod='NelderMead'] 輸入局部搜尋方法，預設'NelderMead'。種類：列舉字串，'None'(不做局部搜尋)、'Neighbor'、'TA'、'SA'、'OneGold'、'Gold'、'NelderMead'
 * @param {String} [opt.ModeOutLimit='Mapping'] 輸入設計變數指標超過範圍之處理方式，預設'Mapping'，僅於opt.LocalSearchMethod為'Neighbor'、'TA'、'SA'時有作用：螞蟻選點不會超出範圍，其餘局部搜尋方法亦不使用本選項。種類：列舉字串，'Mapping'、'Limit'、'Random'
 * @param {Boolean} [opt.UseForcedExplore=true] 輸入是否每代強制重產後半族群，預設true，執行再搜尋之該代除外。種類：布林，說明同opt.UseRepeat
 * @param {Function} [opt.funGetBetter] 輸入有更優解出現時呼叫之函數，將傳入(最佳解,迴圈序號)，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funEndLoop] 輸入每次主迴圈結束後呼叫之函數，將傳入(整個蟻群陣列,最佳解,迴圈序號)，停止之那一輪不呼叫，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationBefore] 輸入每代開頭之自適應接口，將傳入{ params }，可回傳{ params: { 覆寫之鍵 } }以覆寫本代超參數(回傳值不檢測)；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funGenerationAfter] 輸入每代結束後之自適應回饋接口，將傳入{ params, childrenBestFitness }，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Number|String} [opt.acoExploitationRateStart=0.8] 輸入初始開發率(大為開發，小為探索)，預設0.8。種類：有效數字
 * @param {Number|String} [opt.acoExploitationRateEnd=0.8] 輸入最終開發率，預設0.8。種類：有效數字
 * @param {Number|String} [opt.acoExploitationRateDynamic=0] 輸入動態開發率，預設0，僅於opt.acoExploitationRateStart與opt.acoExploitationRateEnd不同時有作用。種類：有效數字
 * @param {Number|String} [opt.acoAlphaStart=0.1] 輸入初始全域費洛蒙更新係數，預設0.1。種類：有效數字
 * @param {Number|String} [opt.acoAlphaEnd=0.1] 輸入最終全域費洛蒙更新係數，預設0.1。種類：有效數字
 * @param {Number|String} [opt.acoAlphaDynamic=0] 輸入動態全域費洛蒙更新係數，預設0，僅於opt.acoAlphaStart與opt.acoAlphaEnd不同時有作用。種類：有效數字
 * @param {Number|String} [opt.acoRoStart=0.1] 輸入初始區域費洛蒙更新係數，預設0.1。種類：有效數字
 * @param {Number|String} [opt.acoRoEnd=0.1] 輸入最終區域費洛蒙更新係數，預設0.1。種類：有效數字
 * @param {Number|String} [opt.acoRoDynamic=0] 輸入動態區域費洛蒙更新係數，預設0，僅於opt.acoRoStart與opt.acoRoEnd不同時有作用。種類：有效數字
 * @param {Function} [opt.random] 輸入亂數產生函數，須回傳[0,1)之數字(同Math.random之約定，回傳值不檢測)。給了則該次呼叫之一切隨機取值(含初始族群、各螞蟻之選點、移民、再搜尋、強制探索、局部搜尋)皆只經它，同題同選項同序列即得同結果(含適應函數被呼叫之序列)，同一函數勿同時交給多個進行中之呼叫；未給(undefined或null)則用Math.random(取整數時用wsemi之randomIntRange)。種類：函數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為結果物件，含鍵值bestSolution(全部已評估者中適應值最小者),hists,stopMode,stopNl,stopIteration(值同stopNl，為各演算法通用之別名),stopExecutions；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 */
async function omlACO(dps, funFit, opt = {}) {
    //Ant Colony Optimization, 蟻群最佳化

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值
    let c = chkParams([[dps, 'dps', kDps], [funFit, 'funFit', kFun]], opt, {
        Nl: [kPint, 10000], //最大總迴圈數
        Na: [kPint, 40], //螞蟻數
        NContiguous: [kPint, 100], //最大最佳解連續未更新次數
        NRepeat: [kPint, 1], //最大再搜尋次數
        NCore: [kPint, 1000000], //最大核心執行次數
        UseRepeat: [kBol, true], //是否使用再搜尋策略 (達門檻重產 1..Na-1)
        UseImmigration: [kBol, true], //是否使用移民策略
        LocalSearchMethod: [kLocalSearchMethod, 'NelderMead'], //局部搜尋方法 ('None' = 不做局部搜尋)
        ModeOutLimit: [kModeOutLimit, 'Mapping'], //設計變數指標超過範圍之處理方式, 只供局部搜尋'Neighbor'、'TA'、'SA'使用(螞蟻選點不會超出範圍)
        UseForcedExplore: [kBol, true], //是否每代強制重產後半族群Na/2..Na-1 (ACO特有內建探索, VB原碼此分支always-on)
        funGetBetter: [kFun, undefined], //當有更優解出現時呼叫函數
        funEndLoop: [kFun, undefined], //每次主迴圈結束後呼叫函數
        funGenerationBefore: [kFun, undefined], //每代開頭之自適應接口(可覆寫本代要用的超參數)
        funGenerationAfter: [kFun, undefined], //每代結束後之自適應回饋接口
        acoExploitationRateStart: [kNum, 0.8], //初始開發率 (大=開發, 小=探索)
        acoExploitationRateEnd: [kNum, 0.8], //最終開發率
        acoExploitationRateDynamic: [kNum, 0], //動態開發率
        acoAlphaStart: [kNum, 0.1], //初始全域費洛蒙更新係數
        acoAlphaEnd: [kNum, 0.1], //最終全域費洛蒙更新係數
        acoAlphaDynamic: [kNum, 0], //動態全域費洛蒙更新係數
        acoRoStart: [kNum, 0.1], //初始區域費洛蒙更新係數
        acoRoEnd: [kNum, 0.1], //最終區域費洛蒙更新係數
        acoRoDynamic: [kNum, 0], //動態區域費洛蒙更新係數
        random: [kFun, undefined], //亂數產生函數(給了則一切隨機取值只經它)
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    dps = c.vs[0]
    let {
        Nl, Na, NContiguous, NRepeat, NCore, UseRepeat, UseImmigration, LocalSearchMethod, ModeOutLimit, UseForcedExplore,
        funGetBetter, funEndLoop, funGenerationBefore, funGenerationAfter,
        acoExploitationRateStart, acoExploitationRateEnd, acoExploitationRateDynamic,
        acoAlphaStart, acoAlphaEnd, acoAlphaDynamic,
        acoRoStart, acoRoEnd, acoRoDynamic,
        random,
    } = c.o

    //R, 隨機取值之統一出口(見 _random.mjs)
    let R = _makeRandom(random)

    //Nd, 設計變數總數
    let Nd = size(dps)

    //funGenerationBefore, 每代開頭之自適應接口(可覆寫本代要用的超參數)
    //收 { params }, 可回傳 { params: { ... 覆寫的 keys } } 或 undefined
    //params 預設為 _dynamicValue 算出來的 acoExploitationRate / acoAlpha / acoRo 加上 ModeOutLimit / LocalSearchMethod

    //funGenerationAfter, 每代結束後之自適應回饋接口
    //收 { params, childrenBestFitness }, 不需回傳
    //  params:              本代實際使用之超參數(已含 funGenerationBefore 之覆寫)
    //  childrenBestFitness: 本代所有 strategy(Immigration + LS + Repeat/ForcedExplore)跑完後 ants[0].fitness
    //                       對齊 .bas history(i) 語意, 反映本代 params 全部影響(含 LS)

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
    let stopNl = 0 //停止時迴圈數
    let stopExecutions = 0 //停止時核心分析次數

    let ants = []

    //pheromone.values[i][j] = 第i個變數的第j個ind的費洛蒙值; 初始全0
    let pheromone = _createPheromone(map(dps, 'n'))

    //pheromoneUpdate, 對應AE_ACO_Pheromone_UpdatingRule, 更新ant[k]路徑上的費洛蒙
    let pheromoneUpdate = (ant, rRatio) => {
        //rPheromone: fitness越小, 費洛蒙越大
        let rPheromone
        if (ant.fitness >= 1) {
            rPheromone = ant.fitness
        }
        else {
            rPheromone = Math.exp(ant.fitness) / Math.exp(1)
        }
        rPheromone = 1 / rPheromone

        _updatePheromone(pheromone, map(ant.ps, 'ind'), rRatio, ant.fitness, rPheromone)
    }

    //初始化族群: 隨機產生Na隻螞蟻, 各做Local Updating Rule
    if (true) {

        for (let k = 0; k < Na; k++) {
            let _s = _genSolution(dps, R)
            let s = await calcFitness(_s, 'init')
            ants.push(s)
            pheromoneUpdate(s, acoRoStart) //初始用acoRoStart當Local ratio
        }

        //sortBy
        ants = sortBy(ants, 'fitness')

        //Global Updating Rule (對最佳螞蟻路徑)
        pheromoneUpdate(ants[0], acoAlphaStart)

        //push
        hists.push(_cloneSolution(ants[0]))

        //bestSolution
        bestSolution = _cloneSolution(ants[0])

    }

    //runBehavior, 對應AE_ACO_Behavior: 每隻螞蟻循費洛蒙產生新路徑
    let runBehavior = async (acoExploitationRate, acoAlpha, acoRo) => {

        for (let k = 0; k < Na; k++) {

            for (let i = 0; i < Nd; i++) {

                //計算沒費洛蒙的節點數
                let row = pheromone.values[i]
                let pn = row.length
                let noPheromoneN = 0
                for (let j = 0; j < pn; j++) {
                    if (row[j] === 0) {
                        noPheromoneN++
                    }
                }

                let j

                if (R.rand() < acoExploitationRate) {
                    //Exploitation 開發: 選有費洛蒙的節點(按權重)
                    if (noPheromoneN === pn) {
                        //全部都沒費洛蒙 → 隨機任一
                        j = R.randInt(0, pn - 1)
                    }
                    else {
                        //至少有1點有費洛蒙 → 按權重加權挑選
                        j = _pickByWeights(row, R.rand())
                    }
                }
                else {
                    //Exploration 探索: 選沒費洛蒙的節點
                    if (noPheromoneN === pn || noPheromoneN === 0) {
                        //全部沒/全部有費洛蒙 → 隨機任一
                        j = R.randInt(0, pn - 1)
                    }
                    else {
                        //收集沒費洛蒙的節點清單, 隨機選一
                        let excList = []
                        for (let jj = 0; jj < pn; jj++) {
                            if (row[jj] === 0) {
                                excList.push(jj)
                            }
                        }
                        j = excList[R.randInt(0, excList.length - 1)]
                    }
                }

                ants[k].ps[i].ind = j
                ants[k].ps[i].value = dps[i].values[j]
            }

            //calcFitness
            let s = await calcFitness(ants[k], 'behavior')
            ants[k] = s
        }

        //Local Updating Rule (對每隻螞蟻)
        for (let k = 0; k < Na; k++) {
            pheromoneUpdate(ants[k], acoRo)
        }

        //Move Best Location
        ants = sortBy(ants, 'fitness')

        //Global Updating Rule (對最佳螞蟻)
        pheromoneUpdate(ants[0], acoAlpha)
    }

    //paramsGiven, 使用端給之超參數, 每代皆由此組params, 使funGenerationBefore之覆寫只及於該代
    let paramsGiven = { ModeOutLimit, LocalSearchMethod }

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

    //fitnessLoop, 各代於再搜尋與強制探索之前之最小適應值, 供計算連續未更新次數; 不以bestSolution比較, 使兩者所得之較佳者計入最佳解後, 固定種子之評估序列與停止時機不變
    let fitnessLoop = bestSolution.fitness

    //搜尋
    let i = -1
    while (true) {
        i++

        //params: 本代要用的超參數, 預設由 _dynamicValue + opt 提供, 外部可透過 funGenerationBefore 覆寫
        let params = {
            acoExploitationRate: _dynamicValue(acoExploitationRateStart, acoExploitationRateEnd, acoExploitationRateDynamic, iContinue, NContiguous),
            acoAlpha: _dynamicValue(acoAlphaStart, acoAlphaEnd, acoAlphaDynamic, iContinue, NContiguous),
            acoRo: _dynamicValue(acoRoStart, acoRoEnd, acoRoDynamic, iContinue, NContiguous),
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
        }

        //把覆寫後的 params 賦值回 closure 變數(讓既有 strategyImmigration / strategyLocalSearch / strategyRepeat / forcedExplore 自動讀)
        ModeOutLimit = params.ModeOutLimit
        LocalSearchMethod = params.LocalSearchMethod
        let acoExploitationRate = params.acoExploitationRate
        let acoAlpha = params.acoAlpha
        let acoRo = params.acoRo

        //Behavior
        await runBehavior(acoExploitationRate, acoAlpha, acoRo)

        //strategyImmigration, 移民策略 (對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        //對應 AE_ACO_Strategy_Immigration
        let strategyImmigration = async () => {

            //由後往前處理, 不變更當前最佳螞蟻ants[0], 故k是從Na-1至1
            for (let k = Na - 1; k >= 1; k--) {
                if (_isSameSolution(ants[k - 1], ants[k])) {
                    let _s = _genSolution(dps, R)
                    let s = await calcFitness(_s, 'strategyImmigration')
                    ants[k] = s
                    pheromoneUpdate(s, acoRo)
                }
            }

            //sortBy
            ants = sortBy(ants, 'fitness')

        }
        if (UseImmigration) {
            await strategyImmigration()
        }

        //strategyLocalSearch, 局部搜尋策略 (對齊 .bas 順序: 排在 hists / bestSolution 之前, 改善立即反映)
        let strategyLocalSearch = async () => {

            //依LocalSearchMethod分派局部搜尋
            let s = await _localSearch(LocalSearchMethod, ants[0], dps, funFit, calcFitness, ModeOutLimit, { random })

            //check
            if (s.fitness >= ants[0].fitness) {
                return
            }

            //update
            ants[0] = s

        }
        await strategyLocalSearch()

        //push history (對齊 .bas: hists 記錄 strategy 後之 final ants[0])
        hists.push(_cloneSolution(ants[0]))

        //bestSolution (對齊 .bas: bestSolution / iContinue 反映 strategy 後之 final ants[0])
        await updateBest(ants[0], i)
        if (fitnessLoop > ants[0].fitness) {
            fitnessLoop = ants[0].fitness
            iContinue = 0
        }
        else {
            iContinue += 1
        }

        //strategyRepeat, 對應VB原碼Repeat雙分支
        //達門檻: 重產 ant[1..Na-1] + 重置iContinue + iRepeat++
        //否則: 重產 ant[Na/2..Na-1] (ACO特有強制探索, 可關)
        if (UseRepeat && iContinue >= NContiguous && iRepeat < NRepeat) {

            for (let k = 1; k <= Na - 1; k++) {
                let _s = _genSolution(dps, R)
                let s = await calcFitness(_s, 'strategyRepeat')
                ants[k] = s
                pheromoneUpdate(s, acoRo)
            }
            ants = sortBy(ants, 'fitness')
            iContinue = 0
            iRepeat += 1

        }
        else if (UseForcedExplore) {

            //強制重產後半族群作為探索, 不重置iContinue
            let kStart = Math.floor(Na / 2)
            for (let k = kStart; k <= Na - 1; k++) {
                let _s = _genSolution(dps, R)
                let s = await calcFitness(_s, 'strategyForcedExplore')
                ants[k] = s
                pheromoneUpdate(s, acoRo)
            }
            ants = sortBy(ants, 'fitness')

        }

        //再搜尋或強制探索產生之較佳者亦計入最佳解: 下一代即改寫各解, 不於此計入則遺失; Na為1時強制探索會取代ants[0], 故其前亦須更新一次
        await updateBest(ants[0], i)

        //stopMode
        if (i >= Nl) {
            stopMode = `stop by Nl[${Nl}]`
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
                childrenBestFitness: ants[0].fitness,
            })
        }

        //stop
        if (isestr(stopMode)) {
            stopNl = i
            stopExecutions = iExecute
            break
        }

        //funEndLoop
        if (isfun(funEndLoop)) {
            await funEndLoop(_cloneSolution(ants), _cloneSolution(bestSolution), i)
        }

    }

    //r
    let r = {
        bestSolution,
        hists,
        stopMode,
        stopNl,
        stopIteration: stopNl, //跨演算法通用別名 (omlDE/RGA: stopNg / omlHS: stopNi / omlPSO/ACO: stopNl)
        stopExecutions,
    }

    return r
}


export default omlACO
