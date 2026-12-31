import assert from 'assert/strict'
import range from 'lodash-es/range.js'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import WOptimization from '../src/WOptimization.mjs'
import _adapterSA from '../src/_adapterSA.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import _adapterHS from '../src/_adapterHS.mjs'
import _adapterACO from '../src/_adapterACO.mjs'
import { parseOpt, kPint, kFun } from '../src/_checkParam.mjs'
import { mulberry32, makeDps, fitOf } from './tools/randomKit.mjs'


//opt.debug 與未宣告之鍵(規則帳本 rulebook_param.md 之 R-PARAM-12)
//spec(JSDoc): 未宣告之鍵忽略; opt.debug 恰為 true 時輸出警告, 只列鍵名而不含值, 同一鍵於同一行程只提示一次, 出口為 opt.funLog, 未給或非函數則用 console.warn; 結果不受影響


let W = WOptimization
let parab = (x) => (x - 3) ** 2
let bowl = (x) => (x[0] - 1) ** 2 + (x[1] + 2) ** 2
let dps = makeDps([9, 12])
let schema = [{ name: 'a', values: range(9) }]
let seeded = (name, opt0) => (opt) => W[name](dps, fitOf, { ...opt0, ...opt, random: mulberry32(9) })

//各函數之呼叫(引數為 opt)
let fns = {
    arrBinarySearch: (opt) => W.arrBinarySearch([1, 3, 5, 7], 5, opt),
    arrBinarySearchClosest: (opt) => W.arrBinarySearchClosest([1, 3, 5, 7], 5.4, opt),
    binarySearch: (opt) => W.binarySearch(parab, 0, 5, opt),
    cobyla: (opt) => W.cobyla(bowl, [0, 0], opt),
    goldenSection: (opt) => W.goldenSection(parab, 0, 5, opt),
    goldenSectionLiberate: (opt) => W.goldenSectionLiberate(parab, 0, opt),
    limitBFGS: (opt) => W.limitBFGS(bowl, [0, 0], opt),
    nelderMead: (opt) => W.nelderMead(bowl, [0, 0], opt),
    setpBracket: (opt) => W.setpBracket(parab, 0, opt),
    sdm: seeded('sdm', {}),
    omlSA: seeded('omlSA', { Nl: 30 }),
    omlTA: seeded('omlTA', { Nl: 30 }),
    omlDE: seeded('omlDE', { Ng: 3, Np: 6 }),
    omlRGA: seeded('omlRGA', { Ng: 3, Np: 6 }),
    omlHS: seeded('omlHS', { Ni: 5 }),
    omlPSO: seeded('omlPSO', { Nl: 3, Np: 6 }),
    omlACO: seeded('omlACO', { Nl: 3, Na: 6 }),
}
let adapters = { _adapterSA, _adapterTA, _adapterHS, _adapterACO }

//quiet, 執行期間收集 console.warn 與 console.log 之輸出
let quiet = async (fn) => {
    let outs = []
    let w = console.warn
    let l = console.log
    console.warn = (...a) => outs.push(a)
    console.log = (...a) => outs.push(a)
    let r = null
    try {
        r = await fn()
    }
    finally {
        console.warn = w
        console.log = l
    }
    return { r, outs }
}


describe('opt.debug: keys that are not declared', function() {

    beforeEach(function() {
        getOptReader.resetWarned()
    })
    after(function() {
        getOptReader.resetWarned()
    })

    it('the table covers every exported function', function() {
        assert.deepEqual(Object.keys(fns).sort(), Object.keys(W).sort())
    })

    for (let [name, run] of Object.entries(fns)) {
        it(`${name}: reported once by name, the result is unchanged`, async function() {
            let ref = await run({})
            let logs = []
            let funLog = (...a) => logs.push(a)
            let { r, outs } = await quiet(async () => {
                let a = await run({ debug: true, funLog, maxIteration: 'ZZ-secret' })
                let b = await run({ debug: true, funLog, maxIteration: 7 }) //同一鍵不再提示
                return [a, b]
            })
            assert.deepEqual(r, [ref, ref])
            assert.deepEqual(outs, [])
            assert.equal(logs.length, 1)
            assert.equal(logs[0][0], '[w-optimization] invalid opt.maxIteration: unknown option, ignored')
            assert.deepEqual([logs[0][1].reason, logs[0][1].key], ['unknown', 'maxIteration'])
            assert.ok(!JSON.stringify(logs).includes('ZZ-secret'))
        })

        it(`${name}: no output unless opt.debug is exactly true`, async function() {
            let ref = await run({})
            let logs = []
            for (let debug of [undefined, false, null, 1, 'true', {}]) {
                let { r, outs } = await quiet(() => run({ debug, funLog: (...a) => logs.push(a), maxIteration: 7 }))
                assert.deepEqual(r, ref)
                assert.deepEqual(outs, [])
            }
            let { outs } = await quiet(() => run({ maxIteration: 7 }))
            assert.deepEqual([outs, logs], [[], []])
        })
    }

    for (let [name, make] of Object.entries(adapters)) {
        it(`${name}: reported once by name`, async function() {
            let logs = []
            let { outs } = await quiet(() => {
                make(schema, { debug: true, funLog: (...a) => logs.push(a), modeOutLimit: 'Limit' })
                make(schema, { debug: true, funLog: (...a) => logs.push(a), ModeOutLimit: 'Limit' })
                make(schema, { modeOutLimi: 'Limit' })
            })
            assert.deepEqual(outs, [])
            //_adapterACO 沒有 ModeOutLimit, 給了即為未宣告之鍵
            let want = name === '_adapterACO' ? ['modeOutLimit', 'ModeOutLimit'] : ['modeOutLimit']
            assert.deepEqual(logs.map((v) => v[1].key), want)
        })
    }

    it('console.warn is used when opt.funLog is absent or is not a function', async function() {
        let { outs } = await quiet(() => {
            fns.binarySearch({ debug: true, aaa: 1 })
            fns.binarySearch({ debug: true, funLog: 5, bbb: 1 })
        })
        assert.deepEqual(outs.map((v) => v[0]), ['aaa', 'bbb'].map((k) => `[w-optimization] invalid opt.${k}: unknown option, ignored`))
    })

    //spec: 內部互相呼叫時傳入之鍵不得被提示
    let methods = ['None', 'Neighbor', 'TA', 'SA', 'OneGold', 'Gold', 'NelderMead']
    for (let name of ['omlDE', 'omlRGA', 'omlHS', 'omlPSO', 'omlACO']) {
        it(`${name}: the calls to the local search report nothing`, async function() {
            for (let LocalSearchMethod of methods) {
                let ref = await fns[name]({ LocalSearchMethod })
                let logs = []
                let { r, outs } = await quiet(() => fns[name]({ LocalSearchMethod, debug: true, funLog: (...a) => logs.push(a) }))
                assert.deepEqual([outs, logs], [[], []], LocalSearchMethod)
                assert.deepEqual(r, ref)
            }
        })
    }

    it('all declared keys of omlSA, omlTA and sdm, and opt passed on by goldenSectionLiberate, report nothing', async function() {
        let logs = []
        let on = { debug: true, funLog: (...a) => logs.push(a) }
        let s = { ps: dps.map((d) => ({ ind: 2, value: d.values[2] })), fitness: 5 }
        let cb = () => undefined
        let calcFitness = (v) => ({ ps: v.ps, fitness: fitOf(v.ps.map((p) => p.value)) })
        let { outs } = await quiet(async () => {
            await fns.omlSA({ ...on, NContiguous: 9, NCore: 99, ModeOutLimit: 'Limit', saInitialTemperature: 1, saAlpha: 0.9, UseHists: true, funGetBetter: cb, funEndLoop: cb, calcFitness, initSolution: s })
            await fns.omlTA({ ...on, NContiguous: 9, NCore: 99, ModeOutLimit: 'Limit', taThresholdType: 'Geometric Series', taThresholdInitial: 1, UseHists: true, funGetBetter: cb, funEndLoop: cb, calcFitness, initSolution: s })
            await fns.sdm({ ...on, sdmMode: 'Gold', ModeOutLimit: 'Limit', calcFitness, initSolution: s })
            await fns.goldenSectionLiberate({ ...on, min: 0, max: 9 })
            await fns.setpBracket({ ...on, min: 0, max: 9 })
        })
        assert.deepEqual([outs, logs], [[], []])
    })

})


describe('opt.random read with strictFun', function() {

    //spec(R-PARAM-12): 給了而非函數即拒絕; 未給(undefined、null)取預設
    it('messages and defaults', function() {
        let decl = { n: [kPint, 3], random: [kFun, undefined] }
        let f = () => 0.5
        assert.deepEqual(parseOpt({ random: f }, decl), { err: '', o: { n: 3, random: f } })
        for (let v of [undefined, null]) {
            assert.deepEqual(parseOpt({ random: v }, decl), { err: '', o: { n: 3, random: undefined } })
        }
        for (let v of ['abc', 0, 1, true, false, {}, [], '', NaN]) {
            assert.deepEqual(parseOpt({ random: v }, decl), { err: 'invalid opt.random: must be a function', o: null })
        }
        for (let v of [[], 'x', 5, () => 1, new Map()]) {
            assert.deepEqual(parseOpt(v, decl), { err: 'invalid opt: must be a readable object', o: null })
        }
    })

})
