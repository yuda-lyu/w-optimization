import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import isNumber from 'lodash-es/isNumber.js'
import cloneDeep from 'lodash-es/cloneDeep.js'
import ispm from 'wsemi/src/ispm.mjs'
import isenum from 'wsemi/src/isenum.mjs'
import { kFun, kPnum, kPint, kNumArr, chkParams } from './_checkParam.mjs'
import goldenSectionLiberate from './goldenSectionLiberate.mjs'


//getApproximateGradientFunction, 以中央差分求近似梯度, 每個分量評估x+delta與x-delta兩點; yBest為目前最低之適應函數值, 用以辨認平底, 起點處尚無此值而不給
function getApproximateGradientFunction(func, delta) {

    //funcg
    async function funcg(x, yBest) {
        let dy = []
        let xNew = x.slice()
        for (let i = 0; i < x.length; i++) {
            let xU = x[i] + delta
            let xL = x[i] - delta

            xNew[i] = xU
            let yU = await func(xNew)

            xNew[i] = xL
            let yL = await func(xNew)

            //僅左側落入懲罰區(非有限數)者, 改以x處計單邊差分; 右側落入者維持非有限數而由呼叫端拒絕
            if (isFinite(yU) && !isFinite(yL)) {
                xL = x[i]
                xNew[i] = xL
                yL = await func(xNew)
            }

            //分母用實際兩點之距離, x+delta與x-delta皆經捨入, 其距離不等於2*delta
            dy[i] = (yU - yL) / (xU - xL)

            //較低之一側恰與目前最低值等高: x位於平底之邊緣, 該分量已無可下降之方向; 中央差分跨越邊緣而恆大於門檻, 不取0則於平底兩端來回至達迭代上限
            if (Math.min(yU, yL) === yBest) {
                dy[i] = 0
            }

            xNew[i] = x[i]
        }
        return dy
    }

    return funcg
}


function getIdentityMatrix(size) {
    let i, j
    let matrix = []

    for (i = 0; i < size; i++) {
        matrix[i] = []
        for (j = 0; j < size; j++) {
            matrix[i][j] = 0
        }
        matrix[i][i] = 1
    }

    return matrix
}


/**
 * L-BFGS法
 *
 * Doc: {@link https://www.hankcs.com/ml/l-bfgs.html 理解L-BFGS算法}
 * Fork: {@link https://github.com/yanceyou/bfgs-algorithm/blob/master/lib/BFGSAlgorithm.js BFGSAlgorithm.js}
 *
 * Unit Test: {@link https://github.com/yuda-lyu/w-optimization/blob/master/test/p1.limitBFGS.test.mjs Github}
 * @memberOf w-optimization
 * @param {Function} fun 輸入適應函數，將傳入變數組params，需回傳適應函數值，以求解最小值為目標；每次收到新陣列，改寫該陣列不影響求解。種類：函數，必給
 * @param {Array} params 輸入初始變數組，若適應函數fun需輸入3參數，則就需輸入[a,b,c]陣列作為初始值。種類：資料陣列，必給，非空陣列，元素為有效數字：數字或數字字串(轉換後使用)，'-'、'NP'、''等非數字字串與null、布林、NaN、Infinity皆為無效，訊息帶元素索引；不改寫呼叫端之陣列
 * @param {Object} [opt={}] 輸入設定物件，預設{}。種類：一般物件，undefined或null視為未給，其餘非一般物件視為未給(各鍵取預設)；未宣告之鍵忽略(opt.debug為true時提示)；各鍵給了而不符種類即為無效，不改用預設
 * @param {Number|String} [opt.maxIterations=200] 輸入最大迭代次數，預設200，實際至多執行maxIterations+2次方向搜尋，其後仍未收斂時reject字串`iterator > maxIterations[<maxIterations>]`。種類：有效數字，正整數
 * @param {Number|String} [opt.minTolerance=1e-6] 輸入最小收斂門檻值，預設1e-6。種類：有效數字，正數
 * @param {Number|String} [opt.delta=1e-5] 輸入以中央差分求解近似梯度時之步長，各變數評估x+delta與x-delta兩點，預設1e-5；變數絕對值過大而x+delta與x-delta無法分辨時(預設delta時約為1.4e11以上)無法求梯度。種類：有效數字，正數
 * @param {Boolean} [opt.debug=false] 輸入是否於opt含未宣告之鍵(例如拼錯)時輸出警告，須恰為true才生效；警告只列鍵名而不含值，同一鍵於同一行程只提示一次，該鍵仍忽略而不影響結果
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，將傳入訊息字串與{fn,reason,key}，僅opt.debug為true時才讀，未給或非函數則用console.warn
 * @returns {Promise} 回傳Promise，resolve為求解後結果物件，含鍵值count,x,y，count為適應函數執行次數，x為求解後變數組，y為最優適應函數值；起點之梯度範數已小於opt.minTolerance時(含起點恰為極大值或鞍點)視為已收斂，x即為起點，此時另評估1次起點以取得y；輸入無效時reject字串，格式為`invalid <名稱>: must be <種類描述>`，不含輸入值；梯度範數為NaN或Infinity(適應函數回傳NaN，或x+delta落入Infinity之懲罰區，或x+delta與x-delta無法分辨)時reject字串`the norm of the gradient was unconverged`；方向搜尋未收斂或於收斂處得非數字時reject字串`can not find approximate stepsize`
 * @example
 *
 * async function test() {
 *
 *     async function fun(params) {
 *         let x = params[0] / 180 * Math.PI
 *         return Math.sin(x)
 *     }
 *
 *     console.log(await limitBFGS(fun, [0]))
 *     // => { count: 85, y: -1, x: [ -90.00000038876705 ] }
 *
 *     console.log(await limitBFGS(fun, [87]))
 *     // => { count: 98, y: -1, x: [ -89.99999992297543 ] }
 *
 *     console.log(await limitBFGS(fun, [90]))
 *     // => { count: 3, y: 1, x: [ 90 ] }
 *
 * }
 *
 * test()
 *     .catch((err) => {
 *         console.log(err)
 *     })
 *
 */
async function limitBFGS(fun, params, opt = {}) {

    //check, 一般參數與opt先於任何適應函數呼叫檢測, 檢測之值即使用之值(params為轉換後之新陣列)
    let c = chkParams([[fun, 'fun', kFun], [params, 'params', kNumArr]], opt, {
        maxIterations: [kPint, 200],
        minTolerance: [kPnum, 1e-6],
        delta: [kPnum, 1e-5],
    })
    if (c.err !== '') {
        return Promise.reject(c.err)
    }
    params = c.vs[1]
    let maxIterations = c.o.maxIterations
    let minTolerance = c.o.minTolerance
    let delta = c.o.delta

    //n
    let n = size(params)

    //x
    let x = cloneDeep(params)

    //countCalc
    let countCalc = 0

    //func
    async function func(ps) { //交付複本, 適應函數改寫所收到之陣列不影響求解
        let r = fun(ps.slice())
        if (ispm(r)) {
            r = await r
        }
        countCalc++
        return r
    }

    //df
    let df = getApproximateGradientFunction(func, delta)
    // console.log('df', df)

    // the gradient of the function evaluated at x[k]: g[k]  (x[0] = x0)
    let g = await df(x)
    // console.log('g', g)

    // the inverse of approximate Hessian matrix: B[k]  (B[0] = I)
    let B = getIdentityMatrix(n)

    // direction: p[k]
    let p = []

    let err = ''
    let stepsize = 0
    let isConverges = false
    let iterator = -1
    let besty = Infinity
    let bestx = null

    async function step() {
        let dimension = n
        let i
        let j

        //convergence, 代表梯度向量norm值
        let convergence = 0
        for (i = 0; i < dimension; i++) {
            convergence += g[i] * g[i]
        }
        convergence = Math.sqrt(convergence)
        // console.log('convergence', convergence)

        //check, 梯度範數須為有效數字(wsemi isenum: 有限數), NaN與Infinity(lodash isNumber皆為true)視為未收斂
        if (!isenum(convergence)) {
            return Promise.reject('the norm of the gradient was unconverged')
        }

        //check
        if (convergence < minTolerance) {
            isConverges = true
            return Promise.resolve()
        }

        //iterator
        iterator++

        //p, 更新梯度 P[k] = - B[k] * ▽f(x[k])
        for (i = 0; i < dimension; i++) {
            p[i] = 0
            for (j = 0; j < dimension; j++) {
                p[i] += -B[i][j] * g[j]
            }
        }

        //fNext, 黃金搜尋法求解方向內之局部最佳解
        async function fNext(lamda) {
            let xNext = []
            for (i = 0; i < dimension; i++) {
                xNext[i] = x[i] + lamda * p[i]
            }
            let y = await func(xNext)
            if (besty > y) {
                besty = y
                bestx = xNext
                // console.log('bestx', bestx, 'besty', besty)
            }
            return y
        }

        //stepsize, 使用黃金搜尋法求解得本次搜尋步長
        let gsl = await goldenSectionLiberate(fNext, 0)
        // console.log('gsl', gsl)

        //stepsize
        stepsize = get(gsl, 'x')
        // console.log('stepsize', stepsize)

        //check
        if (!isNumber(stepsize)) {
            return Promise.reject('can not find approximate stepsize')
        }

        //update x, 更新至下個求解值
        let s = []
        for (i = 0; i < dimension; i++) {
            s[i] = stepsize * p[i] //s = stepsize * p
            x[i] += s[i]
        }

        //update g, 更新梯度向量, ▽f(x[k + 1]) -> y[k] = g[k + 1] - g[k] -> y = df(x[k + 1]) - df(x[k])
        let _g = await df(x, besty)
        // console.log('_g', _g)
        let y = []
        for (i = 0; i < dimension; i++) {
            y[i] = _g[i] - g[i]
        }
        g = _g

        // 5. approximate hessian matrix
        // (T) => transposition

        //_scalarA = s(T) * y
        let _scalarA = 0
        for (i = 0; i < dimension; i++) {
            _scalarA += s[i] * y[i]
        }

        //_vectorB = B * y
        let _vectorB = []
        for (i = 0; i < dimension; i++) {
            _vectorB[i] = 0
            for (j = 0; j < dimension; j++) {
                _vectorB[i] += B[i][j] * y[j]
            }
        }

        //_scalarC = (s(T) * y + y(T) * B * y) / (s(T) * y)2 = (_scalarA + y(T) * _vectorB) / (_scalarA * _scalarA)
        let _scalarC = 0
        for (i = 0; i < dimension; i++) {
            _scalarC += y[i] * _vectorB[i]
        }
        _scalarC = (_scalarA + _scalarC) / (_scalarA * _scalarA)

        //update B, 更新梯度資訊
        for (i = 0; i < dimension; i++) {
            for (j = 0; j < dimension; j++) {
                B[i][j] += _scalarC * s[i] * s[j] - (_vectorB[i] * s[j] + s[i] * _vectorB[j]) / _scalarA
            }
        }

    }

    while (true) {
        if (isConverges) {
            break
        }
        if (iterator > maxIterations) {
            return Promise.reject(`iterator > maxIterations[${maxIterations}]`)
        }
        if (err !== '') {
            return Promise.reject(err)
        }
        await step()
    }

    //起點之梯度範數已小於門檻, 未做任何方向搜尋, 最佳解即為起點; 中央差分不評估起點, 故於此取其值
    if (bestx === null) {
        besty = await func(params)
        bestx = params
    }

    return {
        count: countCalc,
        y: besty,
        x: bestx,
    }
}


export default limitBFGS
