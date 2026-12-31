import isNumber from 'lodash-es/isNumber.js'
import ispm from 'wsemi/src/ispm.mjs'
import { kFun, kNum, chkParams } from './_checkParam.mjs'
import { declGoldenSection } from './_optDecl.mjs'


/**
 * 黃金比例搜尋法(1維)，求解最小值所在
 *
 * Fork: {@link https://github.com/scijs/minimize-golden-section-1d/blob/master/src/golden-section-minimize.js golden-section-minimize.js}
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p1.goldenSection.test.mjs Github}
 * @memberOf w-optimization
 * @param {Function} fun 輸入適應函數，將傳入變數x，需回傳適應函數值，以求解最小值所在起訖範圍為目標。種類：函數，必給
 * @param {Number|String} xL 輸入初始最小值數字或數字字串。種類：有效數字，必給，數字字串轉換後使用，'-'、'NP'、''等非數字字串與null、布林、NaN、Infinity皆為無效
 * @param {Number|String} xU 輸入初始最大值數字或數字字串。種類：有效數字，必給，處置同xL
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件視為未給(各鍵取預設)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.minTolerance=1e-8] 輸入最小收斂門檻值，預設1e-8。種類：有效數字，正數
 * @param {Number|String} [opt.maxIterations=100] 輸入最大迭代次數，預設100，實際至多縮減區間maxIterations-1次。種類：有效數字，正整數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為求解後結果物件，含鍵值count,x,y，count為適應函數執行次數，x為求解後變數值，y為最優適應函數值：x為收斂區間之中點時，y為該區間兩內點適應值之平均而不是x處之適應值，需要x處之值者自行以x再計算一次；x為起訖端點時(該端點之適應值低於前述平均；兩端皆低於者取較低之一端，等高取xL)，y為該端點之適應值。達opt.maxIterations而區間寬度仍大於opt.minTolerance，或適應函數於收斂區間之內點回傳非數字(含NaN)，或xU減xL之寬度超出數值上限而算不出位置時resolve為null；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 * @example
 *
 * async function test() {
 *
 *     function fun(param) {
 *         let x = param / 180 * Math.PI
 *         return Math.sin(x)
 *     }
 *
 *     console.log(await goldenSection(fun, -360, 360))
 *     // => { count: 56, y: -1, x: -89.99999939558693 }
 *
 * }
 *
 * test()
 *     .catch((err) => {
 *         console.log(err)
 *     })
 *
 */
async function goldenSection(fun, xL, xU, opt = {}) {

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值(數字字串已轉換)
    let c = chkParams([[fun, 'fun', kFun], [xL, 'xL', kNum], [xU, 'xU', kNum]], opt, declGoldenSection)
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    xL = c.vs[1]
    xU = c.vs[2]
    let minTolerance = c.o.minTolerance
    let maxIterations = c.o.maxIterations

    //countCalc
    let countCalc = 0

    //func
    async function func() { //要使用arguments不能用箭頭函數
        let r = fun(...arguments)
        if (ispm(r)) {
            r = await r
        }
        countCalc++
        return r
    }

    let xF
    let fF
    let PHI_RATIO = 2 / (1 + Math.sqrt(5))
    let iteration = 0

    // Initial bounds
    let x1 = xU - PHI_RATIO * (xU - xL)
    let x2 = xL + PHI_RATIO * (xU - xL)
    let f1 = await func(x1)
    let f2 = await func(x2)
    // console.log('x1', x1, 'f1', f1, 'x2', x2, 'f2', f2)

    // Store these values so that we can return these if they're better.
    // This happens when the minimization falls *approaches* but never
    // actually reaches one of the bounds
    let fL = await func(xL)
    let fU = await func(xU)
    let xL0 = xL
    let xU0 = xU
    // console.log('xL', xL, 'fL', fL, 'xU', xU, 'fU', fU)

    //isConverged, 區間寬度已不大於收斂門檻
    let isConverged = () => !(Math.abs(xU - xL) > minTolerance)

    // Simple, robust golden section minimization:
    while (++iteration < maxIterations && !isConverged()) {
        if (f2 > f1) {
            xU = x2
            x2 = x1
            f2 = f1
            x1 = xU - PHI_RATIO * (xU - xL)
            f1 = await func(x1)
        }
        else {
            xL = x1
            x1 = x2
            f1 = f2
            x2 = xL + PHI_RATIO * (xU - xL)
            f2 = await func(x2)
        }
    }

    //update xF, fF, fF為兩內點適應值之平均而非xF處之適應值(不另評估, 改動會改變既有結果)
    let xS = xU + xL
    xF = Number.isFinite(xS) ? 0.5 * xS : 0.5 * xU + 0.5 * xL //兩端皆有限而其和溢位者改以各半相加; 和為有限數者維持原式, 結果逐位不變
    let fS = f1 + f2
    fF = Number.isFinite(fS) ? 0.5 * fS : 0.5 * f1 + 0.5 * f2 //同xF; 適應值本身為無限大者兩式結果相同
    // console.log('xF', xF, 'fF', fF)

    //check, 有無結果以是否收斂判定而不以迭代次數判定(恰於最後一次允許之縮減收斂者亦為收斂); 兩內點之適應值須為數字, isNumber不擋NaN故另以平均判定; 起始範圍之寬度溢位時xF不是有限數, 亦無結果
    if (!isNumber(f2) || !isNumber(f1) || Number.isNaN(fF) || !Number.isFinite(xF) || !isConverged()) {
        return null
    }

    //bestx, besty, 兩端皆低於內部者取較低之一端
    let bestx = null
    let besty = null
    if (fL < fF && !(fU < fL)) {
        bestx = xL0
        besty = fL
    }
    else if (fU < fF) {
        bestx = xU0
        besty = fU
    }
    else {
        bestx = xF
        besty = fF
    }

    return {
        count: countCalc,
        y: besty,
        x: bestx,
    }
}

export default goldenSection
