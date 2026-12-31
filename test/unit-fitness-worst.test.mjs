import assert from 'assert/strict'
import _penalizeFitness from '../src/_penalizeFitness.mjs'
import sdm from '../src/sdm.mjs'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import _adapterACO from '../src/_adapterACO.mjs'
import _adapterSA from '../src/_adapterSA.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import _adapterHS from '../src/_adapterHS.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//適應函數值為 NaN 或 +-Infinity 之處置(規則帳本 R-FIT-01)
//  F1  NaN、+Infinity、-Infinity 一律視為最差(求最小值, 即 Infinity)而繼續搜尋, 不懸置、不 reject
//  F2  故同題同種子下, 不可行點回 NaN 或 -Infinity 之執行, 與回 +Infinity 者之評估序列及結果完全相同
//  F3  最佳解不為 NaN 或 -Infinity; 有任一可行點被評估過時為有限值


//適應函數之評估上限: 懸置之迴圈改以拋錯現形, 不必等單案逾時
let CAP = 20000

let axis = Array.from({ length: 21 }, (_, i) => i - 10) //-10, -9, ..., 10
let dps = () => [{ values: axis.slice(), n: 21 }, { values: axis.slice(), n: 21 }]
let good = (x) => (x[0] - 3) ** 2 + (x[1] + 2) ** 2 //最小值 0 於 (3, -2)

async function run(fn, fit, opt, ds = dps()) {
    let calls = []
    let ys = []
    let r = await fn(ds, (x) => {
        if (calls.length >= CAP) {
            throw new Error('too many evaluations')
        }
        calls.push(x.join(','))
        let y = fit(x, calls.length)
        ys.push(y)
        return y
    }, { random: mulberry32(11), ...opt })
    return { r, calls, finite: ys.filter((v) => Number.isFinite(v)) }
}

let LS = ['None', 'Neighbor', 'TA', 'SA', 'OneGold', 'Gold', 'NelderMead']
let evo = [
    ['omlDE', omlDE, { Ng: 6, Np: 8 }],
    ['omlRGA', omlRGA, { Ng: 6, Np: 8 }],
    ['omlHS', omlHS, { Ni: 24, Ns: 8 }],
    ['omlPSO', omlPSO, { Nl: 6, Np: 8 }],
    ['omlACO', omlACO, { Nl: 6, Na: 8 }],
]
let cases = [
    ['sdm Neighbor', sdm, { sdmMode: 'Neighbor' }],
    ['sdm OneGold', sdm, { sdmMode: 'OneGold' }],
    ['sdm Gold', sdm, { sdmMode: 'Gold' }],
    ['omlSA', omlSA, { Nl: 60 }],
    ['omlTA', omlTA, { Nl: 60 }],
]
for (let [name, fn, o] of evo) {
    for (let ls of LS) {
        cases.push([`${name} + ${ls}`, fn, { ...o, LocalSearchMethod: ls }])
    }
}


describe('_penalizeFitness', function() {

    //spec(F1): 三者皆換成 Infinity
    it('NaN, Infinity and -Infinity become Infinity', function() {
        for (let v of [NaN, Infinity, -Infinity]) {
            assert.equal(_penalizeFitness(v), Infinity)
        }
    })

    //spec(有效輸入之結果不變): 有限數字(含 -0 與極值)、數字字串原樣; 非數字之回傳值不在此處置
    it('finite numbers, numeric strings and non-number values are returned as they are', function() {
        for (let v of [0, -0, 1.5, -1e308, 1e308, 5e-324, '5', '-3', undefined, null, 'abc', true]) {
            assert.ok(Object.is(_penalizeFitness(v), v), String(v))
        }
    })

})


describe('fitness values NaN and -Infinity are handled like the penalty value Infinity', function() {

    for (let [name, fn, opt] of cases) {

        //spec(F2, F3): 部分點不可行(散布於設計空間之三分之一, 最佳點可行)
        it(`${name}: points returning NaN or -Infinity give the same run as points returning Infinity`, async function() {
            let bad = (x) => (x[0] + 2 * x[1] + 30) % 3 === 0
            let a = await run(fn, (x) => (bad(x) ? Infinity : good(x)), opt)
            assert.ok(a.finite.length > 0 && a.finite.length < a.calls.length, 'premise: both feasible and infeasible points are evaluated')
            for (let worst of [NaN, -Infinity]) {
                let b = await run(fn, (x) => (bad(x) ? worst : good(x)), opt)
                assert.deepEqual(b.calls, a.calls, `${worst}: the evaluated points`)
                assert.deepEqual(b.r, a.r, `${worst}: the result`)
            }
            assert.ok(Number.isFinite(a.r.bestSolution.fitness))
        })

        //spec(F1, F2, F3): 初始解或初始族群全不可行, 其後可行
        it(`${name}: an infeasible start (the first evaluations are all infeasible) still reaches a feasible best`, async function() {
            let k = fn === sdm || fn === omlSA || fn === omlTA ? 1 : 8
            let a = await run(fn, (x, n) => (n <= k ? Infinity : good(x)), opt)
            for (let worst of [NaN, -Infinity]) {
                let b = await run(fn, (x, n) => (n <= k ? worst : good(x)), opt)
                assert.deepEqual(b.calls, a.calls, `${worst}: the evaluated points`)
                assert.deepEqual(b.r, a.r, `${worst}: the result`)
                assert.ok(Number.isFinite(b.r.bestSolution.fitness), `${worst}: best ${b.r.bestSolution.fitness}`)
            }
        })

        //spec(F1): 全部不可行時仍完成, 最佳解之適應值為 Infinity(沒有可行點可選)
        it(`${name}: a fitness function that is always NaN, Infinity or -Infinity resolves with an Infinity best`, async function() {
            for (let worst of [NaN, Infinity, -Infinity]) {
                let b = await run(fn, () => worst, opt)
                assert.equal(b.r.bestSolution.fitness, Infinity, String(worst))
            }
        })

    }

})


describe('opt.initSolution and opt.calcFitness of sdm, omlSA and omlTA', function() {

    let start = (fitness) => ({ ps: [{ ind: 0, value: -10 }, { ind: 0, value: -10 }], fitness })

    for (let [name, fn, opt] of cases.slice(0, 5)) {

        //spec(F2): 呼叫端傳入之現解與計算函數經同一處置
        it(`${name}: a -Infinity initSolution and an injected calcFitness that returns NaN or -Infinity count as the worst`, async function() {
            let calc = (worst) => async (s) => {
                let x = s.ps.map((p) => p.value)
                return { ps: s.ps, fitness: x[1] === -10 ? worst : good(x), tag: 'kept' }
            }
            let a = await fn(dps(), good, { ...opt, initSolution: start(Infinity), calcFitness: calc(Infinity), random: mulberry32(5) })
            assert.ok(Number.isFinite(a.bestSolution.fitness))
            for (let worst of [NaN, -Infinity]) {
                let b = await fn(dps(), good, { ...opt, initSolution: start(-Infinity), calcFitness: calc(worst), random: mulberry32(5) })
                assert.deepEqual(b, a, String(worst))
            }
        })

        //spec(JSDoc opt.calcFitness): 傳入(解物件, 來源字串)
        it(`${name}: the injected calcFitness receives the solution and a source string`, async function() {
            let got = []
            let calcFitness = async (s, from) => {
                got.push([Array.isArray(s.ps), typeof from === 'string' && from !== ''])
                return { ps: s.ps, fitness: good(s.ps.map((p) => p.value)) }
            }
            await fn(dps(), good, { ...opt, initSolution: start(500), random: mulberry32(5), calcFitness })
            assert.ok(got.length > 0)
            assert.ok(got.every((g) => g[0] && g[1]), JSON.stringify(got.slice(0, 3)))
        })

        //spec: 不改寫呼叫端之 initSolution
        it(`${name}: the caller's initSolution is not modified`, async function() {
            let s0 = start(-Infinity)
            await fn(dps(), good, { ...opt, initSolution: s0, random: mulberry32(5) })
            assert.deepEqual(s0, start(-Infinity))
        })

    }

})


describe('sdm OneGold and Gold from an infeasible current solution', function() {

    //一維, 起點 0 不可行, 鄰點 -1 與 1 皆可行
    let one = () => [{ values: axis.slice(), n: 21 }]
    let from0 = { ps: [{ ind: 10, value: 0 }], fitness: Infinity }

    //spec: 兩側皆可行時沿適應值較小側搜尋. 最佳點距起點 4, 走錯側則最佳只有鄰點(距離 3, 適應值 9)
    for (let mode of ['OneGold', 'Gold']) {
        for (let target of [-4, 4]) {
            it(`${mode}: goes to the side whose neighbour is better (optimum at ${target})`, async function() {
                let t = await run(sdm, (x) => (x[0] === 0 ? Infinity : (x[0] - target) ** 2), { sdmMode: mode, initSolution: from0 }, one())
                assert.ok(t.r.bestSolution.fitness < 9, `best ${t.r.bestSolution.fitness}`)
                assert.equal(Math.sign(t.r.bestSolution.ps[0].value), Math.sign(target))
                assert.equal(t.r.bestSolution.fitness, Math.min(...t.finite), 'the best is the smallest value evaluated')
            })
        }
    }

    //spec: 前進方向由兩側鄰點之適應值決定: 取改善較多側, 相同取正向, 只有一側不變差取該側; 現解不可行而兩側皆可行時取適應值較小側.
    //現解不可行而只有一側可行者取可行側(兩者皆不可行時差值為 0, 不可行側視為不變差); 兩側皆不可行者為局部最佳, 不再前進. 各列: 現解、左鄰點、右鄰點之適應值, 兩個鄰點之後第一個評估之點(null 為不再前進)
    for (let [y0, yl, yr, next] of [
        [10, 8, 5, '1'],
        [10, 5, 8, '-1'],
        [10, 8, 8, '1'],
        [10, 10, 7, '1'],
        [10, 7, 10, '-1'],
        [10, 9.5, 9.3, '1'],
        [10, 9.3, 9.5, '-1'],
        [10, 12, 7, '1'],
        [10, 7, 12, '-1'],
        [Infinity, 4, 3, '1'],
        [Infinity, 3, 4, '-1'],
        [Infinity, 4, 4, '1'],
        [Infinity, 4, Infinity, '-1'],
        [Infinity, Infinity, 4, '1'],
        [Infinity, Infinity, Infinity, null],
    ]) {
        it(`OneGold: current ${y0}, left ${yl}, right ${yr}: ${next === null ? 'only the neighbours are evaluated' : `goes on at ${next}`}`, async function() {
            let t = await run(sdm, (x) => (x[0] === -1 ? yl : x[0] === 1 ? yr : 99), { sdmMode: 'OneGold', initSolution: { ps: [{ ind: 10, value: 0 }], fitness: y0 } }, one())
            assert.deepEqual(t.calls.slice(0, 2), ['-1', '1'])
            assert.equal(t.calls.length > 2 ? t.calls[2] : null, next)
            assert.equal(t.r.bestSolution.fitness, Math.min(yl, yr))
        })
    }

    //spec: 兩個變數皆有改善時沿兩者之合方向前進(單位分量), 對角線上之最佳點走得到
    it('OneGold: with two improving variables the first jump follows both of them', async function() {
        let s0 = { ps: [{ ind: 10, value: 0 }, { ind: 10, value: 0 }], fitness: Infinity }
        let t = await run(sdm, (x) => (x[0] === 0 && x[1] === 0 ? Infinity : (x[0] - 5) ** 2 + (x[1] + 5) ** 2), { sdmMode: 'OneGold', initSolution: s0 })
        assert.equal(t.calls[4], '1,-1', `the point evaluated after the 4 neighbours: ${t.calls.join(' ')}`)
        assert.equal(t.r.bestSolution.fitness, 32) //鄰點最佳為 41, 對角點 (1, -1) 為 32
    })

    //spec: 有限值相減溢位(兩值皆有效)時同樣不得 reject; 有限之分量相對為 0, 只沿溢位之變數前進
    it('OneGold: a difference of finite values that overflows does not reject', async function() {
        let s0 = { ps: [{ ind: 10, value: 0 }, { ind: 10, value: 0 }], fitness: 1.5e308 }
        let t = await run(sdm, (x) => (x[0] > 0 ? -1.5e308 : 1.5e308 - (x[1] > 0 ? 1e300 : 0)), { sdmMode: 'OneGold', initSolution: s0 })
        assert.equal(t.r.bestSolution.fitness, -1.5e308)
        assert.ok(t.calls.slice(4).every((c) => c.split(',')[1] === '0'), `only the first variable moves: ${t.calls.slice(4).join(' ')}`)
    })

})


describe('adapter feedback(params, -Infinity)', function() {

    let schema = () => [{ name: 'a', values: [1, 2] }]

    //spec(F1): 懲罰值不得成為最佳紀錄; 溫度取極小使惡化必不接受
    for (let [name, make] of [['_adapterSA', () => _adapterSA(schema(), { saInitialTemperature: 1e-9 })], ['_adapterTA', () => _adapterTA(schema())]]) {
        it(`${name}: neither the current point nor the best ever takes it`, function() {
            let ad = make()
            ad.feedback(ad.suggest(), 5)
            ad.feedback(ad.suggest(), -Infinity)
            assert.equal(ad.getCurrent().fitness, 5)
            assert.equal(ad.getBestEver().fitness, 5)
        })
    }

    it('_adapterHS: it is the last (worst) entry of the memory, and is replaced first', function() {
        let ad = _adapterHS(schema(), { Ns: 3 })
        for (let f of [7, -Infinity, 5]) {
            ad.feedback(ad.suggest(), f)
        }
        assert.deepEqual(ad.getMemory().map((m) => m.fitness), [5, 7, Infinity])
        ad.feedback(ad.suggest(), 100)
        assert.deepEqual(ad.getMemory().map((m) => m.fitness), [5, 7, 100])
    })

    it('_adapterACO: it lays no pheromone', function() {
        let ad = _adapterACO(schema(), { acoAlpha: 0.5 })
        ad.feedback({ a: 1 }, 2)
        ad.feedback({ a: 2 }, -Infinity)
        assert.deepEqual(ad.getPheromones(), [[0.25, 0]])
    })

})
