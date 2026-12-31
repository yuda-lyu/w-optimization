import assert from 'assert/strict'
import limitBFGS from '../src/limitBFGS.mjs'
import nelderMead from '../src/nelderMead.mjs'
import cobyla from '../src/cobyla.mjs'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import sdm from '../src/sdm.mjs'
import { mulberry32, makeDps, fitOf } from './tools/randomKit.mjs'


//多變數搜尋之最小值位置, 與交給適應函數之陣列(規則帳本 rulebook_search.md 之 R-BFGS-01、R-NM-01、R-CALLBACK-02)
//參考解皆為解析解


let sum = (vs) => vs.reduce((a, b) => a + b, 0)
let far = (x, c) => Math.max(...x.map((v, i) => Math.abs(v - c[i])))

//trace, 記錄各次評估點
let trace = async (fn, f, x0, opt) => {
    let xs = []
    let r = null
    let err = null
    try {
        r = await fn((x) => {
            xs.push(x.slice())
            return f(x)
        }, x0, opt)
    }
    catch (e) {
        err = e
    }
    return { r, err, xs }
}


describe('limitBFGS: central differences', function() {

    //spec(JSDoc): 各變數依序評估 x+delta 與 x-delta 兩點, 起點不另評估
    it('each variable is evaluated at x + delta, then at x - delta', async function() {
        let { xs } = await trace(limitBFGS, (x) => (x[0] - 1) ** 2 + (x[1] + 4) ** 2, [2, 5], { delta: 0.5 })
        assert.deepEqual(xs.slice(0, 4), [[2.5, 5], [1.5, 5], [2, 5.5], [2, 4.5]])
    })

    //spec(JSDoc): 單谷之平滑函數求得最小值; 單邊差分之梯度誤差約為 delta 乘上二階導數之半, 於預設門檻下不收斂
    let probs = {
        'quadratic': (c) => (x) => sum(x.map((v, i) => (i + 1) * (v - c[i]) ** 2)),
        'cosh': (c) => (x) => sum(x.map((v, i) => Math.cosh(v - c[i]))),
        'coupled quadratic': (c) => (x) => {
            let d = x.map((v, i) => v - c[i])
            return sum(d.map((v) => v * v)) + 0.5 * sum(d) ** 2
        },
    }
    for (let [name, make] of Object.entries(probs)) {
        for (let n of [1, 2, 3, 5]) {
            it(`${name}, ${n} variables: 20 random starts reach the minimum`, async function() {
                let rand = mulberry32(100 + n)
                for (let i = 0; i < 20; i++) {
                    let c = Array.from({ length: n }, () => (rand() - 0.5) * 6)
                    let x0 = c.map((v) => v + (rand() - 0.5) * 4)
                    let r = await limitBFGS(make(c), x0)
                    assert.ok(far(r.x, c) < 1e-5, `case ${i}: ${r.x} for ${c}`)
                    assert.equal(r.y, make(c)(r.x))
                }
            })
        }
    }

    //spec: 分母用 x+delta 與 x-delta 之實際距離. 線性函數 3x 之梯度恰為 3, 首個搜尋點為 x - 0.1 * 3; 以 2 * delta 為分母者於 1e10 處得 2.861
    it('the gradient is divided by the distance between the two points', async function() {
        let first = async (x0) => {
            let { xs } = await trace(limitBFGS, (x) => {
                return 3 * (x[0] - x0)
            }, [x0], { maxIterations: 1 })
            assert.equal(xs[2][0], x0) //方向搜尋自現解起
            return Math.abs(xs[3][0] - x0)
        }
        let d = await first(0)
        assert.ok(d > 0.1)
        assert.ok(Math.abs(await first(1e10) - d) < 4e-6, `${await first(1e10)} ${d}`)
    })

    //spec(JSDoc): x+delta 與 x-delta 無法分辨者無法求梯度而 reject
    it('a variable too large for delta is rejected', async function() {
        await assert.rejects(limitBFGS((x) => (x[0] - 5) ** 2, [2e11]), (e) => e === 'the norm of the gradient was unconverged')
        let r = await limitBFGS((x) => (x[0] - 1e10) ** 2, [1e10 + 3], { delta: 0.01 })
        assert.ok(Math.abs(r.x[0] - 1e10) < 1e-3, `${r.x[0] - 1e10}`)
    })

    //spec(JSDoc): 起點之梯度範數已小於門檻者 x 為起點, 另評估 1 次起點以取得 y
    it('a start that is already flat is returned after one more evaluation', async function() {
        let { r, xs } = await trace(limitBFGS, (x) => (x[0] - 1) ** 2 + (x[1] + 4) ** 2 + 6, [1, -4])
        assert.deepEqual([r.count, r.y, r.x], [5, 6, [1, -4]])
        assert.deepEqual(xs[4], [1, -4])
    })

    //spec: 左側落入懲罰區(Infinity 或 NaN)者, 改以 x 處計單邊差分; 右側落入者維持 reject
    it('a start on the edge of an infeasible region: the feasible side gives the gradient', async function() {
        for (let bad of [Infinity, NaN]) {
            let f = (x) => (x[0] < 0 ? bad : (x[0] - 1) ** 2 + (x[1] + 2) ** 2)
            let { r, xs } = await trace(limitBFGS, f, [0, 3])
            assert.deepEqual(xs.slice(0, 5), [[1e-5, 3], [-1e-5, 3], [0, 3], [0, 3 + 1e-5], [0, 3 - 1e-5]])
            assert.ok(far(r.x, [1, -2]) < 1e-5, `${String(bad)}: ${r.x}`)
            let q = await trace(limitBFGS, (x) => (x[0] > 0 ? bad : (x[0] + 1) ** 2), [0])
            assert.equal(q.err, 'the norm of the gradient was unconverged', String(bad))
        }
    })

    //spec(JSDoc): 起點與其兩側皆為懲罰值者沒有梯度可求, 不得視為平底而回傳起點
    it('a start whose both sides are infeasible is rejected', async function() {
        for (let bad of [Infinity, NaN]) {
            for (let x0 of [[0], [0, 3], [2, -1, 5]]) {
                await assert.rejects(limitBFGS(() => bad, x0), (e) => e === 'the norm of the gradient was unconverged')
            }
        }
    })

    //spec: 平底者停於平底上任一點, y 為最小值; 不於平底兩端來回至迭代上限
    it('a flat bottom is reached and the search ends there', async function() {
        let rand = mulberry32(31)
        let g = {
            sharp: (u) => Math.max(Math.abs(u) - 0.5, 0),
            smooth: (u) => Math.max(Math.abs(u) - 0.5, 0) ** 2,
        }
        for (let name of Object.keys(g)) {
            for (let i = 0; i < 40; i++) {
                let n = 1 + (i % 3)
                let c = Array.from({ length: n }, () => (rand() - 0.5) * 6)
                let x0 = c.map((v) => v + (rand() - 0.5) * 6)
                let r = await limitBFGS((x) => 7 + sum(x.map((v, k) => g[name](v - c[k]))), x0)
                assert.ok(r.y - 7 < 1e-6, `${name} case ${i}: ${r.y}`)
            }
        }
    })

})


describe('nelderMead: the first simplex', function() {

    //spec(JSDoc): 各變數以 nonZeroDelta 倍取點, 為 0 者取 delta; 位移小於 minTolerance 者改用 delta(delta 較小者不改)
    let first = async (x0, opt = {}) => (await trace(nelderMead, (x) => sum(x.map((v) => (v - 2) ** 2)), x0, { ...opt, maxIterations: 1 })).xs.slice(0, x0.length + 1)

    it('a displacement below minTolerance is replaced by delta', async function() {
        assert.deepEqual(await first([1e-7, 3, 0]), [[1e-7, 3, 0], [1e-7 + 0.001, 3, 0], [1e-7, 3 * 1.05, 0], [1e-7, 3, 0.001]])
        assert.deepEqual(await first([-1e-7]), [[-1e-7], [-1e-7 + 0.001]])
        assert.deepEqual(await first([3], { nonZeroDelta: 1 }), [[3], [3.001]]) //位移為 0
    })

    it('a displacement of minTolerance or more, or not below delta, is kept', async function() {
        let opt = { nonZeroDelta: 2, minTolerance: 0.25, delta: 0.5 }
        assert.deepEqual(await first([0.25], opt), [[0.25], [0.5]]) //恰為門檻
        assert.deepEqual(await first([0.125], opt), [[0.125], [0.625]])
        assert.deepEqual(await first([-0.125], opt), [[-0.125], [0.375]])
        assert.deepEqual(await first([0.125], { ...opt, delta: 0.0625 }), [[0.125], [0.25]]) //delta 較小
        assert.deepEqual(await first([0.125], { ...opt, delta: 0.125 }), [[0.125], [0.25]])
    })

    it('starts next to 0 reach the minimum', async function() {
        let rand = mulberry32(8)
        for (let n of [1, 2, 3]) {
            for (let i = 0; i < 20; i++) {
                let c = Array.from({ length: n }, () => (rand() - 0.5) * 6)
                let x0 = c.map(() => (rand() < 0.5 ? -1 : 1) * 10 ** (-5 - 5 * rand()))
                let r = await nelderMead((x) => sum(x.map((v, k) => (v - c[k]) ** 2)), x0)
                assert.ok(far(r.x, c) < 5e-3, `${n} variables, case ${i}: ${r.x} for ${c}`)
            }
        }
    })

})


describe('the array given to the target function is a copy', function() {

    let f3 = (x) => (x[0] - 1) ** 2 + 2 * (x[1] + 2) ** 2 + (x[2] - 0.5) ** 2 + 0.3 * x[0] * x[1]
    let seeded = (fn, opt) => (f) => {
        return fn(makeDps([9, 12, 7]), f, { ...opt, random: mulberry32(4) })
    }
    let runs = {
        limitBFGS: [(f) => limitBFGS(f, [0.2, 0.4, -1]), f3],
        nelderMead: [(f) => nelderMead(f, [0.2, 0.4, -1]), f3],
        cobyla: [(f) => cobyla(f, [0.2, 0.4, -1]), f3],
        omlSA: [seeded(omlSA, { Nl: 60 }), fitOf],
        omlTA: [seeded(omlTA, { Nl: 60 }), fitOf],
        omlDE: [seeded(omlDE, { Ng: 6, Np: 8 }), fitOf],
        omlRGA: [seeded(omlRGA, { Ng: 6, Np: 8 }), fitOf],
        omlHS: [seeded(omlHS, { Ni: 30 }), fitOf],
        omlPSO: [seeded(omlPSO, { Nl: 6, Np: 8 }), fitOf],
        omlACO: [seeded(omlACO, { Nl: 6, Na: 8 }), fitOf],
        sdm: [seeded(sdm, {}), fitOf],
    }

    for (let [name, [run, f]] of Object.entries(runs)) {

        //spec(JSDoc): 每次收到新陣列, 改寫該陣列不影響求解
        it(`${name}: writing to it changes nothing`, async function() {
            let ref = await run(f)
            let changes = [(x) => x.fill(0), (x) => x.fill(NaN), (x) => x.reverse(), (x) => {
                x.length = 0
            }]
            for (let change of changes) {
                let r = await run((x) => {
                    let y = f(x)
                    change(x)
                    return y
                })
                assert.deepEqual(r, ref)
            }
            //評估完成前(Promise 未解決)改寫者亦同
            let r = await run(async (x) => {
                let y = f(x)
                x.fill(0)
                await null
                return y
            })
            assert.deepEqual(r, ref)
        })

        //spec: 保留所收到之陣列者, 其內容不因後續搜尋而變
        it(`${name}: arrays kept by the caller stay as they were`, async function() {
            let kept = []
            await run((x) => {
                kept.push([x, x.join()])
                return f(x)
            })
            assert.equal(new Set(kept.map((v) => v[0])).size, kept.length)
            assert.ok(kept.every(([x, s]) => x.join() === s))
        })

    }

})
