import assert from 'assert/strict'
import binarySearch from '../src/binarySearch.mjs'
import goldenSection from '../src/goldenSection.mjs'
import goldenSectionLiberate from '../src/goldenSectionLiberate.mjs'
import setpBracket from '../src/setpBracket.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//一維搜尋之最小值位置(規則帳本 rulebook_search.md 之 R-BINARY-01、R-GOLDEN-02、R-BRACKET-01)
//參考解皆為解析解: 各形狀以正規化座標 u 表示, 最小值位於 u = 0, x = c + s * u


//形狀: [函數, 平底半寬, x 之容許誤差(以區間寬度計)]. 最小值不為 0 者受函數值之浮點精度限制, 二次函數約為 sqrt(2 * 2.2e-16); 帶 1e-9 相對雜訊者約為 sqrt(2e-9) = 4.5e-5
let shapes = {
    'quadratic': [(u) => u * u, 0, 1e-8],
    'quartic': [(u) => u ** 4, 0, 1e-8],
    'abs': [(u) => Math.abs(u), 0, 1e-8],
    'skewed': [(u) => (u < 0 ? -50 * u : u * u + 0.01 * u), 0, 1e-8],
    'cosh': [(u) => Math.cosh(u), 0, 1e-7],
    'sin': [(u) => -Math.cos(u), 0, 1e-7],
    'flat bottom': [(u) => Math.max(Math.abs(u) - 0.05, 0), 0.05, 1e-8],
    'noise': [(u) => (1 + u * u) * (1 + 1e-9 * Math.sin(u * 1e7)), 0, 1e-4],
}
let trans = { 'as is': [0, 1], 'shifted by 1e6': [1e6, 1], 'scaled by 1e-6': [0, 1e-6], 'scaled by 1e6': [0, 1e6] }


describe('binarySearch: the minimum of a function with one valley', function() {

    //spec(JSDoc): 單谷(先降後升、只降、只升)者求得最小值位置; x 為全部已評估點中最低者, y 為 x 處之值; 不於範圍外評估; 預設至多評估 47 次(3 點加 44 輪)
    for (let [name, [g, half, tol]] of Object.entries(shapes)) {
        for (let [tname, [c, s]] of Object.entries(trans)) {
            it(`${name}, ${tname}: 60 random ranges, minimum inside, near an end and at an end`, function() {
                let rand = mulberry32(11)
                for (let i = 0; i < 60; i++) {
                    let w = 0.3 + 2.5 * rand()
                    let p = [0.02 + 0.96 * rand(), rand() < 0.5 ? 1e-6 : 1 - 1e-6, 0, 1][i % 4]
                    let a = c + s * (-p * w)
                    let b = c + s * ((1 - p) * w)
                    let xs = []
                    let f = (x) => {
                        xs.push(x)
                        return g((x - c) / s)
                    }
                    let r = binarySearch(f, a, b)
                    let n = xs.length
                    let err = Math.max(Math.abs((r.x - c) / s) - half, 0) / w
                    assert.ok(err <= tol, `case ${i} position ${p}: error ${err}`)
                    assert.ok(xs.every((x) => x >= a && x <= b), 'inside the range')
                    assert.equal(r.y, Math.min(...xs.map((x) => g((x - c) / s))), 'the lowest value evaluated')
                    assert.equal(r.y, f(r.x), 'y is the value at x')
                    assert.ok(n <= 47, `${n} evaluations`)
                    if (p === 0 && name !== 'noise') {
                        assert.equal(r.x, a, 'the minimum is the lower end')
                    }
                    if (p === 1 && name !== 'noise') {
                        assert.equal(r.x, b, 'the minimum is the upper end')
                    }
                }
            })
        }
    }

    //spec: 兩端與中點等高、全區間等高者不得遺失最小值
    it('points of equal height keep the side that holds the minimum', function() {
        let near = (r, c) => assert.ok(Math.abs(r.x - c) < 1e-8, JSON.stringify(r))
        near(binarySearch((x) => Math.abs(x - 3), 1, 5), 3) //兩端等高
        near(binarySearch((x) => Math.abs(x - 2.5), 0, 10), 2.5) //左端與中點等高
        near(binarySearch((x) => Math.abs(x - 7.5), 0, 10), 7.5) //右端與中點等高
        assert.deepEqual(binarySearch(() => 4, -2, 7), { y: 4, x: -2 }) //常數: 取較低之端點
        assert.deepEqual(binarySearch((x) => Math.max(x - 1, 0), 0, 10), { y: 0, x: 0 }) //平底含左端
        assert.deepEqual(binarySearch((x) => Math.max(1 - x, 0), 0, 10), { y: 0, x: 10 }) //平底含右端
    })

    //spec(R-BINARY-01): 每輪於較寬一側、距最低點為該側寬度 r 倍處取點, 兩側同寬取右側; 等高時只縮小所取點之外側. 各點由此規則推得
    it('the points evaluated follow the rule, also for equal heights', function() {
        let r = (3 - Math.sqrt(5)) / 2
        let first = (f, n, a = 0, b = 10) => {
            let xs = []
            binarySearch((x) => {
                xs.push(x)
                return f(x)
            }, a, b)
            return xs.slice(0, n)
        }
        let p = 5 + r * 5
        assert.deepEqual(first((x) => Math.abs(x - 2.5), 4), [0, 10, 5, p]) //左端與中點等高: 保留整個範圍
        assert.deepEqual(first((x) => Math.abs(x - 7.5), 4), [0, 10, 5, p]) //右端與中點等高: 同上
        assert.deepEqual(first((x) => -Math.abs(x - 5), 4), [0, 10, 5, r * 5]) //兩端等高而皆低於中點(非單谷): 取左端
        assert.deepEqual(first((x) => Math.max(Math.abs(x - 6) - 1.5, 0), 5), [0, 10, 5, p, 5 - r * 5]) //中點與所取點等高: 最低點不移動, 只縮小右側
        assert.deepEqual(first((x) => x, 4), [0, 10, 5, r * 5])
        assert.deepEqual(first((x) => -x, 4), [0, 10, 5, 10 - r * 5])
    })

    //spec: 中點以兩端之和之半計(次正規數各半相加會多捨入一次)
    it('the middle of a range of subnormal numbers', function() {
        let m = Number.MIN_VALUE
        let xs = []
        binarySearch((x) => {
            xs.push(x)
            return x
        }, m, 5 * m)
        assert.equal(xs[2], 3 * m)
    })

    //spec(JSDoc): opt.delta 為收斂之區間寬度(絕對值), 未給時為初始寬度之 1e-9 倍
    it('opt.delta is the width of the interval at which the search ends', function() {
        let run = (delta) => {
            let n = 0
            let r = binarySearch((x) => {
                n++
                return Math.abs(x - 0.3)
            }, -4, 6, delta === undefined ? {} : { delta })
            return { n, err: Math.abs(r.x - 0.3) }
        }
        let a = run(1)
        let b = run(1e-3)
        let c = run(1e-8)
        assert.ok(a.err <= 1 && b.err <= 1e-3 && c.err <= 1e-8)
        assert.ok(a.n < b.n && b.n < c.n, `${a.n} ${b.n} ${c.n}`)
        assert.deepEqual(run(undefined), c) //寬度 10 之 1e-9 倍
        assert.equal(run(10).n, 3) //初始寬度即不大於 delta
        assert.ok(run(9.99).n > 3)
        assert.ok(run(1e-300).err <= 1e-16) //小於浮點可分辨之距離者, 縮至無可分辨之點即結束
    })

    //spec(JSDoc): xMin 大於 xMax 者兩者互換後求解; 相等者只評估該點
    it('xMin above xMax gives the result of the swapped range; equal ends evaluate that point once', function() {
        let f = (x) => (x - 3) ** 2
        assert.deepEqual(binarySearch(f, 5, 0), binarySearch(f, 0, 5))
        assert.deepEqual(binarySearch((x) => -x, 270, 90), { y: -270, x: 270 })
        let xs = []
        assert.deepEqual(binarySearch((x) => {
            xs.push(x)
            return f(x)
        }, 2, '2'), { y: 1, x: 2 })
        assert.deepEqual(xs, [2])
        assert.equal(binarySearch(() => NaN, 2, 2), null)
    })

    //spec(JSDoc): 函數值非有限數字者視為最差; 沒有任何有限值者回 null
    it('values that are not finite numbers are the worst; null when there is no finite value', function() {
        for (let bad of [NaN, Infinity, -Infinity, '-5', null, undefined, Promise.resolve(-5)]) {
            let r1 = binarySearch((x) => (x < 0.4 ? bad : x), 0, 1)
            assert.ok(Math.abs(r1.x - 0.4) < 1e-8 && r1.y === r1.x, `left ${String(bad)}: ${JSON.stringify(r1)}`)
            let r2 = binarySearch((x) => (x > 0.7 ? bad : -x), 0, 1)
            assert.ok(Math.abs(r2.x - 0.7) < 1e-8 && r2.y === -r2.x, `right ${String(bad)}: ${JSON.stringify(r2)}`)
            assert.equal(binarySearch(() => bad, 0, 1), null)
        }
        //僅一端為有限值
        assert.deepEqual(binarySearch((x) => (x === 1 ? 5 : NaN), 0, 1), { y: 5, x: 1 })
        assert.deepEqual(binarySearch((x) => (x === 0 ? 5 : NaN), 0, 1), { y: 5, x: 0 })
    })

    //spec: 範圍之寬度或兩端之和超出雙精度上限時仍求得結果
    it('ranges whose width or sum overflows still give a result', function() {
        let m = Number.MAX_VALUE
        assert.deepEqual(binarySearch((x) => x, -m, m), { y: -m, x: -m })
        assert.deepEqual(binarySearch((x) => -x, m / 2, m), { y: -m, x: m })
        let r = binarySearch((x) => Math.abs(x / m - 0.25), -m, m)
        assert.ok(Math.abs(r.x / m - 0.25) < 1e-8, JSON.stringify(r))
        let q = binarySearch((x) => Math.abs(x / m - 0.9), 0.8 * m, m) //兩端之和溢位
        assert.ok(Math.abs(q.x / m - 0.9) < 1e-8, JSON.stringify(q))
    })

})


describe('goldenSection: both ends lower than the inside', function() {

    //spec(JSDoc): 兩端皆低於內部者取較低之一端, 等高取 xL. 內部收斂至左端附近(值 0.0x), 兩端之值另行指定
    let f = (yl, yu) => (x) => (x === 0 ? yl : x === 10 ? yu : 1 + x)
    for (let [yl, yu, x] of [[0, -5, 10], [-5, 0, 0], [-1, -1, 0], [0, 50, 0], [50, 0, 10], [-1, -1 - 1e-12, 10]]) {
        it(`ends ${yl} and ${yu}: x is ${x}`, async function() {
            let r = await goldenSection(f(yl, yu), 0, 10)
            assert.deepEqual([r.x, r.y], [x, Math.min(yl, yu)])
            let q = await goldenSectionLiberate(f(yl, yu), 5, { min: 0, max: 10 })
            assert.deepEqual([q.x, q.y], [x, Math.min(yl, yu)])
        })
    }

})


describe('goldenSection: a constant function', function() {

    //spec(JSDoc): 端點較低者才取端點, 與內部等高者取收斂區間之中點
    it('ends as high as the inside are not taken', async function() {
        let r = await goldenSection(() => 7, 0, 10)
        assert.ok(r.y === 7 && r.x > 0 && r.x < 10, JSON.stringify(r))
    })

})


describe('setpBracket: the start and the reported point', function() {

    let trace = async (f, x, opt) => {
        let xs = []
        let r = await setpBracket((v) => {
            xs.push(v)
            return f(v)
        }, x, opt)
        return { r, xs }
    }

    //spec(JSDoc): 起點落在 opt.min、opt.max 之外者先夾入範圍, 不於範圍外評估
    it('a start outside opt.min or opt.max is moved to the limit; nothing outside is evaluated', async function() {
        let f = (x) => (x - 3) ** 2
        for (let [x, opt, first] of [
            [0, { min: 10 }, 10],
            [-5, { min: 10 }, 10],
            [9.99, { min: 10, max: 20 }, 10],
            [50, { max: 1 }, 1],
            [50, { min: -4, max: 1 }, 1],
            [10, { min: 10 }, 10],
            [12, { min: 10 }, 12],
            [0.5, { min: 0, max: 1 }, 0.5],
        ]) {
            let { r, xs } = await trace(f, x, opt)
            let name = `${x} ${JSON.stringify(opt)}`
            assert.equal(xs[0], first, name)
            assert.ok(xs.every((v) => v >= (opt.min ?? -Infinity) && v <= (opt.max ?? Infinity)), `${name}: ${xs}`)
            assert.deepEqual(r, (await trace(f, first, opt)).r, name)
        }
        //goldenSectionLiberate 只給其一者亦同
        let xs = []
        let r = await goldenSectionLiberate((x) => {
            xs.push(x)
            return f(x)
        }, 0, { min: 10 })
        assert.deepEqual([r.x, r.y], [10, 49])
        assert.ok(Math.min(...xs) >= 10, `${Math.min(...xs)}`)
    })

    //min 等於 max 者只有一點可評估
    it('opt.min equal to opt.max: only that point is evaluated', async function() {
        let { r, xs } = await trace((x) => (x - 3) ** 2, 5, { min: 2, max: 2 })
        assert.ok(xs.every((v) => v === 2), `${xs}`)
        assert.deepEqual([r.guess, r.fGuess, r.min, r.max], [2, 1, 2, 2])
    })

    //min 大於 max 者沒有範圍可夾, 起點照用
    it('opt.min above opt.max: the start is used as given', async function() {
        assert.equal((await trace((x) => x * x, 5, { min: 8, max: 2 })).xs[0], 5)
    })

    //spec(JSDoc): fGuess 為 guess 處之值; 最小值位於搜尋界限者 guess 為該界限
    it('fGuess is the value at guess, and guess is the limit when the minimum lies there', async function() {
        assert.deepEqual((await trace((x) => x, 0, { min: -1, max: 1 })).r, { count: 6, bounded: true, min: -1, max: 0.1, guess: -1, fMin: -1, fMax: 0.1, fGuess: -1 })
        assert.deepEqual((await trace((x) => -x, 0, { min: -1, max: 1 })).r, { count: 6, bounded: true, min: -0.1, max: 1, guess: 1, fMin: 0.1, fMax: -1, fGuess: -1 })
        let rand = mulberry32(5)
        let fs = [(c) => (x) => (x - c) ** 2, (c) => (x) => Math.abs(x - c), (c) => (x) => Math.sin(x + c), (c) => (x) => c * x, () => () => 7]
        for (let i = 0; i < 400; i++) {
            let f = fs[i % 5]((rand() - 0.5) * 12)
            let opt = i % 3 === 0 ? {} : { min: -1 - 6 * rand(), max: 1 + 6 * rand(), dxR: i % 2 ? 2 : 'speed' }
            let { r, xs } = await trace(f, (rand() - 0.5) * 2, opt)
            assert.equal(r.fGuess, f(r.guess), `case ${i}`)
            assert.equal(r.fGuess, Math.min(...xs.map(f)), `case ${i}: the lowest value evaluated`)
            assert.ok(r.min <= r.guess && r.guess <= r.max, `case ${i}`)
        }
    })

    //適應值為 NaN 而終止者, fGuess 為 guess 處之值
    it('a NaN next to the start: fGuess is still the value at guess', async function() {
        let { r } = await trace((x) => (x === 0 ? 4 : NaN), 0, {})
        assert.deepEqual([r.guess, r.fGuess], [0, 4])
    })

})
