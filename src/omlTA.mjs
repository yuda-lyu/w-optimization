import map from 'lodash-es/map.js'
import isestr from 'wsemi/src/isestr.mjs'
import isfun from 'wsemi/src/isfun.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import { kNum, kPint, kBol, kFun, kEnum, chkParams } from './_checkParam.mjs'
import { kModeOutLimit } from './_optDecl.mjs'
import { kDps, kInitSolution } from './_validateDps.mjs'
import _genSolution from './_genSolution.mjs'
import _cloneSolution, { _takeValues } from './_cloneSolution.mjs'
import _randPickNeighbor from './_randPickNeighbor.mjs'
import { _makeRandom } from './_random.mjs'
import _penalizeFitness, { _diffFitness } from './_penalizeFitness.mjs'


//makeThreshold, 產生逐輪計算門檻之函數, 對應VB之AE_TA_ThresholdList; num為輪數, 不預先配置與輪數等長之陣列
//回傳之函數輸入輪之序號i(自0起), 指數衰減者以累乘計算, 故須自第0輪起每輪恰呼叫一次
//修正VB原碼Trapezoid之typo (iN3 = iNum - iN1 = iN2 應為 iNum - iN1 - iN2)
function makeThreshold(thresholdType, thresholdInitial, num) {

    if (thresholdType === 'Arithmetic Series') {
        //線性下降: T0 * (N-i) / (N-1)
        //對應VB 1-based之 (iNum - i) / (iNum - 1), JS 0-based改為 (num-1-i)/(num-1)
        return (i) => thresholdInitial * (num - 1 - i) / Math.max(num - 1, 1)
    }
    else if (thresholdType === 'Geometric Series') {
        //指數衰減: T[i+1] = T[i] * 0.6
        let rRatio = 0.6
        let rTemp = thresholdInitial
        return () => {
            let r = rTemp
            rTemp = rTemp * rRatio
            return r
        }
    }
    else if (thresholdType === 'Trapezoid Series') {
        //梯形: 前1/3線性降, 中1/2保持, 後1/3再線性降
        //注意: VB原碼此處有 typo (iN3 = iNum - iN1 = iN2), 本實作修正
        let iN1 = Math.floor(num / 3)
        let iN2 = Math.floor(num / 2)
        let iN3 = num - iN1 - iN2 //修正: 原VB是 iNum - iN1 = iN2 (typo)
        let denom = Math.max(iN1 + iN3 - 1, 1)
        //對應VB 1-based: rThresholdInitial * (iN1 + iN3 - i) / (iN1 + iN3 - 1)
        //JS 0-based, k 對應 VB k+1, 故 (iN1+iN3 - (k+1)) = iN1+iN3-1 - k
        let getDown = (k) => thresholdInitial * (iN1 + iN3 - 1 - k) / denom
        //中段保持(用iN1-1處之值), 輪數不足3者沒有前段而取0
        let midValue = iN1 > 0 ? getDown(iN1 - 1) : 0
        return (i) => {
            if (i < iN1) {
                return getDown(i)
            }
            if (i < iN1 + iN2) {
                return midValue
            }
            return getDown(i - iN2) //後段線性降, 接續前段
        }
    }
    else {
        throw new Error('invalid thresholdType')
    }
}


/**
 * 門檻接受法(Threshold Accepting，SA之確定性變體)
 *
 * 此版本同時支援「主演算法」與「LocalSearch helper」雙用途:
 * 主演算法不傳opt.initSolution，內部隨機初始化；LocalSearch傳opt.initSolution與opt.calcFitness(共享caller之iExecute counter)
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p2.omlTA.test.mjs Github}
 * @memberOf w-optimization
 * @param {Array} dps 輸入設計變數陣列，各元素為{ values: [可用值], n: 可用值數量 }。種類：非空陣列，必給；元素為一般物件，values為非空陣列(元素為可用值，任意值，由funFit自行解讀，不檢)，n為有效數字，正整數(數字字串轉換後使用)且須等於values長度；不改寫呼叫端之陣列，亦不複製其可用值，適應函數、回呼與結果所得之value即為values內之同一個值
 * @param {Function} funFit 輸入適應函數，將傳入各設計變數所取之值陣列，需回傳適應函數值，以求解最小值為目標，回傳NaN或+-Infinity時一律視為最差(記為Infinity)而繼續搜尋。種類：函數，必給
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件為無效(因宣告opt.random此嚴格鍵，訊息為invalid opt: must be a readable object)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.Nl=10000] 輸入最大總迴圈數，預設10000，實際至多執行Nl輪(序號0至Nl-1，與omlSA等多執行1輪者不同)，達上限而停止時stopNl為Nl。種類：有效數字，正整數
 * @param {Number|String} [opt.NContiguous=200] 輸入最大最佳解連續未更新次數，預設200。種類：有效數字，正整數
 * @param {Number|String} [opt.NCore=1000000] 輸入最大核心執行次數(適應函數之評估次數)，預設1000000，每輪結束時才比對，初始解與第1輪必執行，故實際次數stopExecutions可能超過此值；給了opt.calcFitness時無作用。種類：有效數字，正整數
 * @param {String} [opt.ModeOutLimit='Mapping'] 輸入設計變數指標超過範圍之處理方式，預設'Mapping'。種類：列舉字串，'Mapping'、'Limit'、'Random'
 * @param {String} [opt.taThresholdType='Geometric Series'] 輸入門檻數列型態，預設'Geometric Series'。種類：列舉字串，'Arithmetic Series'、'Geometric Series'、'Trapezoid Series'
 * @param {Number|String} [opt.taThresholdInitial=1] 輸入初始門檻，預設1，可為負，此時改善量不足者不採用為現解，但仍計入bestSolution。種類：有效數字
 * @param {Boolean} [opt.UseHists=true] 輸入是否收集hists陣列，預設true。種類：布林，只收true或false('true'、'n'、1等皆為無效)
 * @param {Function} [opt.funGetBetter] 輸入有更優解出現時呼叫之函數，將傳入(最佳解,迴圈序號)，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.funEndLoop] 輸入每次主迴圈結束後呼叫之函數，將傳入(現解,最佳解,迴圈序號)，因NContiguous或NCore而停止之那一輪不呼叫，回傳值不使用；可回傳Promise，等其完成才繼續，拋錯或reject時整次呼叫以同一原因reject。種類：函數
 * @param {Function} [opt.calcFitness] 輸入計算適應度之函數，供LocalSearch模式共享呼叫次數計數，將傳入(解物件,來源字串)，需回傳{ ps, fitness }；給了則不呼叫funFit，評估次數由該函數自行計數，結果之stopExecutions為0，opt.NCore無作用。種類：函數
 * @param {Object} [opt.initSolution] 輸入初始解(LocalSearch模式)，不給則隨機初始化。種類：一般物件，ps為非空陣列(元素為本套件內部結構，不逐一檢測)，fitness為適應函數值(數字或數字字串，轉換後使用，另收+-Infinity作為懲罰值)；各變數之值依其ind取自dps，不使用給入之value(ind不是該變數之有效指標者除外)
 * @param {Function} [opt.random] 輸入亂數產生函數，須回傳[0,1)之數字(同Math.random之約定，回傳值不檢測)。給了則該次呼叫之一切隨機取值皆只經它，同題同選項同序列即得同結果(含適應函數被呼叫之序列)，同一函數勿同時交給多個進行中之呼叫；未給(undefined或null)則用Math.random(取整數時用wsemi之randomIntRange)。種類：函數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為結果物件，含鍵值bestSolution(全部已評估者與初始解中適應值最小者，不論是否曾被採用),hists,stopMode,stopNl,stopExecutions；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 */
async function omlTA(dps, funFit, opt = {}) {
    //Threshold Accepting, 門檻接受法 (SA之確定性變體)
    //此版本同時支援「主演算法」與「LocalSearch helper」雙用途:
    //  - 主演算法: 不傳opt.initSolution, 內部隨機初始化
    //  - LocalSearch: 傳opt.initSolution + opt.calcFitness(共享caller之iExecute counter)

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值
    let c = chkParams([[dps, 'dps', kDps], [funFit, 'funFit', kFun]], opt, {
        Nl: [kPint, 10000], //最大總迴圈數
        NContiguous: [kPint, 200], //最大最佳解連續未更新次數
        NCore: [kPint, 1000000], //最大核心執行次數
        ModeOutLimit: [kModeOutLimit, 'Mapping'], //設計變數指標超過範圍之處理方式
        taThresholdType: [kEnum(['Arithmetic Series', 'Geometric Series', 'Trapezoid Series']), 'Geometric Series'], //門檻數列型態
        taThresholdInitial: [kNum, 1.0], //初始門檻
        UseHists: [kBol, true],
        funGetBetter: [kFun, undefined], //當有更優解出現時呼叫函數
        funEndLoop: [kFun, undefined], //每次主迴圈結束後呼叫函數
        calcFitness: [kFun, undefined], //可由caller傳入以共享counter
        initSolution: [kInitSolution, undefined], //可由caller傳入(LocalSearch模式)
        random: [kFun, undefined], //亂數產生函數(給了則一切隨機取值只經它)
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    dps = c.vs[0]
    let { Nl, NContiguous, NCore, ModeOutLimit, taThresholdType, taThresholdInitial, UseHists, funGetBetter, funEndLoop, random } = c.o

    //R, 隨機取值之統一出口(見 _random.mjs)
    let R = _makeRandom(random)

    //iExecute
    let iExecute = 0

    //calcFitness, 可由caller傳入以共享counter
    let calcFitness = c.o.calcFitness
    if (!isfun(calcFitness)) {
        calcFitness = async (_s, from) => {
            iExecute++
            let _ps = map(_s.ps, 'value')
            let f = funFit(_ps)
            if (ispm(f)) {
                f = await f
            }
            return {
                ps: _s.ps,
                fitness: _penalizeFitness(f),
            }
        }
    }
    else {
        //caller傳入者亦須經同一處置
        let _calcFitness = calcFitness
        calcFitness = async (_s, from) => {
            let r = await _calcFitness(_s, from)
            return { ...r, fitness: _penalizeFitness(r.fitness) }
        }
    }

    //初始solution
    let initSolution = c.o.initSolution
    let s
    if (initSolution) {
        s = _takeValues(initSolution, dps) //已於檢測時複製
        s.fitness = _penalizeFitness(s.fitness)
    }
    else {
        let _s = _genSolution(dps, R)
        s = await calcFitness(_s, 'init')
    }

    //getThreshold, 各輪之門檻(共Nl輪)
    let getThreshold = makeThreshold(taThresholdType, taThresholdInitial, Nl)

    let bestSolution = _cloneSolution(s)
    let hists = []
    let stopMode = ''
    let stopNl = 0
    let stopExecutions = 0
    let iContinue = 0

    //fitnessLoop, 現解歷來之最小適應值, 供計算連續未更新次數; 不以bestSolution比較, 使未被採用之較佳者計入最佳解後, 固定種子之評估序列與停止時機不變
    let fitnessLoop = s.fitness

    if (UseHists) {
        hists.push(_cloneSolution(s))
    }

    //搜尋
    let i = -1
    while (true) {
        i++

        if (i >= Nl) {
            stopMode = `stop by Nl[${Nl}]`
            stopNl = i
            stopExecutions = iExecute
            break
        }

        //隨機鄰點
        let neighborResult = _randPickNeighbor(s, dps, ModeOutLimit, R)
        let neighbor
        if (neighborResult.changed) {
            neighbor = await calcFitness({ ps: neighborResult.ps }, 'neighbor')
        }
        else {
            neighbor = { ps: neighborResult.ps, fitness: s.fitness }
        }

        //接受判定: ΔF < 該輪門檻 則接受
        let rFitness = _diffFitness(neighbor.fitness, s.fitness)
        if (rFitness < getThreshold(i)) {
            s = neighbor
        }

        //更新bestSolution, 較現解低而未被採用者(門檻為負)亦為已評估者, 故一併比較
        let sLower = rFitness < 0 ? neighbor : s
        if (bestSolution.fitness > sLower.fitness) {
            bestSolution = _cloneSolution(sLower)
            if (isfun(funGetBetter)) {
                await funGetBetter(_cloneSolution(bestSolution), i)
            }
        }

        //iContinue
        if (fitnessLoop > s.fitness) {
            fitnessLoop = s.fitness
            iContinue = 0
        }
        else {
            iContinue += 1
        }

        if (UseHists) {
            hists.push(_cloneSolution(s))
        }

        //stopMode
        if (iContinue >= NContiguous) {
            stopMode = `stop by iContinue[${iContinue}] >= NContiguous[${NContiguous}]`
        }
        else if (iExecute >= NCore) {
            stopMode = `stop by iExecute[${iExecute}] >= NCore[${NCore}]`
        }

        if (isestr(stopMode)) {
            stopNl = i
            stopExecutions = iExecute
            break
        }

        if (isfun(funEndLoop)) {
            await funEndLoop(_cloneSolution(s), _cloneSolution(bestSolution), i)
        }
    }

    return {
        bestSolution,
        hists,
        stopMode,
        stopNl,
        stopExecutions,
    }
}


export default omlTA
