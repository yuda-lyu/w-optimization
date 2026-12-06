import assert from 'assert'
import _localSearch from '../src/_localSearch.mjs'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//局部搜尋(SA、TA)之下層參數由現解 fitness 推得(src/_localSearch.mjs 之 _fitnessScale): fitness 之 5%, 至少為 1;
//fitness 為 +-Infinity(不可行點之懲罰值, 規則帳本 R-PARAM 之 kFit 允許)時無從推得量級, 取中性預設 1, 不得把 Infinity 交給下層而使整次最佳化 reject
//(缺陷: 舊式 Math.max(fitness * 0.05, 1) 於 fitness 為 +Infinity 時得 Infinity, omlSA 之 saInitialTemperature、omlTA 之 taThresholdInitial 為有效數字, 整次 reject `invalid opt.saInitialTemperature: must be a valid number`)


let vals = Array.from({ length: 11 }, (_, i) => i)
let dps2 = [{ values: vals, n: 11 }, { values: vals, n: 11 }]

//距 (3, 6) 之加權平方和(兩軸之鄰點差異大小不同, 使不同尺度之接受判定有差別)
let quad = (vs) => (vs[0] - 3) ** 2 + 0.2 * (vs[1] - 6) ** 2

//記錄各次適應函數之輸入(視為 SA、TA 所走之軌跡)
function tracer(f) {
    let seen = []
    let fn = (vs) => {
        seen.push(vs.join(','))
        return f(vs)
    }
    return { fn, seen }
}

//現解之起點: (9, 0) 距最佳點遠(SA 之接受判定於此對尺度敏感), (3, 6) 即最佳點(其鄰點皆為惡化, TA 之門檻於此決定接受與否), (5, 5) 居中;
//可用值即 0..10(索引等於值)
const STARTS = [[9, 0], [3, 6], [5, 5]]
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8]

function curBest(fitness, st) {
    return { ps: [{ ind: st[0], value: st[0] }, { ind: st[1], value: st[1] }], fitness }
}

//以 _localSearch 跑一次
async function viaLocalSearch(method, fitness, seed, st) {
    let t = tracer(quad)
    let r = await _localSearch(method, curBest(fitness, st), dps2, t.fn, undefined, 'Mapping', { random: mulberry32(seed) })
    return { r, seen: t.seen }
}

//直接呼叫下層, 明定溫度或門檻(規則: _localSearch 之其餘選項不變)
async function viaDirect(method, scale, fitness, seed, st) {
    let t = tracer(quad)
    let fn = method === 'SA' ? omlSA : omlTA
    let opt = {
        initSolution: curBest(fitness, st),
        ModeOutLimit: 'Mapping',
        Nl: 1000,
        NContiguous: 5,
        UseHists: false,
        random: mulberry32(seed),
    }
    if (method === 'SA') {
        opt.saInitialTemperature = scale
        opt.saAlpha = 0.9
    }
    else {
        opt.taThresholdType = 'Geometric Series'
        opt.taThresholdInitial = scale
    }
    let r = await fn(dps2, t.fn, opt)
    return { r: r.bestSolution, seen: t.seen } //_localSearch 回傳下層結果之 bestSolution
}


describe('_localSearch SA/TA: scale derived from the fitness of the current solution', function() {

    //spec(帳本 R-PARAM kFit、dspec §3.2 領域特例由套件宣告): fitness 為 +-Infinity(懲罰值)時改用中性預設 1, 局部搜尋照常執行
    for (let method of ['SA', 'TA']) {

        it(`${method}: a current solution of +-Infinity (penalty value) does not reject; the scale is the neutral default 1`, async function() {
            for (let fitness of [Infinity, -Infinity]) {
                for (let st of STARTS) {
                    for (let seed of SEEDS) {
                        let a = await viaLocalSearch(method, fitness, seed, st)
                        let b = await viaDirect(method, 1, fitness, seed, st)
                        assert.deepStrictEqual(a, b, `fitness=${fitness}, start=${st}, seed=${seed}: should equal the run with scale 1`)
                        assert.ok(a.seen.length > 0, 'the search should have evaluated points')
                    }
                }
            }
        })

        //spec(有效輸入之結果不變): 有限之 fitness 仍為改前之式 Math.max(fitness * 0.05, 1)(含數字字串, 其下限為 1);
        //預期尺度以改前之式於測試內計算(不以字面值代替, 免與雙精度捨入差 1 ulp), 並斷言其逐位等於 Math.max(Number(fitness) * 0.05, 1)
        it(`${method}: a finite fitness gives max(fitness * 0.05, 1) as before (number strings included)`, async function() {
            for (let fitness of [100, 1000, 200, '200', 10, 0, -50, 1e300, ' 333.3 ', '1e3', 21, 19.999]) {
                let scale = Math.max(fitness * 0.05, 1) //改前之式(字串經 * 轉為數字)
                for (let st of STARTS) {
                    for (let seed of SEEDS) {
                        let a = await viaLocalSearch(method, fitness, seed, st)
                        let b = await viaDirect(method, scale, fitness, seed, st)
                        assert.deepStrictEqual(a, b, `fitness=${JSON.stringify(fitness)}, start=${st}, seed=${seed}: should equal the run with scale ${scale}`)
                    }
                }
            }
        })

        //前提(合成資料之鑑別力, skill test §6.2): 於上列之起點與種子中, 尺度 1、5、10、50 之軌跡至少有 3 種;
        //且下限 1 與 0、0.5、2 各至少有一組(起點, 種子)之軌跡不同, 否則上列比對分不出下限取錯(如把下限 1 改為 2 或 0)
        it(`${method}: premise: the scales 1, 5, 10, 50 give at least 3 different trajectories, and the floor 1 differs from 0, 0.5 and 2`, async function() {
            let trace = new Set()
            for (let scale of [1, 5, 10, 50]) {
                trace.add((await viaDirect(method, scale, 100, 1, STARTS[0])).seen.join('|'))
            }
            assert.ok(trace.size >= 3, `only ${trace.size} different trajectories; change the seed or the problem`)
            for (let other of [0, 0.5, 2]) {
                let differs = false
                for (let st of STARTS) {
                    for (let seed of SEEDS) {
                        let a = (await viaDirect(method, 1, 10, seed, st)).seen.join('|')
                        let b = (await viaDirect(method, other, 10, seed, st)).seen.join('|')
                        if (a !== b) {
                            differs = true
                        }
                    }
                }
                assert.ok(differs, `scale 1 and scale ${other} give the same trajectory for every start and seed; change the problem`)
            }
        })

    }

})


describe('omlDE/omlRGA/omlHS/omlPSO/omlACO with LocalSearchMethod SA/TA: penalty value Infinity of the fitness function', function() {

    let algos = [
        ['omlDE', omlDE, { Ng: 12, Np: 10 }, 60],
        ['omlRGA', omlRGA, { Ng: 12, Np: 10 }, 60],
        ['omlHS', omlHS, { Ni: 40, Ns: 10 }, 25], //局部搜尋每 Ns 次即興執行一次, 第一次在第 20 次評估之後, 故前 25 次評估皆不可行才使第一次局部搜尋之現解為 Infinity
        ['omlPSO', omlPSO, { Nl: 12, Np: 10 }, 60],
        ['omlACO', omlACO, { Nl: 12, Na: 10 }, 60],
    ]
    let dpsB = [
        { values: Array.from({ length: 21 }, (_, i) => -10 + i), n: 21 },
        { values: Array.from({ length: 21 }, (_, i) => -10 + i), n: 21 },
    ]

    for (let [name, fn, o0, M] of algos) {
        for (let method of ['SA', 'TA']) {

            //spec(使用端以 Infinity 作為不可行點之懲罰值): 前 M 次評估皆不可行(Infinity), 現解之 fitness 為 Infinity 時局部搜尋不得使整次最佳化 reject;
            //其後找到可行點, 最佳解為所有評估值中之最小者, 懲罰值之點不被選為最佳
            it(`${name} + ${method}: resolves; the best solution is the minimum of all evaluations and is not a penalty point`, async function() {
                let calls = 0
                let seen = []
                let f = (vs) => {
                    calls++
                    let y = calls <= M ? Infinity : (vs[0] - 7) ** 2 + (vs[1] - 8) ** 2
                    seen.push(y)
                    return y
                }
                let r = await fn(dpsB, f, { ...o0, LocalSearchMethod: method, random: mulberry32(11), UseHists: false })
                assert.ok(calls > M, 'premise: the feasible phase should have been reached')
                let best = r.bestSolution
                assert.ok(Number.isFinite(best.fitness), 'the best solution should not be a penalty point')
                assert.strictEqual(best.fitness, Math.min(...seen), 'the best solution should be the minimum of all evaluations')
                assert.strictEqual(best.fitness, (best.ps[0].value - 7) ** 2 + (best.ps[1].value - 8) ** 2, 'the fitness should belong to the point')
            })

        }
    }

    //全部不可行: 不 reject, 結果之 fitness 為 Infinity(沒有可行點可選)
    for (let method of ['SA', 'TA']) {
        it(`omlDE + ${method}: a fitness function that is Infinity everywhere resolves with an Infinity best (no feasible point exists)`, async function() {
            let r = await omlDE(dpsB, () => Infinity, { Ng: 6, Np: 8, LocalSearchMethod: method, random: mulberry32(5), UseHists: false })
            assert.strictEqual(r.bestSolution.fitness, Infinity)
            assert.ok(r.stopExecutions > 0)
        })
    }

})
