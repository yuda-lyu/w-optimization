import assert from 'assert/strict'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import sdm from '../src/sdm.mjs'
import _cloneSolution, { _takeValues, _keepLowest } from '../src/_cloneSolution.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//規則帳本 rulebook_search.md 之 R-VALUE-01: 適應函數、回呼與結果所得之候選值即為 dps[i].values[ind], 同一參照


class Item {
    #q

    constructor(q) {
        this.#q = q
    }

    get q() {
        return this.#q
    }
}

//候選值之種類: 物件、函數、具私有欄位之類別實例; 皆不能以複本代替
let kinds = {
    object: (q) => ({ q }),
    function: (q) => Object.assign(() => q, { q }),
    instance: (q) => new Item(q),
}

let small = { NContiguous: 2, NRepeat: 1 }
let methods = ['None', 'Neighbor', 'TA', 'SA', 'OneGold', 'Gold']
let table = [
    ...methods.map((m) => ['omlDE', omlDE, { ...small, Ng: 4, Np: 5, LocalSearchMethod: m }]),
    ...methods.map((m) => ['omlRGA', omlRGA, { ...small, Ng: 4, Np: 5, LocalSearchMethod: m }]),
    ['omlRGA', omlRGA, { ...small, Ng: 4, Np: 5, LocalSearchMethod: 'None', rgaCrossover: 'Guiding Function', rgaElitism: 'HalfPop' }],
    ...methods.map((m) => ['omlHS', omlHS, { ...small, Ni: 8, Ns: 3, LocalSearchMethod: m }]),
    ...methods.map((m) => ['omlPSO', omlPSO, { ...small, Nl: 4, Np: 5, LocalSearchMethod: m }]),
    ...methods.map((m) => ['omlACO', omlACO, { ...small, Nl: 4, Na: 5, LocalSearchMethod: m }]),
    ['omlSA', omlSA, { Nl: 15 }],
    ['omlTA', omlTA, { Nl: 15 }],
    ['sdm', sdm, { sdmMode: 'Neighbor' }],
    ['sdm', sdm, { sdmMode: 'OneGold' }],
    ['sdm', sdm, { sdmMode: 'Gold' }],
]


describe('candidate values are handed over as the same reference', function() {

    for (let [name, fn, opt] of table) {
        let label = [opt.LocalSearchMethod || opt.sdmMode, opt.rgaCrossover].filter(Boolean).join(', ')
        for (let [kind, make] of Object.entries(kinds)) {

            //spec(R-VALUE-01)
            it(`${name}${label ? ` (${label})` : ''}: ${kind}`, async function() {
                let n = 0
                for (let seed = 1; seed <= 5; seed++) {
                    let dps = [0, 1].map(() => ({ values: Array.from({ length: 7 }, (_, j) => make(j)), n: 7 }))
                    let sets = dps.map((d) => new Set(d.values))
                    let chk = (ps, where) => ps.forEach((p, i) => {
                        assert.ok(p.value === dps[i].values[p.ind], `${where}: not the value of dps[${i}]`)
                        n++
                    })
                    let r = await fn(dps, (x) => {
                        x.forEach((v, i) => assert.ok(sets[i].has(v), `funFit: not a value of dps[${i}]`))
                        return (x[0].q - 3) ** 2 + (x[1].q - 2) ** 2 + 1
                    }, {
                        ...opt,
                        random: mulberry32(seed),
                        funGetBetter: (s) => chk(s.ps, 'funGetBetter'),
                        funEndLoop: (cur, best) => {
                            chk(best.ps, 'funEndLoop best')
                            let list = Array.isArray(cur) ? cur : [cur]
                            list.forEach((s) => {
                                chk(s.ps, 'funEndLoop current')
                                if (s.bs) {
                                    chk(s.bs.ps, 'funEndLoop bs')
                                }
                            })
                        },
                    })
                    chk(r.bestSolution.ps, 'bestSolution')
                    let hists = r.hists || []
                    hists.forEach((s) => chk(s.ps, 'hists'))
                }
                assert.ok(n > 0)
            })
        }
    }

    //spec(R-VALUE-01): opt.initSolution 之 value 依 ind 取自 dps, 使用端給複本者亦同
    for (let [name, fn, opt] of [['omlSA', omlSA, { Nl: 1 }], ['omlTA', omlTA, { Nl: 1 }], ['sdm', sdm, { sdmMode: 'Neighbor' }]]) {
        it(`${name}: the values of opt.initSolution are taken from dps by their index`, async function() {
            let dps = [0, 1].map(() => ({ values: [{ q: 0 }, { q: 1 }, { q: 2 }], n: 3 }))
            let initSolution = { ps: [{ ind: 1, value: { q: 1 } }, { ind: 2, value: { q: 2 } }], fitness: -1 }
            let n = 0
            let r = await fn(dps, (x) => {
                n++
                x.forEach((v, i) => assert.ok(dps[i].values.includes(v)))
                return 5
            }, { ...opt, initSolution, random: mulberry32(1) })
            assert.ok(n > 0)
            assert.equal(r.bestSolution.fitness, -1)
            r.bestSolution.ps.forEach((p, i) => assert.ok(p.value === dps[i].values[p.ind]))
            assert.deepEqual(initSolution, { ps: [{ ind: 1, value: { q: 1 } }, { ind: 2, value: { q: 2 } }], fitness: -1 })
            assert.ok(initSolution.ps[0].value !== dps[0].values[1], 'the object of the caller is not modified')
        })
    }

})


describe('callbacks receive copies of the structure', function() {

    //spec(R-VALUE-01): 解之結構仍為複本, 回呼改寫 ind、value、fitness 不影響求解
    for (let [name, fn, opt] of table.filter((v) => v[0] !== 'sdm' && (v[2].LocalSearchMethod === undefined || v[2].LocalSearchMethod === 'Neighbor'))) {
        it(`${name}: a callback that rewrites what it receives does not change the result`, async function() {
            let run = (spoil) => {
                let dps = [0, 1].map(() => ({ values: Array.from({ length: 7 }, (_, j) => j), n: 7 }))
                return fn(dps, (x) => (x[0] - 3) ** 2 + (x[1] - 2) ** 2, {
                    ...opt,
                    random: mulberry32(9),
                    funGetBetter: spoil,
                    funEndLoop: (a, b) => {
                        [a, b].flat().forEach(spoil)
                    },
                })
            }
            let spoil = (s) => {
                s.ps.forEach((p) => {
                    p.ind = 0
                    p.value = -99
                })
                s.ps.length = 1
                s.fitness = -1e9
                if (s.velocity) {
                    s.velocity.fill(1e9)
                    s.bs.ps[0].ind = 0
                    s.bs.fitness = -1e9
                }
            }
            assert.deepEqual(await run(spoil), await run(() => {}))
        })
    }

})


describe('_cloneSolution', function() {

    it('copies every level except the values', function() {
        let value = { q: [1] }
        let s = { ps: [{ ind: 0, value }], fitness: 1, bs: { ps: [{ ind: 1, value }], fitness: 0 }, velocity: [1, 2], inertia: 0.5 }
        let c = _cloneSolution([s])
        assert.deepEqual(c, [s])
        assert.ok(c[0] !== s && c[0].ps !== s.ps && c[0].ps[0] !== s.ps[0] && c[0].bs.ps[0] !== s.bs.ps[0] && c[0].velocity !== s.velocity)
        assert.ok(c[0].ps[0].value === value && c[0].bs.ps[0].value === value)
    })

    it('_takeValues: only valid indices take the value of dps', function() {
        let dps = [{ values: ['a', 'b'], n: 2 }]
        for (let [ind, want] of [[0, 'a'], [1, 'b'], [2, 'z'], [-1, 'z'], [0.5, 'z'], ['1', 'z'], [null, 'z'], [undefined, 'z']]) {
            assert.equal(_takeValues({ ps: [{ ind, value: 'z' }] }, dps).ps[0].value, want)
        }
        //多於 dps 之元素與非物件之元素不動
        assert.deepEqual(_takeValues({ ps: [null, { ind: 0, value: 'z' }] }, dps), { ps: [null, { ind: 0, value: 'z' }] })
    })

    it('_keepLowest: keeps a copy of the lower finite fitness', function() {
        let s = { ps: [{ ind: 0, value: 1 }], fitness: 3 }
        let a = _keepLowest(null, s)
        assert.deepEqual(a, s)
        assert.ok(a !== s && a.ps[0] !== s.ps[0])
        for (let fitness of [3, 4, Infinity, NaN, undefined, null, '1']) {
            assert.ok(_keepLowest(a, { ps: [], fitness }) === a)
        }
        for (let fitness of [Infinity, NaN, undefined, null, '1']) {
            assert.equal(_keepLowest(null, { ps: [], fitness }), null)
        }
        assert.equal(_keepLowest(a, { ps: [], fitness: 2 }).fitness, 2)
    })

})
