import assert from 'assert/strict'
import crypto from 'crypto'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import sdm from '../src/sdm.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import { mulberry32, scripted } from './tools/randomKit.mjs'


//規則帳本 rulebook_search.md 之 R-BEST-01: 最佳解為全部已評估者中適應值最小者, 與是否被採用為現解、是否在搜尋路徑上無關;
//補計較佳者不改變評估序列與停止時機(期望之雜湊取自 1.0.117)


let range = (n) => Array.from({ length: n }, (_, k) => k)

//hashOf, 評估序列與停止原因之雜湊(sha256 前 16 碼)
let hashOf = (rows) => crypto.createHash('sha256').update(rows.join('\n')).digest('hex').slice(0, 16)


describe('omlTA: a better point rejected by a negative threshold still counts', function() {

    //spec(R-BEST-01): 門檻為負時, 改善量不足者不採用為現解, 但仍為最佳解, 並呼叫 funGetBetter
    it('one rejected improvement: the best solution, the callback, and the current solution', async function() {
        let betters = []
        let ends = []
        //初始解取 ind 1; 之後選變數 0、方向 -1(評估 ind 0, 改善 1), 門檻依序為 -10(不採用)、0(採用)
        let g = scripted([0.5, 0, 0.1, 0, 0.1])
        let r = await omlTA([{ values: [0, 1], n: 2 }], (x) => x[0], {
            Nl: 2,
            taThresholdInitial: -10,
            taThresholdType: 'Arithmetic Series',
            random: g.f,
            funGetBetter: (s, i) => betters.push([s.ps[0].value, s.fitness, i]),
            funEndLoop: (s, b, i) => ends.push([s.fitness, b.fitness, i]),
        })
        assert.deepEqual(r.bestSolution, { ps: [{ ind: 0, value: 0 }], fitness: 0 })
        assert.deepEqual(betters, [[0, 0, 0]])
        assert.deepEqual(ends, [[1, 0, 0], [0, 0, 1]])
        assert.deepEqual(r.hists.map((s) => s.fitness), [1, 1, 0])
    })

    //spec(R-BEST-01): 被拒絕之較佳者不重設連續未更新次數, 停止時機不變
    it('a rejected improvement does not reset the count of loops without a better solution', async function() {
        let n = 0
        let r = await omlTA([{ values: range(50), n: 50 }], () => -(n++), {
            Nl: 40, NContiguous: 5, taThresholdInitial: -1000, taThresholdType: 'Trapezoid Series', random: mulberry32(2),
        })
        assert.equal(r.stopMode, 'stop by iContinue[5] >= NContiguous[5]')
        assert.equal(r.stopNl, 4)
        assert.equal(n, 6)
        assert.equal(r.bestSolution.fitness, -5)
    })

    it('200 problems with a negative threshold: the lowest of all, the same path as 1.0.117', async function() {
        let rows = []
        for (let seed = 1; seed <= 200; seed++) {
            let rand = mulberry32(seed)
            let ys = []
            let table = range(12).map(() => rand() * 100)
            let r = await omlTA([{ values: range(12), n: 12 }], (x) => {
                ys.push([x[0], table[x[0]]])
                return table[x[0]]
            }, { Nl: 30, NContiguous: 10, taThresholdInitial: -20 * rand(), random: mulberry32(seed + 1) })
            assert.equal(r.bestSolution.fitness, Math.min(...ys.map((v) => v[1])), `seed ${seed}`)
            assert.equal(table[r.bestSolution.ps[0].ind], r.bestSolution.fitness)
            rows.push(`${ys.map((v) => v[0]).join()}|${r.stopMode}|${r.stopExecutions}`)
        }
        assert.equal(hashOf(rows), 'faaf6fb069957df1')
    })

})


describe('_adapterTA: getBestEver counts a better point rejected by a negative threshold', function() {

    //spec(R-ADAPTER-02): 歷史最佳為全部已回饋者中適應值最小者
    it('the rejected point becomes the best ever, the current point stays', function() {
        let ad = _adapterTA([{ name: 'a', values: [10, 20, 30] }], { taThresholdInitial: -100, taThresholdRatio: 1 })
        ad.feedback({ a: 20 }, 5)
        ad.feedback({ a: 30 }, 4)
        assert.deepEqual(ad.getCurrent(), { ind: [1], fitness: 5 })
        assert.deepEqual(ad.getBestEver(), { ind: [2], fitness: 4 })
        ad.feedback({ a: 10 }, 4.5)
        assert.deepEqual(ad.getBestEver(), { ind: [2], fitness: 4 })
    })

    //spec(R-ADAPTER-02): 適應值相同者保留先得到之一者
    it('an equal fitness keeps the earlier point', function() {
        let ad = _adapterTA([{ name: 'a', values: [10, 20, 30] }], {})
        ad.feedback({ a: 20 }, 5)
        ad.feedback({ a: 30 }, 5)
        assert.deepEqual(ad.getBestEver(), { ind: [1], fitness: 5 })
    })

})


describe('sdm and the population algorithms: a better neighbor that is not on the path still counts', function() {

    //spec(R-BEST-01): 現解不可行時各可行鄰點之改善量皆為無限大, 走向先評估者, 後評估之較低者仍為最佳解
    it('sdm Neighbor from an infeasible start: the lower neighbor evaluated later is the best', async function() {
        let calls = []
        let table = { '1,1': Infinity, '0,1': 50, '2,1': 1 }
        let r = await sdm([{ values: range(3), n: 3 }, { values: range(3), n: 3 }], (x) => {
            calls.push(x.join())
            let y = table[x.join()]
            return y === undefined ? 100 : y
        }, { sdmMode: 'Neighbor', ModeOutLimit: 'Limit', initSolution: { ps: [{ ind: 1, value: 1 }, { ind: 1, value: 1 }], fitness: Infinity } })
        assert.deepEqual(r, { bestSolution: { ps: [{ ind: 2, value: 2 }, { ind: 1, value: 1 }], fitness: 1 }, stopExecutions: 6 })
        //路徑不變: 自 (0,1) 續行
        assert.deepEqual(calls, ['0,1', '2,1', '1,0', '1,2', '0,0', '0,2'])
    })

    //spec(R-BEST-01): 適應值由使用端給之 opt.calcFitness 計算者亦同
    it('sdm Neighbor with opt.calcFitness: the lower neighbor that is not on the path is the best', async function() {
        let calls = []
        let table = { '0,1': 50, '2,1': 1 }
        let r = await sdm([{ values: range(3), n: 3 }, { values: range(3), n: 3 }], () => {
            throw new Error('funFit is not called when opt.calcFitness is given')
        }, {
            sdmMode: 'Neighbor',
            ModeOutLimit: 'Limit',
            initSolution: { ps: [{ ind: 1, value: 1 }, { ind: 1, value: 1 }], fitness: Infinity },
            calcFitness: (s) => {
                let k = s.ps.map((p) => p.value).join()
                calls.push(k)
                return { ps: s.ps, fitness: table[k] === undefined ? 100 : table[k] }
            },
        })
        assert.deepEqual(r, { bestSolution: { ps: [{ ind: 2, value: 2 }, { ind: 1, value: 1 }], fitness: 1 }, stopExecutions: 0 })
        assert.deepEqual(calls, ['0,1', '2,1', '1,0', '1,2', '0,0', '0,2'])
    })

    //spec(R-BEST-01): 適應值過大使兩改善量捨入後相同者亦同
    it('sdm Neighbor with improvements that are equal after rounding', async function() {
        let table = [1, 1e17, 0.5]
        let r = await sdm([{ values: range(3), n: 3 }], (x) => table[x[0]], {
            sdmMode: 'Neighbor', ModeOutLimit: 'Limit', initSolution: { ps: [{ ind: 1, value: 1 }], fitness: 1e17 },
        })
        assert.deepEqual(r.bestSolution, { ps: [{ ind: 2, value: 2 }], fitness: 0.5 })
    })

    //spec(R-BEST-01): 最小之適應值不只一點者, 仍取路徑或族群中之一者, 與 1.0.117 相同; 各題為 [不可行之比率, 種子, 解之指標]
    let ties = {
        sdm: [sdm, { sdmMode: 'Neighbor' }, [[0.6, 16, '2,1'], [0.6, 40, '4,4'], [0.75, 150, '3,1']]],
        omlDE: [omlDE, { Ng: 4, Np: 4 }, [[0.6, 254, '1,5'], [0.6, 265, '4,6'], [0.75, 150, '3,1']]],
        omlRGA: [omlRGA, { Ng: 4, Np: 4 }, [[0.6, 280, '4,5']]],
        omlHS: [omlHS, { Ni: 8, Ns: 2 }, [[0.6, 206, '1,0'], [0.6, 274, '5,0'], [0.75, 150, '3,1']]],
        omlPSO: [omlPSO, { Nl: 4, Np: 4 }, [[0.6, 199, '6,2'], [0.75, 43, '1,5'], [0.75, 120, '1,2']]],
        omlACO: [omlACO, { Nl: 4, Na: 4 }, [[0.6, 119, '0,0'], [0.6, 241, '1,4'], [0.85, 248, '6,0']]],
    }
    for (let [name, [fn, opt, cases]] of Object.entries(ties)) {
        it(`${name}: among points with the same lowest fitness, the same one as 1.0.117`, async function() {
            for (let [p, seed, ind] of cases) {
                let rand = mulberry32(seed)
                let table = range(49).map(() => {
                    let u = rand()
                    return u < p ? Infinity : (u < p + (1 - p) * 0.6 ? 2 : 1)
                })
                let lows = new Set()
                let r = await fn([0, 1].map(() => ({ values: range(7), n: 7 })), (x) => {
                    let y = table[x[0] * 7 + x[1]]
                    if (y === 1) {
                        lows.add(x.join())
                    }
                    return y
                }, { NContiguous: 3, NRepeat: 1, LocalSearchMethod: 'Neighbor', ...opt, random: mulberry32(seed + 1) })
                assert.ok(lows.size > 1, `seed ${seed}`)
                assert.equal(r.bestSolution.fitness, 1)
                assert.equal(r.bestSolution.ps.map((v) => v.ind).join(), ind, `seed ${seed}`)
            }
        })
    }

    let pops = {
        sdm: [sdm, { sdmMode: 'Neighbor' }, 'fb2cbd6d20d9fdff'],
        omlDE: [omlDE, { Ng: 4, Np: 4 }, '93782949f9ff8359'],
        omlRGA: [omlRGA, { Ng: 4, Np: 4 }, '6638f1007930eea8'],
        omlHS: [omlHS, { Ni: 8, Ns: 2 }, 'b6cb530d311ba747'],
        omlPSO: [omlPSO, { Nl: 4, Np: 4 }, '1ab5524efb5465cb'], //1.0.117 為 '35b6159e491a84a0'; 晚於 1.0.120 之版本於再搜尋後同步全域最佳(R-PSO-01)而改變
        omlACO: [omlACO, { Nl: 4, Na: 4 }, 'cd46dc132ee1d316'],
    }
    for (let [name, [fn, opt, hash]] of Object.entries(pops)) {
        //spec(R-BEST-01): 多數點不可行之題, 局部搜尋取 'Neighbor'
        it(`${name}: 400 problems where most points are infeasible, the same path as ${name === 'omlPSO' ? 'after the fix of the restart' : '1.0.117'}`, async function() {
            let rows = []
            for (let seed = 1; seed <= 400; seed++) {
                let rand = mulberry32(seed)
                let nd = 2 + Math.floor(rand() * 2)
                let dps = range(nd).map(() => ({ values: range(7), n: 7 }))
                let table = new Map()
                let ys = []
                let betters = []
                let r = await fn(dps, (x) => {
                    let k = x.join()
                    if (!table.has(k)) {
                        table.set(k, rand() < 0.85 ? Infinity : (rand() - 0.5) * 100)
                    }
                    ys.push([k, table.get(k)])
                    return table.get(k)
                }, { NContiguous: 3, NRepeat: 1, LocalSearchMethod: 'Neighbor', ...opt, funGetBetter: (s) => betters.push(s.fitness), random: mulberry32(seed + 1) })
                let min = Math.min(...ys.map((v) => v[1]))
                assert.equal(r.bestSolution.fitness, min, `seed ${seed}`)
                assert.equal(table.get(r.bestSolution.ps.map((p) => p.value).join()), min, `seed ${seed}`)
                assert.ok(betters.every((v, k) => k === 0 || v < betters[k - 1]), `seed ${seed} funGetBetter ${betters}`)
                if (betters.length > 0) {
                    assert.equal(betters.at(-1), min, `seed ${seed}`)
                }
                rows.push(`${ys.map((v) => v[0]).join(';')}|${r.stopMode}|${r.stopExecutions}|${(r.hists || []).map((s) => s.fitness).join()}`)
            }
            assert.equal(hashOf(rows), hash)
        })
    }

})
