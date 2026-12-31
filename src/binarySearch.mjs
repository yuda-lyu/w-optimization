import { kFun, kNum, kPnum, kPint, chkParams } from './_checkParam.mjs'


//ratio, 每輪於最低點較寬一側取點時, 該點與最低點之距離占該側寬度之比例(黃金比例之小段)
const ratio = (3 - Math.sqrt(5)) / 2


//toFit, 適應函數值非有限數字者(NaN、±Infinity、字串、Promise等)視為最差
function toFit(v) {
    return Number.isFinite(v) ? v : Infinity
}


//getMid, 兩端之中點, 兩端之和溢位時改由各半相加
function getMid(xL, xU) {
    let s = xL + xU
    return Number.isFinite(s) ? s / 2 : xL / 2 + xU / 2
}


/**
 * 單谷函數之區間縮小搜尋法
 *
 * 求單一變數適應函數於閉區間[xMin,xMax]內之最小值位置。適應函數於區間內須為單谷：先降後升、只降或只升；非單谷者(例如有多個局部最小值)回傳其中一個低點，不保證為區間內最小值
 *
 * 任一時刻保留已評估之最低點與其左右相鄰點，每輪只於較寬一側多評估一點，區間只往最低點兩側縮小；最小值位於端點時x恰為該端點
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p1.binarySearch.test.mjs Github}
 * @memberOf w-optimization
 * @param {Function} fun 輸入適應函數，將傳入變數x，需同步回傳適應函數值，以求解最小值為目標；回傳值非有限數字者(NaN、Infinity、-Infinity、字串等)視為最差。種類：函數，必給
 * @param {Number|String} xMin 輸入初始搜尋範圍最小值數字或數字字串；大於xMax時兩者互換後求解，等於xMax時只評估該點。種類：有效數字，必給，數字字串轉換後使用，'-'、'NP'、''等非數字字串與null、布林、NaN、Infinity皆為無效
 * @param {Number|String} xMax 輸入初始搜尋範圍最大值數字或數字字串。種類：有效數字，必給，處置同xMin
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件視為未給(各鍵取預設)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.delta] 輸入收斂之區間寬度(絕對值)，區間寬度小於等於此值即結束，未給時為初始寬度之1e-9倍；函數於最小值附近平坦時，x之精度另受函數值之浮點精度限制(例如二次函數約為1e-8倍之尺度)。種類：有效數字，正數
 * @param {Number|String} [opt.maxIterations=100] 輸入最大搜尋次數，預設100，至多檢查該輪數，未收斂時每輪多評估1次再檢查；opt.delta未給時至多約需45輪。種類：有效數字，正整數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Object} 回傳求解後結果物件，含鍵值x,y，x為全部已評估點中函數值最低者，y為x處之適應函數值；達opt.maxIterations而仍未收斂，或全部已評估點皆非有限數字時回傳null；輸入無效時同步throw Error，訊息格式為`invalid <名稱>: must be <種類描述>`，不含輸入值
 * @example
 *
 * function fun(param) {
 *     let x = param / 180 * Math.PI
 *     return Math.sin(x)
 * }
 *
 * console.log(binarySearch(fun, 90, 300))
 * // => { y: -1, x: 269.999999868896 }
 *
 * console.log(binarySearch(fun, 90, 267))
 * // => { y: -0.9986295347545739, x: 267 }
 *
 * console.log(binarySearch(fun, 90, 270))
 * // => { y: -1, x: 270 }
 *
 */
function binarySearch(fun, xMin, xMax, opt = {}) {

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值(數字字串已轉換)
    let c = chkParams([[fun, 'fun', kFun], [xMin, 'xMin', kNum], [xMax, 'xMax', kNum]], opt, {
        delta: [kPnum, undefined],
        maxIterations: [kPint, 100],
    })
    if (c.err !== '') {
        throw new Error(c.err)
    }
    xMin = Math.min(c.vs[1], c.vs[2])
    xMax = Math.max(c.vs[1], c.vs[2])
    let maxIterations = c.o.maxIterations

    //delta, 未給時由初始寬度決定(寬度溢位時以最大有限數計)
    let delta = c.o.delta
    if (delta === undefined) {
        delta = Math.min(xMax - xMin, Number.MAX_VALUE) * 1e-9
    }

    //fMin, fMax, 兩端函數值, 只於此評估一次; 兩端相同時只評估該點
    let fMin = toFit(fun(xMin))
    let fMax = xMax > xMin ? toFit(fun(xMax)) : fMin

    //xL, xC, xU, 最低點xC與其左右相鄰點, 初始之最低點可為端點
    let xL = xMin
    let xU = xMax
    let xC = xMin
    let fC = fMin
    if (xMax > xMin) {
        let xMid = getMid(xMin, xMax)
        let fMid = toFit(fun(xMid))
        if (fMin < fMid && fMin <= fMax) {
            xU = xMid
        }
        else if (fMax < fMid) {
            xL = xMid
            xC = xMax
            fC = fMax
        }
        else {
            xC = xMid
            fC = fMid
        }
    }

    let iIterations = 0
    while (true) {
        iIterations++

        //check, 區間已收斂
        if (!(xU - xL > delta)) {
            break
        }

        //x, 於較寬一側取點
        let atLeft = xC - xL > xU - xC
        let x = atLeft ? xC - ratio * (xC - xL) : xC + ratio * (xU - xC)

        //check, 該側已無可分辨之點, 浮點精度下已收斂; ratio小於0.5, 該側僅餘1個最小單位時x必捨入為xC, 其餘皆落在兩端之間
        if (x === xC) {
            break
        }

        //check, 已達檢查輪數而仍未收斂
        if (iIterations >= maxIterations) {
            return null
        }

        //update, 較低者成為最低點; 否則(含等高)只縮小該側, 等高時最小值位於兩點之間而仍於區間內
        let f = toFit(fun(x))
        if (f < fC) {
            if (atLeft) {
                xU = xC
            }
            else {
                xL = xC
            }
            xC = x
            fC = f
        }
        else if (atLeft) {
            xL = x
        }
        else {
            xU = x
        }

    }

    //check, 沒有任何有限值
    if (fC === Infinity) {
        return null
    }

    //端點與最低點等高時取端點
    if (fMin === fC) {
        xC = xMin
    }
    else if (fMax === fC) {
        xC = xMax
    }

    return {
        y: fC,
        x: xC,
    }
}


export default binarySearch
