import assert from 'assert/strict'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import { mulberry32, makeDps } from './tools/randomKit.mjs'


//規則帳本 rulebook_search.md 之 R-CALLBACK-01: 各回呼可為非同步, 等待其完成才繼續; 其拒絕即整次求解之拒絕


let pop = { UseImmigration: false, LocalSearchMethod: 'None', NContiguous: 1000 }
let gen = ['funGenerationBefore', 'funGenerationAfter']

//[名稱, 函數, 選項, 所收之回呼]
let table = [
    ['omlSA', omlSA, { Nl: 12, NContiguous: 1000 }, ['funGetBetter', 'funEndLoop']],
    ['omlTA', omlTA, { Nl: 12, NContiguous: 1000 }, ['funGetBetter', 'funEndLoop']],
    ['omlDE', omlDE, { ...pop, Ng: 4, Np: 5 }, ['funGetBetter', ...gen]],
    ['omlRGA', omlRGA, { ...pop, Ng: 4, Np: 5 }, ['funGetBetter', ...gen]],
    ['omlHS', omlHS, { ...pop, Ni: 12, Ns: 5 }, ['funGetBetter', ...gen]],
    ['omlPSO', omlPSO, { ...pop, Nl: 4, Np: 5 }, ['funGetBetter', 'funEndLoop', ...gen]],
    ['omlACO', omlACO, { ...pop, Nl: 4, Na: 5 }, ['funGetBetter', 'funEndLoop', ...gen]],
]

let tick = () => new Promise((resolve) => setImmediate(resolve))

//decreasing, 每次評估皆更低之適應函數, 使每輪皆有更優解
let decreasing = (onCall = () => {}) => {
    let n = 0
    return () => {
        onCall()
        return 1000 - (n++)
    }
}


for (let [name, fn, opt, keys] of table) {

    describe(`${name}: the callbacks may be asynchronous`, function() {

        for (let key of keys) {

            //spec(R-CALLBACK-01): 回呼完成之前不評估任何點、不呼叫下一個回呼; 求解完成時全部回呼皆已完成
            it(`${key} is awaited before anything else runs`, async function() {
                let log = []
                await fn(makeDps([9, 7]), decreasing(() => log.push('fit')), {
                    ...opt,
                    random: mulberry32(4),
                    [key]: async () => {
                        log.push('start')
                        await tick()
                        await tick()
                        log.push('end')
                    },
                })
                let starts = log.map((v, i) => (v === 'start' ? i : -1)).filter((i) => i >= 0)
                assert.ok(starts.length >= 2, 'the callback is called more than once')
                starts.forEach((i) => assert.equal(log[i + 1], 'end'))
                assert.equal(log.filter((v) => v === 'end').length, starts.length)
            })

            //spec(R-CALLBACK-01): 拒絕之原因原樣成為整次求解之拒絕, 其後不再評估
            it(`a rejection of ${key} rejects the whole call with the same reason`, async function() {
                let reason = { from: key }
                let nAt = -1
                let n = 0
                await assert.rejects(fn(makeDps([9, 7]), decreasing(() => n++), {
                    ...opt,
                    random: mulberry32(4),
                    [key]: async () => {
                        nAt = n
                        await tick()
                        throw reason
                    },
                }), (err) => err === reason)
                assert.ok(nAt >= 1)
                await tick()
                assert.equal(n, nAt)
            })

        }

        //spec(R-CALLBACK-01): 等待回呼不改變結果
        it('synchronous and asynchronous callbacks give the same result', async function() {
            let run = (f) => fn(makeDps([9, 7]), decreasing(), { ...opt, random: mulberry32(4), ...Object.fromEntries(keys.map((k) => [k, f])) })
            let a = await run(() => {})
            assert.deepEqual(await run(async () => {
                await tick()
            }), a)
            assert.deepEqual(await fn(makeDps([9, 7]), decreasing(), { ...opt, random: mulberry32(4) }), a)
        })

    })

}


describe('funGetBetter receives the loop index', function() {

    //spec(JSDoc): funGetBetter 傳入(最佳解, 迴圈序號); 每次評估皆更低者每輪皆呼叫, omlACO 於強制探索之後再呼叫一次
    let last = { omlSA: 12, omlTA: 11, omlDE: 4, omlRGA: 4, omlHS: 12, omlPSO: 4, omlACO: 4 }
    for (let [name, fn, opt] of table) {
        it(`${name}: once per loop with its index${name === 'omlACO' ? ', twice when forced exploration finds a better one' : ''}`, async function() {
            let is = []
            await fn(makeDps([9, 7]), decreasing(), { ...opt, random: mulberry32(4), funGetBetter: (s, i) => is.push(i) })
            let times = name === 'omlACO' ? 2 : 1
            assert.deepEqual(is, Array.from({ length: (last[name] + 1) * times }, (_, k) => Math.floor(k / times)))
        })
    }

    it('omlACO: once per loop when forced exploration is off', async function() {
        let is = []
        await omlACO(makeDps([9, 7]), decreasing(), { ...pop, Nl: 4, Na: 5, UseForcedExplore: false, random: mulberry32(4), funGetBetter: (s, i) => is.push(i) })
        assert.deepEqual(is, [0, 1, 2, 3, 4])
    })

})


describe('funEndLoop receives the best solution of the same loop', function() {

    //spec(README): funEndLoop(current, best, loopIndex) 之 best 已含該輪(含再搜尋與強制探索)所得之較佳者
    for (let [name, fn, opt] of table.filter((v) => v[3].includes('funEndLoop'))) {
        it(`${name}: best is the lowest of everything evaluated so far`, async function() {
            for (let seed = 1; seed <= 100; seed++) {
                let low = Infinity
                let ends = []
                let rand = mulberry32(seed)
                let r = await fn(makeDps([11, 9]), () => {
                    let y = rand() * 100
                    low = Math.min(low, y)
                    return y
                }, {
                    ...opt,
                    NContiguous: 2,
                    NRepeat: 3,
                    random: mulberry32(seed + 1),
                    funEndLoop: (s, best, i) => ends.push([best.fitness, low, i]),
                })
                ends.forEach(([best, lowest, i]) => assert.equal(best, lowest, `seed ${seed} loop ${i}`))
                assert.equal(r.bestSolution.fitness, low, `seed ${seed}`)
            }
        })
    }

    //對照: 上列之題確有於再搜尋或強制探索才得到更優解者, 否則不能分辨是否為同一輪
    for (let [name, fn, opt] of table.filter((v) => v[0] === 'omlPSO' || v[0] === 'omlACO')) {
        it(`${name}: a better solution found by the restart is given to funEndLoop in the same loop`, async function() {
            let found = 0
            for (let seed = 1; seed <= 100; seed++) {
                let rand = mulberry32(seed)
                let ends = []
                let r = await fn(makeDps([11, 9]), () => rand() * 100, {
                    ...opt, NContiguous: 2, NRepeat: 3, random: mulberry32(seed + 1), funEndLoop: (s, best, i) => ends.push([best.fitness, i]),
                })
                //hists 為再搜尋與強制探索之前之最佳者, 較 funEndLoop 所得者高即表示該輪之後段才得到
                ends.forEach(([best, i]) => {
                    if (best < Math.min(...r.hists.slice(0, i + 2).map((s) => s.fitness))) {
                        found++
                    }
                })
            }
            assert.ok(found > 0)
        })
    }

})
