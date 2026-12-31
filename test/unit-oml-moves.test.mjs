import assert from 'assert/strict'
import range from 'lodash-es/range.js'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlPSO from '../src/omlPSO.mjs'
import sdm from '../src/sdm.mjs'
import _adapterSA from '../src/_adapterSA.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import _modifyParameter from '../src/_modifyParameter.mjs'
import { mulberry32, scripted } from './tools/randomKit.mjs'


//各離散最佳化函數之移動、選擇與門檻(規則帳本 rulebook_search.md 之 R-FIT-04、R-RGA-01、R-TA-01、R-PSO-01)


let line = (n) => [{ values: range(n), n }]
let at = (ind, fitness) => ({ ps: [{ ind, value: ind }], fitness })


describe('moving inside an infeasible region', function() {

    //spec(JSDoc): 現解與鄰點皆不可行者視為等高, 可於不可行區內移動; 可行區為 0 至 4, 起點為 12
    let fit = (x) => (x[0] <= 4 ? x[0] : Infinity)
    for (let [name, fn, opt] of [
        ['omlSA', omlSA, {}],
        ['omlTA, Arithmetic Series', omlTA, { taThresholdType: 'Arithmetic Series' }],
        ['omlTA, Geometric Series', omlTA, { taThresholdType: 'Geometric Series' }],
        ['omlTA, Trapezoid Series', omlTA, { taThresholdType: 'Trapezoid Series' }],
    ]) {
        it(`${name}: every move between infeasible points is taken, and the feasible region is reached`, async function() {
            for (let seed = 1; seed <= 20; seed++) {
                let r = await fn(line(25), fit, { ...opt, Nl: 3000, NContiguous: 3000, initSolution: at(12, Infinity), random: mulberry32(seed) })
                let k = r.hists.findIndex((s) => s.fitness !== Infinity)
                assert.ok(k > 0, `seed ${seed}: a feasible point is found`)
                for (let i = 1; i < k; i++) {
                    assert.notEqual(r.hists[i].ps[0].ind, r.hists[i - 1].ps[0].ind, `seed ${seed} step ${i}`)
                }
                assert.ok(Number.isFinite(r.bestSolution.fitness))
            }
        })
    }

    //spec: 門檻不大於 0 者, 等高之鄰點不採用(與有限值等高者相同)
    it('omlTA: a threshold of 0 or less takes no move to a point of equal height', async function() {
        for (let fitness of [Infinity, 3]) {
            for (let taThresholdInitial of [0, -1]) {
                let r = await omlTA(line(25), () => fitness, { taThresholdInitial, Nl: 50, NContiguous: 50, initSolution: at(12, fitness), random: mulberry32(2) })
                assert.ok(r.hists.every((s) => s.ps[0].ind === 12))
            }
        }
    })

    //spec: 由可行點移往不可行點仍為最差, 不採用
    it('a move from a feasible point to an infeasible one is not taken', async function() {
        for (let fn of [omlSA, omlTA]) {
            let r = await fn(line(25), (x) => (x[0] === 12 ? 7 : Infinity), { Nl: 60, NContiguous: 60, initSolution: at(12, 7), random: mulberry32(6) })
            assert.ok(r.hists.every((s) => s.ps[0].ind === 12))
        }
    })

    for (let [name, make] of [['_adapterSA', _adapterSA], ['_adapterTA', _adapterTA]]) {
        it(`${name}: a proposal between infeasible points is taken`, function() {
            for (let ModeOutLimit of ['Mapping', 'Limit', 'Random']) {
                let ap = make([{ name: 'a', values: range(9) }, { name: 'b', values: range(100, 130) }], { ModeOutLimit })
                for (let i = 0; i < 60; i++) {
                    let p = ap.suggest()
                    ap.feedback(p, i % 2 ? Infinity : -Infinity) //兩者皆為懲罰值, 記為 Infinity
                    let c = ap.getCurrent()
                    assert.deepEqual([c.ind, c.fitness], [[p.a, p.b - 100], Infinity])
                }
                //可行者一出現即採用, 其後不再回到不可行點
                let p = ap.suggest()
                ap.feedback(p, 5)
                assert.deepEqual([ap.getCurrent().fitness, ap.getBestEver().fitness], [5, 5])
                ap.suggest()
                ap.feedback(p, Infinity)
                assert.equal(ap.getCurrent().fitness, 5)
            }
        })
    }

    //spec: 起點不可行而僅一側可行者, 往可行之一側搜尋
    it('sdm: an infeasible start with one feasible side moves to that side', async function() {
        for (let sdmMode of ['Neighbor', 'OneGold', 'Gold']) {
            let up = await sdm(line(21), (x) => (x[0] > 10 ? 20 - x[0] : Infinity), { sdmMode, initSolution: at(10, Infinity) })
            let dn = await sdm(line(21), (x) => (x[0] < 10 ? x[0] : Infinity), { sdmMode, initSolution: at(10, Infinity) })
            assert.deepEqual([up.bestSolution.fitness, dn.bestSolution.fitness], [0, 0], sdmMode)
            //全不可行: 停於起點
            let no = await sdm(line(21), () => Infinity, { sdmMode, initSolution: at(10, Infinity) })
            assert.deepEqual([no.bestSolution.ps[0].ind, no.bestSolution.fitness], [10, Infinity])
        }
    })

})


describe('omlRGA: parents of one child differ', function() {

    //各交配運算子由親代指標求子代指標之比例(逐一列出, 不取自被測函數)
    let ratios = {
        'Linear Crossover': [[0.5, 0.5], [1.5, -0.5], [-0.5, 1.5]],
        'DE1 Crossover': [[1, 1, -1]],
        '3P Crossover': [[-0.4, 0.5, 0.7]],
        '4P Crossover': [[0.2, -0.6, 0.5, 0.7]],
    }
    let picks = (list, m) => (m === 0 ? [[]] : list.flatMap((v, i) => picks(list.filter((_, k) => k !== i), m - 1).map((r) => [v, ...r])))
    let n = 1001
    let limit = (j) => Math.min(Math.max(j, 0), n - 1)
    let base = { Ng: 1, NContiguous: 9, UseRepeat: false, UseImmigration: false, LocalSearchMethod: 'None', ModeOutLimit: 'Limit', rgaMutationRateStart: 0, rgaMutationRateEnd: 0 }

    //first, 首代之親代與子代(指標即取值)
    let first = async (f, opt) => {
        let xs = []
        await omlRGA(line(n), (x) => {
            xs.push(x[0])
            return f(x[0], xs.length)
        }, { ...base, ...opt })
        return { ps: xs.slice(0, opt.Np), cs: xs.slice(opt.Np, 2 * opt.Np) }
    }

    //spec: 有其他候選時必取不同之親代, 族群很小與候選者皆不可行時亦同
    for (let rgaSelection of ['Roulette Wheel Selection', 'Tournament Selection', 'Ranking Selection', 'Uniform Selection']) {
        for (let [rgaCrossover, Np] of [['Linear Crossover', 2], ['Linear Crossover', 3], ['DE1 Crossover', 3], ['3P Crossover', 3], ['3P Crossover', 4], ['4P Crossover', 4]]) {
            it(`${rgaSelection}, ${rgaCrossover}, Np ${Np}`, async function() {
                let fits = { 'finite': (v) => v, 'infeasible': () => Infinity, 'one feasible': (v, i) => (i === 1 ? 3 : Infinity) }
                for (let [name, f] of Object.entries(fits)) {
                    for (let seed = 1; seed <= 30; seed++) {
                        let { ps, cs } = await first(f, { Np, rgaSelection, rgaCrossover, random: mulberry32(seed) })
                        let ok = new Set(ratios[rgaCrossover].flatMap((r) => picks(ps, r.length).map((g) => limit(Math.round(r.reduce((a, v, i) => a + v * g[i], 0))))))
                        assert.equal(cs.length, Np)
                        assert.ok(cs.every((c) => ok.has(c)), `${name} seed ${seed}: children ${cs} of parents ${ps}`)
                    }
                }
            })
        }
    }

    //spec: 競爭式選擇取兩個候選中適應值較小者; 只餘一個候選時由其勝出而不再取亂數. 亂數恰用盡為證(多取即拋錯)
    it('Tournament Selection: the better of two candidates, and no draw for a missing second one', async function() {
        let limitOf = (a, b) => [limit(Math.round(0.5 * a + 0.5 * b)), limit(Math.round(1.5 * a - 0.5 * b))]
        //親代指標 200 與 800(適應值同指標); 依序: 親代 2 次、首個親代之兩個候選 2 次、第二個親代 1 次、突變 2 次
        for (let two of [[0.1, 0.9], [0.9, 0.1]]) {
            let { f, st } = scripted([0.2, 0.8, ...two, 0.9, 0.5, 0.5])
            let { ps, cs } = await first((v) => v, { Np: 2, Ng: 1, NCore: 4, rgaSelection: 'Tournament Selection', rgaCrossover: 'Linear Crossover', random: f })
            assert.deepEqual(ps, [200, 800])
            assert.deepEqual(cs, limitOf(200, 800))
            assert.equal(st.n, 7)
        }
    })

    //spec(R-RGA-01): 輪盤選擇之權重為 1/(適應值與最低者之差 + 1). 適應值 5、6、9 之權重為 1、1/2、1/5, 累積比例之界為 10/17、15/17; 子代基因直接取自被選之親代
    it('Roulette Wheel Selection: the chance is 1 / (distance to the lowest + 1)', async function() {
        let fits = [5, 6, 9]
        let e = 1e-6
        for (let [rs, want] of [
            [[0, 10 / 17 - e, 10 / 17 + e], [100, 100, 500]],
            [[15 / 17 - e, 15 / 17 + e, 1 - e], [500, 900, 900]],
        ]) {
            //依序: 親代 3 次、每個子代 2 次(先抽一個親代, 再依權重挑)、突變 3 次
            let { f, st } = scripted([0.1, 0.5, 0.9, ...rs.flatMap((r) => [0.5, r]), 0.5, 0.5, 0.5])
            let { ps, cs } = await first((v, i) => (i <= 3 ? fits[i - 1] : 100), { Np: 3, NCore: 6, rgaSelection: 'Roulette Wheel Selection', rgaCrossover: 'HS Crossover', random: f })
            assert.deepEqual(ps, [100, 500, 900])
            assert.deepEqual(cs, want)
            assert.equal(st.n, 12)
        }
    })

    //spec: 亂數連續給出被排除者時, 改取其後第一個未排除者(不無限迴圈, 也不取回被排除者)
    it('a random source that keeps giving the same number still yields different parents', async function() {
        for (let [rgaSelection, Np] of [['Uniform Selection', 2], ['Uniform Selection', 3], ['Tournament Selection', 2], ['Tournament Selection', 3]]) {
            for (let c of [0, 0.999999]) {
                let draws = [0.2, 0.8, 0.5].slice(0, Np)
                let random = () => (draws.length > 0 ? draws.shift() : c)
                let { ps, cs } = await first((v) => v, { Np, rgaSelection, rgaCrossover: 'Linear Crossover', random })
                let g = [...ps].sort((a, b) => a - b)
                let a = c === 0 ? 0 : Np - 1 //首個親代
                let b = (a + 1) % Np //往後取第一個未排除者
                assert.equal(cs[0], Math.round(0.5 * g[a] + 0.5 * g[b]), `${rgaSelection} Np ${Np} random ${c}: ${cs} of ${g}`)
            }
        }
    })

})


describe('omlTA: thresholds', function() {

    //參考之門檻清單: 依 JSDoc 之定義逐輪列出
    let T0 = 1.7
    let list = {
        'Arithmetic Series': (N) => range(N).map((i) => T0 * (N - 1 - i) / Math.max(N - 1, 1)),
        'Geometric Series': (N) => {
            let ts = [T0]
            while (ts.length < N) {
                ts.push(ts[ts.length - 1] * 0.6)
            }
            return ts
        },
        'Trapezoid Series': (N) => {
            let n1 = Math.floor(N / 3)
            let n2 = Math.floor(N / 2)
            let m = N - n2
            let down = range(m).map((k) => T0 * (m - 1 - k) / Math.max(m - 1, 1))
            return [...down.slice(0, n1), ...Array(n2).fill(n1 > 0 ? down[n1 - 1] : 0), ...down.slice(n1)]
        },
    }

    //below, 小於 v 之最大雙精度數
    let below = (v) => {
        let f = new Float64Array([v])
        let b = new BigInt64Array(f.buffer)
        if (v === 0) {
            return -Number.MIN_VALUE
        }
        b[0] -= 1n
        return f[0]
    }

    //spec: 差值小於該輪門檻者採用, 恰等於者不採用. 現解恆為 0, 各輪之鄰點給恰等於門檻之值, 只有第 k 輪給小 1 個單位之值
    for (let [type, get] of Object.entries(list)) {
        it(`${type}: the threshold of each loop, Nl 1 to 24`, async function() {
            for (let Nl = 1; Nl <= 24; Nl++) {
                let ts = get(Nl)
                assert.equal(ts.length, Nl)
                for (let k = 0; k < Nl; k++) {
                    let i = -1
                    let r = await omlTA(line(1001), () => 0, {
                        Nl,
                        NContiguous: 1000,
                        taThresholdType: type,
                        taThresholdInitial: T0,
                        initSolution: at(500, 0),
                        calcFitness: (s) => {
                            i++
                            return { ps: s.ps, fitness: i === k ? below(ts[i]) : i < k ? ts[i] : 1e9 }
                        },
                        random: mulberry32(k + 1),
                    })
                    assert.equal(r.stopNl, Nl)
                    let hs = r.hists.map((s) => s.fitness)
                    assert.ok(hs.slice(0, k + 1).every((v) => v === 0), `Nl ${Nl} loop ${k}: a value equal to the threshold is not taken`)
                    assert.ok(r.hists.slice(0, k + 1).every((s) => s.ps[0].ind === 500), `Nl ${Nl} loop ${k}: the position stays, also for a threshold of 0`)
                    assert.equal(hs[k + 1], below(ts[k]), `Nl ${Nl} loop ${k}: a value below the threshold is taken`)
                }
            }
        })
    }

    //spec: Nl 不受陣列長度上限(4,294,967,295)限制, 亦不預先配置
    it('Nl above the maximum length of an array', async function() {
        for (let taThresholdType of Object.keys(list)) {
            let r = await omlTA(line(50), (x) => (x[0] - 30) ** 2, { taThresholdType, Nl: 5e9, NContiguous: 40, random: mulberry32(3) })
            assert.ok(r.stopMode.startsWith('stop by iContinue['), r.stopMode)
            assert.ok(r.stopNl >= 39 && Number.isFinite(r.bestSolution.fitness))
        }
    })

})


describe('omlPSO: the swarm best after a repeat search', function() {

    //spec: 再搜尋得到更佳粒子者, 下一輪即以其為全域最佳. 慣性與個體經驗皆為 0 時, 位於全域最佳處之粒子不動, 其餘往該處移動
    it('the particle at the new best stays; the others move towards it', async function() {
        let found = 0
        for (let seed = 1; seed <= 150; seed++) {
            let xs = []
            let ends = []
            await omlPSO(line(1001), (x) => {
                xs.push(x[0])
                return Math.abs(x[0] - 700)
            }, {
                Nl: 12,
                Np: 4,
                NContiguous: 1,
                NRepeat: 100,
                UseImmigration: false,
                LocalSearchMethod: 'None',
                ModeOutLimit: 'Limit',
                psoC1Start: 0,
                psoC1End: 0,
                psoC2Start: 1,
                psoC2End: 1,
                psoInertiaMin: 0,
                funEndLoop: () => {
                    ends.push(xs.length)
                },
                random: mulberry32(seed),
            })
            let f = (v) => Math.abs(v - 700)
            for (let i = 1; i < ends.length - 1; i++) {
                if (ends[i] - ends[i - 1] !== 7) { //本輪之 4 次與再搜尋之 3 次
                    continue
                }
                let old = Math.min(...xs.slice(0, ends[i] - 3).map(f))
                let news = xs.slice(ends[i] - 3, ends[i]).sort((a, b) => f(a) - f(b))
                if (f(news[0]) < old) {
                    found++
                    assert.equal(xs[ends[i]], news[0], `seed ${seed} loop ${i}`) //粒子依適應值排序, 首個即新得之最佳者
                }
            }
        }
        assert.ok(found >= 20, `${found} repeat searches gave a better particle`)
    })

})


describe('_modifyParameter: integers', function() {

    //spec: 整數與整數字串得相同結果, -0 視為 0, 非整數與負的上限拋錯
    it('a number and its string give the same index', function() {
        for (let mode of ['Mapping', 'Limit', 'Random']) {
            for (let ind of [-25, -8, -7, -1, 0, 1, 6, 7, 8, 100, 2 ** 40]) {
                for (let up of [0, 1, 7]) {
                    let R = () => ({ randInt: (lo, hi) => hi })
                    assert.equal(_modifyParameter(ind, up, mode, R()), _modifyParameter(String(ind), String(up), mode, R()), `${ind} ${up} ${mode}`)
                }
            }
            assert.ok(Object.is(_modifyParameter(-0, 7, mode), 0))
            assert.ok(Object.is(_modifyParameter(3, -0, mode), 0))
        }
        assert.deepEqual([-25, -8, -1, 8, 100].map((v) => _modifyParameter(v, 7, 'Mapping')), [7, 0, 7, 0, 4])
        assert.deepEqual([-25, -1, 8, 100].map((v) => _modifyParameter(v, 7, 'Limit')), [0, 0, 7, 7])
    })

    it('anything else throws', function() {
        assert.deepEqual([Infinity, -Infinity].map((v) => _modifyParameter(v, 7)), [0, 0]) //經通用轉換者之既有結果, 不因整數之直接使用而變
        for (let v of [1.5, NaN, 'x', '1.5', null, undefined, true, {}]) {
            assert.throws(() => _modifyParameter(v, 7), /in not an integer/)
            assert.throws(() => _modifyParameter(1, v), /<0/)
        }
        assert.throws(() => _modifyParameter(1, -1), /<0/)
        assert.throws(() => _modifyParameter(1, '-1'), /<0/)
    })

})
