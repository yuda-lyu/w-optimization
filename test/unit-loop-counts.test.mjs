import assert from 'assert/strict'
import limitBFGS from '../src/limitBFGS.mjs'
import nelderMead from '../src/nelderMead.mjs'
import cobyla from '../src/cobyla.mjs'
import goldenSection from '../src/goldenSection.mjs'
import binarySearch from '../src/binarySearch.mjs'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import { mulberry32, makeDps } from './tools/randomKit.mjs'


//各函數之迭代上限與實際執行之輪數(規則帳本 R-LOOP-01; 數字與 JSDoc、README 所寫者相同)


let common = { NContiguous: 1000, UseRepeat: false, UseImmigration: false, LocalSearchMethod: 'None' }

//[名稱, 函數, 上限之鍵, 其他選項, 上限為 N 時之輪數, 停止序號之鍵, 上限為 N 時之停止序號, 有無 funEndLoop]
let table = [
    ['omlSA', omlSA, 'Nl', { NContiguous: 1000 }, (N) => N + 1, 'stopNl', true],
    ['omlTA', omlTA, 'Nl', { NContiguous: 1000 }, (N) => N, 'stopNl', true],
    ['omlDE', omlDE, 'Ng', { ...common, Np: 6 }, (N) => N + 1, 'stopNg', false],
    ['omlRGA', omlRGA, 'Ng', { ...common, Np: 6 }, (N) => N + 1, 'stopNg', false],
    ['omlHS', omlHS, 'Ni', { ...common, Ns: 6 }, (N) => N + 1, 'stopNi', false],
    ['omlPSO', omlPSO, 'Nl', { ...common, Np: 6 }, (N) => N + 1, 'stopNl', true],
    ['omlACO', omlACO, 'Nl', { ...common, Na: 6 }, (N) => N + 1, 'stopNl', true],
]


for (let [name, fn, key, opt, rounds, stopKey, hasEnd] of table) {

    describe(`${name}: rounds run for opt.${key}`, function() {

        for (let N of [1, 4]) {

            //spec(JSDoc): 輪數、停止序號、各回呼之次數; hists 另含初始解一筆
            it(`opt.${key} = ${N}: ${rounds(N)} rounds, ${stopKey} = ${N}`, async function() {
                let end = []
                let before = 0
                let after = 0
                let r = await fn(makeDps([9, 7]), () => 5, {
                    ...opt,
                    [key]: N,
                    random: mulberry32(1),
                    funEndLoop: (s, best, i) => {
                        end.push([Array.isArray(s), best.fitness, i])
                    },
                    funGenerationBefore: () => {
                        before++
                    },
                    funGenerationAfter: () => {
                        after++
                    },
                })
                assert.equal(r.hists.length - 1, rounds(N))
                assert.equal(r[stopKey], N)
                assert.equal(r.stopMode, `stop by ${key}[${N}]`)

                //演化類另有 stopIteration 與每代之前後回呼
                if (stopKey in r && name !== 'omlSA' && name !== 'omlTA') {
                    assert.equal(r.stopIteration, N)
                    assert.equal(before, rounds(N))
                    assert.equal(after, rounds(N))
                }

                //funEndLoop: 停止之那一輪不呼叫(omlTA 於下一輪之開頭才停, 故各輪皆呼叫); 首引數於粒子群與蟻群為整個族群之陣列, 於 SA 與 TA 為現解
                if (hasEnd) {
                    let n = N
                    assert.deepEqual(end, Array.from({ length: n }, (_, i) => [name === 'omlPSO' || name === 'omlACO', 5, i]))
                }
                else {
                    assert.deepEqual(end, [])
                }
            })
        }

    })

}


describe('funEndLoop is not called in the round that stops the search', function() {

    //spec(README): 因 NContiguous 或 NCore 停止之那一輪不呼叫, 4 個有此回呼之函數皆同
    for (let [name, fn, key, opt] of table.filter((v) => v[7])) {
        for (let [why, o, stop] of [
            ['NContiguous', { NContiguous: 3 }, 'stop by iContinue['],
            ['NCore', { NCore: 20 }, 'stop by iExecute['],
        ]) {
            it(`${name}: stopped by opt.${why}`, async function() {
                let end = []
                let r = await fn(makeDps([9, 7]), () => 5, { ...opt, [key]: 1000, ...o, random: mulberry32(1), funEndLoop: (s, best, i) => end.push(i) })
                assert.ok(r.stopMode.startsWith(stop), r.stopMode)
                let rounds = r.hists.length - 1
                assert.ok(rounds > 1)
                assert.deepEqual(end, Array.from({ length: rounds - 1 }, (_, i) => i))
            })
        }
    }

})


describe('rounds run for opt.maxIterations', function() {

    //spec(JSDoc): goldenSection 至多縮減區間 maxIterations - 1 次, 屆時仍未收斂即回 null; 縮減前固定評估 4 點
    it('goldenSection: at most maxIterations - 1 reductions, null when the limit is reached', async function() {
        for (let m of [1, 2, 10]) {
            let n = 0
            assert.equal(await goldenSection((x) => {
                n++
                return (x - 3) ** 2
            }, -10, 10, { maxIterations: m }), null)
            assert.equal(n, 4 + m - 1)
        }
        //收斂於上限之前者回結果
        assert.equal((await goldenSection((x) => (x - 3) ** 2, -10, 10)).count, 49)
    })

    //spec(JSDoc): binarySearch 至多檢查 maxIterations 輪, 其後回 null
    it('binarySearch: at most maxIterations checks, then null', function() {
        //固定評估 3 點(兩端與中點); 每輪先檢查, 未收斂者多評估 1 點後再檢查, 故檢查 m 輪共評估 3 + m - 1 點
        let calls = (m, opt = {}) => {
            let n = 0
            let r = binarySearch((x) => {
                n++
                return (x - 3) ** 2
            }, -10, 17, { maxIterations: m, ...opt })
            return { r, n }
        }
        assert.deepEqual(calls(1), { r: null, n: 3 })
        assert.deepEqual(calls(3), { r: null, n: 5 })
        //收斂於第 m 輪檢查者回結果, 少一輪即為 null
        let m = calls(100).n - 2
        assert.ok(m > 30 && m <= 45, `checks ${m}`)
        assert.ok(Math.abs(calls(m).r.x - 3) < 1e-7)
        assert.deepEqual(calls(m - 1), { r: null, n: m + 1 })
        //初始寬度即不大於 opt.delta 者第 1 輪即收斂, 回三點之最低者
        assert.deepEqual(calls(1, { delta: 27 }), { r: { y: 0.25, x: 3.5 }, n: 3 })
    })

    //spec(JSDoc): limitBFGS 至多做 maxIterations + 2 次方向搜尋, 其後 reject. 一維時每次梯度計算依序評估 x + delta 與 x - delta, 以相鄰兩次之差恰為 2 * delta 計數; 起點另有一次. 最小值處為兩側斜率不等之折點, 梯度不會趨近 0
    it('limitBFGS: up to maxIterations + 2 line searches, then rejects', async function() {
        let delta = 1 / 1024
        for (let m of [1, 3, 6]) {
            let xs = []
            await assert.rejects(() => limitBFGS((p) => {
                xs.push(p[0])
                return p[0] < 0.3 ? 2 * (0.3 - p[0]) : p[0] - 0.3
            }, [5], { maxIterations: m, delta }).catch((err) => {
                throw new Error(String(err))
            }), new RegExp(`iterator > maxIterations\\[${m}\\]`))
            let grads = xs.filter((x, i) => i + 1 < xs.length && Math.abs(x - xs[i + 1] - 2 * delta) < 1e-12).length
            assert.equal(grads - 1, m + 2, `maxIterations ${m}`)
        }
    })

    //spec(JSDoc): nelderMead 至多 maxIterations 輪, 達上限時回當時之最佳點, 不 reject
    it('nelderMead: resolves with the best point so far when the limit is reached', async function() {
        let f = (p) => (p[0] - 3) ** 2
        let a = await nelderMead(f, [100], { maxIterations: 1 })
        let b = await nelderMead(f, [100], { maxIterations: 2 })
        assert.ok(a.count < b.count && b.y <= a.y && a.y < f([100]), JSON.stringify([a, b]))
    })

    //spec(JSDoc): cobyla 之 maxIterations 為評估次數之上限, 達到即 reject
    it('cobyla: maxIterations is the number of evaluations, then rejects', async function() {
        for (let m of [1, 7]) {
            let n = 0
            await assert.rejects(() => cobyla((p) => {
                n++
                return (p[0] - 3) ** 2
            }, [100], { maxIterations: m }).catch((err) => {
                throw new Error(String(err))
            }), /maxIterations error/)
            assert.equal(n, m)
        }
    })

})
