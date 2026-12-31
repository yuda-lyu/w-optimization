import map from 'lodash-es/map.js'
import isfun from 'wsemi/src/isfun.mjs'
import ispm from 'wsemi/src/ispm.mjs'
import { kFun, kEnum, chkParams } from './_checkParam.mjs'
import { kModeOutLimit } from './_optDecl.mjs'
import { kDps, kInitSolution } from './_validateDps.mjs'
import _genSolution from './_genSolution.mjs'
import _cloneSolution, { _takeValues, _keepLowest } from './_cloneSolution.mjs'
import _modifyParameter from './_modifyParameter.mjs'
import { _makeRandom } from './_random.mjs'
import _penalizeFitness, { _diffFitness } from './_penalizeFitness.mjs'


//sdmNeighbor, 對每變數試 ±1, 選最大改善方向作為下一步, 對應VB之AE_SDM_Neighbor
//回傳: { ps, fitness, level, dir } — level/dir記住來源方向(下次跳過避免回頭)
//R, 隨機取值之統一出口(見 _random.mjs), 僅 ModeOutLimit 為 'Random' 時用到
async function sdmNeighbor(sCurrent, dps, ModeOutLimit, calcFitness, lastLevel, lastDir, R) {

    let Nd = dps.length
    let sMove = _cloneSolution(sCurrent)
    let rFitnessImprove = 0
    let levelOut = -1
    let dirOut = 0

    for (let i = 0; i < Nd; i++) {
        for (let k = -1; k <= 1; k += 2) {

            //跳過「來源方向」: 上次從 i 變數 k=-dir 方向跳來, 這次不要回頭
            if (lastLevel === i && lastDir === -k) {
                continue
            }

            //新ind
            let oldInd = sCurrent.ps[i].ind
            let j = oldInd + k
            j = _modifyParameter(j, dps[i].n - 1, ModeOutLimit, R)

            //ind真的有變才算fitness
            if (j !== oldInd) {
                let _ps = _cloneSolution(sCurrent.ps)
                _ps[i].ind = j
                _ps[i].value = dps[i].values[j]
                let neighbor = await calcFitness({ ps: _ps }, 'sdmNeighbor')

                //記錄最大改善
                let improve = _diffFitness(sCurrent.fitness, neighbor.fitness)
                if (rFitnessImprove < improve) {
                    rFitnessImprove = improve
                    sMove = neighbor
                    levelOut = i
                    dirOut = k
                }
            }
        }
    }

    return { sMove, level: levelOut, dir: dirOut }
}


//sdmGold, 沿差分梯度方向用黃金比例步長搜尋, 找凹槽後二分法精煉
//對應VB之AE_SDM_Gold
async function sdmGold(sOriginal, dps, calcFitness) {

    let Nd = dps.length
    let rDifference = [] //rDifference[i][k] (k=0: -1方向, k=1: +1方向)
    let rSide = [] //rSide[i][k], 兩側鄰點之fitness
    let rGradient = new Array(Nd).fill(0)
    let sEver = _cloneSolution(sOriginal)

    //Step1: 計算各變數兩側fitness差
    for (let i = 0; i < Nd; i++) {
        rDifference.push([0, 0])
        rSide.push([Infinity, Infinity])
        for (let k = 0; k <= 1; k++) {
            let kSign = (k === 0) ? -1 : 1
            let oldInd = sOriginal.ps[i].ind
            let j = oldInd + kSign
            j = _modifyParameter(j, dps[i].n - 1, 'Limit') //Gold硬性用limit

            if (j !== oldInd) {
                let _ps = _cloneSolution(sOriginal.ps)
                _ps[i].ind = j
                _ps[i].value = dps[i].values[j]
                let neighbor = await calcFitness({ ps: _ps }, 'sdmGold')

                if (sEver.fitness > neighbor.fitness) {
                    sEver = neighbor
                }

                rDifference[i][k] = _diffFitness(sOriginal.fitness, neighbor.fitness)
                rSide[i][k] = neighbor.fitness
            }
            else {
                rDifference[i][k] = 0
            }
        }
    }

    //Step2: 判斷是否已是局部最佳(每變數兩側皆未改善)
    let iLocalBest = 0
    for (let i = 0; i < Nd; i++) {
        if (rDifference[i][0] <= 0 && rDifference[i][1] <= 0) {
            iLocalBest++
        }
    }
    if (iLocalBest === Nd) {
        return (sOriginal.fitness < sEver.fitness) ? sOriginal : sEver
    }

    //Step3: 計算梯度
    let rLen = 0
    for (let i = 0; i < Nd; i++) {
        let dLeft = rDifference[i][0]
        let dRight = rDifference[i][1]
        if (dLeft === Infinity && dRight === Infinity) {
            //現解不可行(Infinity)而兩側皆可行, 改善量無從比大小 → 選fitness較小側方向
            rGradient[i] = (rSide[i][0] < rSide[i][1]) ? -Infinity : Infinity
        }
        else if (dLeft >= 0 && dRight >= 0) {
            //兩側都改善 → 選大者方向
            rGradient[i] = (dLeft > dRight) ? -dLeft : dRight
        }
        else if (dLeft >= 0 && dRight < 0) {
            rGradient[i] = -dLeft
        }
        else if (dLeft < 0 && dRight >= 0) {
            rGradient[i] = dRight
        }
        else {
            rGradient[i] = 0
        }
    }
    if (rGradient.some((v) => Math.abs(v) === Infinity)) {
        //分量為無限大時正規化會得NaN, 只取其方向, 有限之分量相對為0
        rGradient = rGradient.map((v) => (Math.abs(v) === Infinity) ? Math.sign(v) : 0)
    }
    for (let i = 0; i < Nd; i++) {
        rLen += rGradient[i] * rGradient[i]
    }
    rLen = Math.sqrt(rLen)
    if (rLen === 0) {
        return (sOriginal.fitness < sEver.fitness) ? sOriginal : sEver
    }
    for (let i = 0; i < Nd; i++) {
        rGradient[i] = rGradient[i] / rLen
    }

    //Step4: 最大跳躍距離
    let rDistanceMax = 0
    for (let i = 0; i < Nd; i++) {
        rDistanceMax += dps[i].n * dps[i].n
    }
    rDistanceMax = Math.sqrt(rDistanceMax)
    if (rDistanceMax > 32768) {
        rDistanceMax = 32768
    }

    //Step5: 沿梯度方向用 1.618 比例步長跳躍, 找凹槽
    let sMoveStart = _cloneSolution(sOriginal)
    let sMoveEnd = _cloneSolution(sOriginal)
    let sMoveMiddle = _cloneSolution(sOriginal)
    let rRatio = 1.618
    let rDistance = 1 / rRatio
    let cStateZone = ''
    let nCount = 0

    while (true) {

        //內迴圈: 嘗試擴大跳躍距離直到能真實移動
        let cStateJump = 'none'
        let sNeighbor = null

        while (true) {
            rDistance = rDistance * rRatio

            if (rDistance > rDistanceMax) {
                cStateJump = 'over'
                break
            }

            //計算新點
            let _ps = _cloneSolution(sOriginal.ps)
            let iSame = 0
            for (let i = 0; i < Nd; i++) {
                let j = sOriginal.ps[i].ind + Math.round(rGradient[i] * rDistance)
                j = _modifyParameter(j, dps[i].n - 1, 'Limit')
                _ps[i].ind = j
                _ps[i].value = dps[i].values[j]
                if (j === sOriginal.ps[i].ind) {
                    iSame++
                }
            }

            if (iSame !== Nd) {
                cStateJump = 'move'
                sNeighbor = { ps: _ps, fitness: null }
                break
            }
        }

        if (cStateJump === 'over') {
            cStateZone = 'over'
            break
        }

        //算fitness
        sNeighbor = await calcFitness(sNeighbor, 'sdmGold')

        if (sEver.fitness > sNeighbor.fitness) {
            sEver = sNeighbor
        }

        nCount++

        //比對, 判斷是否找到凹槽
        if (nCount === 1) {
            if (sMoveMiddle.fitness > sNeighbor.fitness) {
                //跳出局部 → 設為新 middle
                sMoveMiddle = sNeighbor
            }
            else {
                //搜尋方向錯誤 → 回原解
                return (sMoveStart.fitness < sEver.fitness) ? sMoveStart : sEver
            }
        }
        else {
            if (sMoveMiddle.fitness > sNeighbor.fitness) {
                //繼續變好 → 更新 middle
                sMoveMiddle = sNeighbor
            }
            else {
                //找到凹槽(start - middle - end)
                sMoveEnd = sNeighbor
                cStateZone = 'concave'
                break
            }
        }
    }

    if (cStateZone === 'over') {
        return (sMoveMiddle.fitness < sEver.fitness) ? sMoveMiddle : sEver
    }

    //Step6: 二分搜尋細化 middle
    let safetyMax = 50
    let safety = 0
    while (true) {
        safety++
        if (safety > safetyMax) {
            break
        }

        //新中點
        let _ps = _cloneSolution(sMoveMiddle.ps)
        for (let i = 0; i < Nd; i++) {
            let j = Math.round(sMoveStart.ps[i].ind * 0.5 + sMoveEnd.ps[i].ind * 0.5)
            _ps[i].ind = j
            _ps[i].value = dps[i].values[j]
        }
        let sMid = await calcFitness({ ps: _ps }, 'sdmGold')

        if (sEver.fitness > sMid.fitness) {
            sEver = sMid
        }

        //中點等於 start 或 end (ind全同) → 已收斂
        let sameStart = sMid.ps.every((p, i) => p.ind === sMoveStart.ps[i].ind)
        let sameEnd = sMid.ps.every((p, i) => p.ind === sMoveEnd.ps[i].ind)
        if (sameStart || sameEnd) {
            return [sMoveStart, sMoveEnd, sEver].reduce((a, b) => (a.fitness < b.fitness) ? a : b)
        }

        //中點比兩側都好 → 縮窄
        if (sMid.fitness <= sMoveStart.fitness && sMid.fitness <= sMoveEnd.fitness) {
            if (sMoveStart.fitness <= sMoveEnd.fitness) {
                sMoveEnd = sMid
            }
            else {
                sMoveStart = sMid
            }
            sMoveMiddle = sMid
        }
        else if (sMid.fitness >= sMoveStart.fitness && sMid.fitness <= sMoveEnd.fitness) {
            sMoveEnd = sMid
        }
        else if (sMid.fitness <= sMoveStart.fitness && sMid.fitness >= sMoveEnd.fitness) {
            sMoveStart = sMid
        }
        else {
            //中點變差 → 提前結束
            return [sMoveStart, sMoveEnd, sEver].reduce((a, b) => (a.fitness < b.fitness) ? a : b)
        }
    }

    return [sMoveStart, sMoveEnd, sEver].reduce((a, b) => (a.fitness < b.fitness) ? a : b)
}


//_sdm, sdm之主體, 回傳 { sPath, sLow, stopExecutions }
//  sPath  搜尋路徑上之最佳解(即終點)
//  sLow   全部已評估者中適應值最小者, 皆不可行時為null
//兩者多為同一點; 現解不可行(改善量皆為無限大)或適應值過大(改善量捨入後相同)時, 'Neighbor'無從比較各鄰點之改善量而走向先評估者, 後評估之較低者即不在路徑上
//局部搜尋(_localSearch)取sPath, 使族群演算法固定種子之評估序列不變, 較低者由其updateBest計入
async function _sdm(dps, funFit, opt) {
    //Steepest Descent Method, 最陡下降法
    //此版本同時支援「主演算法」與「LocalSearch helper」雙用途
    //
    //sdmMode:
    //  - 'Neighbor': 對每變數試 ±1, 選最大改善方向, 反覆直到無改善
    //  - 'OneGold':  做一次梯度+黃金比+二分搜尋
    //  - 'Gold':     重複 OneGold 直到 fitness 不變

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值
    let c = chkParams([[dps, 'dps', kDps], [funFit, 'funFit', kFun]], opt, {
        sdmMode: [kEnum(['Neighbor', 'OneGold', 'Gold']), 'Neighbor'],
        ModeOutLimit: [kModeOutLimit, 'Mapping'],
        calcFitness: [kFun, undefined],
        initSolution: [kInitSolution, undefined],
        random: [kFun, undefined], //亂數產生函數(給了則一切隨機取值只經它)
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    dps = c.vs[0]

    //R, 隨機取值之統一出口(見 _random.mjs)
    let R = _makeRandom(c.o.random)

    //sdmMode
    let sdmMode = c.o.sdmMode

    //ModeOutLimit
    let ModeOutLimit = c.o.ModeOutLimit

    //iExecute
    let iExecute = 0

    //sLow, 全部已評估者中適應值最小者之複本
    let sLow = null

    //calcFitness
    let calcFitness = c.o.calcFitness
    if (!isfun(calcFitness)) {
        calcFitness = async (_s, from) => {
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
    }
    else {
        //caller傳入者亦須經同一處置
        let _calcFitness = calcFitness
        calcFitness = async (_s, from) => {
            let r = await _calcFitness(_s, from)
            let s = { ...r, fitness: _penalizeFitness(r.fitness) }
            sLow = _keepLowest(sLow, s)
            return s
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

    let bestSolution = _cloneSolution(s)

    if (sdmMode === 'Neighbor') {
        //對每變數試 ±1, 選最大改善方向, 反覆直到無改善
        let lastLevel = -1
        let lastDir = 0
        while (true) {
            let r = await sdmNeighbor(s, dps, ModeOutLimit, calcFitness, lastLevel, lastDir, R)
            if (s.fitness === r.sMove.fitness) {
                break
            }
            s = r.sMove
            lastLevel = r.level
            lastDir = r.dir
            if (bestSolution.fitness > s.fitness) {
                bestSolution = _cloneSolution(s)
            }
        }
    }
    else if (sdmMode === 'OneGold') {
        //做一次 Gold
        let r = await sdmGold(s, dps, calcFitness)
        if (bestSolution.fitness > r.fitness) {
            bestSolution = r
        }
    }
    else if (sdmMode === 'Gold') {
        //重複 Gold 直到無改善
        let safetyMax = 50
        let safety = 0
        while (true) {
            safety++
            if (safety > safetyMax) break
            let r = await sdmGold(s, dps, calcFitness)
            if (s.fitness === r.fitness) {
                break
            }
            s = r
            if (bestSolution.fitness > s.fitness) {
                bestSolution = _cloneSolution(s)
            }
        }
    }

    return {
        sPath: bestSolution,
        sLow,
        stopExecutions: iExecute,
    }
}


/**
 * 最陡下降法(Steepest Descent Method)
 *
 * 此版本同時支援「主演算法」與「LocalSearch helper」雙用途
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p2.sdm.test.mjs Github}
 * @memberOf w-optimization
 * @param {Array} dps 輸入設計變數陣列，各元素為{ values: [可用值], n: 可用值數量 }。種類：非空陣列，必給；元素為一般物件，values為非空陣列(元素為可用值，任意值，由funFit自行解讀，不檢)，n為有效數字，正整數(數字字串轉換後使用)且須等於values長度；不改寫呼叫端之陣列，亦不複製其可用值，適應函數、回呼與結果所得之value即為values內之同一個值
 * @param {Function} funFit 輸入適應函數，將傳入各設計變數所取之值陣列，需回傳適應函數值，以求解最小值為目標，回傳NaN或+-Infinity時一律視為最差(記為Infinity)而繼續搜尋。種類：函數，必給
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件為無效(因宣告opt.random此嚴格鍵，訊息為invalid opt: must be a readable object)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {String} [opt.sdmMode='Neighbor'] 輸入求解模式，預設'Neighbor'。種類：列舉字串，'Neighbor'(對每變數試±1選最大改善方向，反覆至無改善)、'OneGold'(做一次梯度加黃金比加二分搜尋)、'Gold'(重複OneGold至fitness不變)
 * @param {String} [opt.ModeOutLimit='Mapping'] 輸入設計變數指標超過範圍之處理方式，預設'Mapping'，僅於opt.sdmMode為'Neighbor'時有作用，其餘模式固定採'Limit'。種類：列舉字串，'Mapping'、'Limit'、'Random'
 * @param {Function} [opt.calcFitness] 輸入計算適應度之函數，供LocalSearch模式共享呼叫次數計數，將傳入(解物件,來源字串)，需回傳{ ps, fitness }；給了則不呼叫funFit，評估次數由該函數自行計數，結果之stopExecutions為0。種類：函數
 * @param {Object} [opt.initSolution] 輸入初始解(LocalSearch模式)，不給則隨機初始化。種類：一般物件，ps為非空陣列(元素為本套件內部結構，不逐一檢測)，fitness為適應函數值(數字或數字字串，轉換後使用，另收+-Infinity作為懲罰值)；各變數之值依其ind取自dps，不使用給入之value(ind不是該變數之有效指標者除外)
 * @param {Function} [opt.random] 輸入亂數產生函數，須回傳[0,1)之數字(同Math.random之約定，回傳值不檢測)。給了則該次呼叫之一切隨機取值(不給opt.initSolution時之初始解、opt.ModeOutLimit為'Random'時之重產指標)皆只經它，未給則用Math.random與wsemi之隨機整數函數。種類：函數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為結果物件，含鍵值bestSolution(全部已評估者與初始解中適應值最小者，不論是否在下降路徑上),stopExecutions；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 */
async function sdm(dps, funFit, opt = {}) {

    let { sPath, sLow, stopExecutions } = await _sdm(dps, funFit, opt)

    //bestSolution, 不在搜尋路徑上之較低者亦計入
    let bestSolution = (sLow !== null && sLow.fitness < sPath.fitness) ? sLow : sPath

    return {
        bestSolution,
        stopExecutions,
    }
}


export {
    _sdm
}
export default sdm
