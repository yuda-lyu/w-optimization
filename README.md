# w-optimization
A tool for optimization algorithm.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-optimization.svg?style=flat)](https://npmjs.org/package/w-optimization) 
[![license](https://img.shields.io/npm/l/w-optimization.svg?style=flat)](https://npmjs.org/package/w-optimization) 
[![npm download](https://img.shields.io/npm/dt/w-optimization.svg)](https://npmjs.org/package/w-optimization) 
[![npm download](https://img.shields.io/npm/dm/w-optimization.svg)](https://npmjs.org/package/w-optimization) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-optimization.svg)](https://www.jsdelivr.com/package/npm/w-optimization)

## 定位
數值最佳化與搜尋演算法之工具集

## 何時用 / 不適用
- 適用:自訂函數求最小值:多維用 `nelderMead`、`cobyla`、`limitBFGS`,一維用 `binarySearch`(同步函數、給定範圍內單谷)、`goldenSection` 系列;求最大值請自行取負
- 適用:以自訂誤差函數做參數擬合
- 適用:離散設計變數之最佳化(`sdm`、`omlSA`、`omlTA`、`omlDE`、`omlRGA`、`omlHS`、`omlPSO`、`omlACO`,可給 `opt.random` 重現結果)
- 適用:陣列二分搜尋(`arrBinarySearch`、`arrBinarySearchClosest`;給 `sorted: true` 者陣列須已為升冪)
- 不適用:不可微之函數(絕對值之和、有折點者)用 `limitBFGS`,請改用 `nelderMead`
- 不適用:帶限制條件之最佳化(公開之 `cobyla` 未開放限制式)
- 不適用:線性、多項式、冪次等迴歸,請用 `w-statistic`

## API 一覽
<!-- wpt:api:start -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| WOptimization.arrBinarySearch | arr, x, [opt], [opt.sorted], [opt.debug], [opt.funLog] | 陣列二分搜尋法 |
| WOptimization.arrBinarySearchClosest | arr, x, [opt], [opt.sorted], [opt.debug], [opt.funLog] | 陣列二分搜尋法，求最接近值 |
| WOptimization.binarySearch | fun, xMin, xMax, [opt], [opt.delta], [opt.maxIterations], [opt.debug], [opt.funLog] | 單谷函數之區間縮小搜尋法 |
| WOptimization.cobyla | fun, params, [opt], [opt.maxIterations], [opt.rhobeg], [opt.rhoend], [opt.debug], [opt.funLog] | Michael J. D. Powell之Cobyla求解器 |
| WOptimization.goldenSection | fun, xL, xU, [opt], [opt.minTolerance], [opt.maxIterations], [opt.debug], [opt.funLog] | 黃金比例搜尋法(1維)，求解最小值所在 |
| WOptimization.goldenSectionLiberate | fun, x, [opt], [opt.min], [opt.max], [opt.delta], [opt.dxR], [opt.minTolerance], [opt.maxIterations], [opt.debug], [opt.funLog] | 黃金比例搜尋法(1維)，求解最小值所在 |
| WOptimization.limitBFGS | fun, params, [opt], [opt.maxIterations], [opt.minTolerance], [opt.delta], [opt.debug], [opt.funLog] | L-BFGS法 |
| WOptimization.nelderMead | fun, params, [opt], [opt.maxIterations], [opt.nonZeroDelta], [opt.delta], [opt.minErrorDelta], [opt.minTolerance], [opt.rho], [opt.chi], [opt.psi], [opt.sigma], [opt.debug], [opt.funLog] | 下山單純形法 |
| WOptimization.setpBracket | fun, x, [opt], [opt.delta], [opt.dxR], [opt.min], [opt.max], [opt.debug], [opt.funLog] | 步階搜尋法(1維)，求解最小值所在起訖範圍 |
| WOptimization.sdm | dps, funFit, [opt], [opt.sdmMode], [opt.ModeOutLimit], [opt.calcFitness], [opt.initSolution], [opt.random], [opt.debug], [opt.funLog] | 最陡下降法(Steepest Descent Method) |
| WOptimization.omlSA | dps, funFit, [opt], [opt.Nl], [opt.NContiguous], [opt.NCore], [opt.ModeOutLimit], [opt.saInitialTemperature], [opt.saAlpha], [opt.UseHists], [opt.funGetBetter], [opt.funEndLoop], [opt.calcFitness], [opt.initSolution], [opt.random], [opt.debug], [opt.funLog] | 模擬退火(Simulated Annealing) |
| WOptimization.omlTA | dps, funFit, [opt], [opt.Nl], [opt.NContiguous], [opt.NCore], [opt.ModeOutLimit], [opt.taThresholdType], [opt.taThresholdInitial], [opt.UseHists], [opt.funGetBetter], [opt.funEndLoop], [opt.calcFitness], [opt.initSolution], [opt.random], [opt.debug], [opt.funLog] | 門檻接受法(Threshold Accepting，SA之確定性變體) |
| WOptimization.omlDE | dps, funFit, [opt], [opt.Ng], [opt.Np], [opt.NContiguous], [opt.NRepeat], [opt.NCore], [opt.ModeOutLimit], [opt.UseRepeat], [opt.UseImmigration], [opt.LocalSearchMethod], [opt.funGetBetter], [opt.funGenerationBefore], [opt.funGenerationAfter], [opt.deCrossoverFactorStart], [opt.deCrossoverFactorEnd], [opt.deCrossoverFactorDynamic], [opt.deFStart], [opt.deFEnd], [opt.deFDynamic], [opt.deLandaStart], [opt.deLandaEnd], [opt.deLandaDynamic], [opt.deMutation], [opt.random], [opt.debug], [opt.funLog] | 差分演化法(Differential Evolution) |
| WOptimization.omlRGA | dps, funFit, [opt], [opt.Ng], [opt.Np], [opt.NContiguous], [opt.NRepeat], [opt.NCore], [opt.ModeOutLimit], [opt.UseRepeat], [opt.UseImmigration], [opt.LocalSearchMethod], [opt.funGetBetter], [opt.funGenerationBefore], [opt.funGenerationAfter], [opt.rgaMutationRateStart], [opt.rgaMutationRateEnd], [opt.rgaMutationRateDynamic], [opt.rgaSelection], [opt.rgaCrossover], [opt.rgaMutation], [opt.rgaElitism], [opt.random], [opt.debug], [opt.funLog] | 實數編碼基因演算法(Real-coded Genetic Algorithm) |
| WOptimization.omlHS | dps, funFit, [opt], [opt.Ni], [opt.Ns], [opt.NContiguous], [opt.NRepeat], [opt.NCore], [opt.ModeOutLimit], [opt.UseRepeat], [opt.UseImmigration], [opt.LocalSearchMethod], [opt.funGetBetter], [opt.funGenerationBefore], [opt.funGenerationAfter], [opt.hsHMCRStart], [opt.hsHMCREnd], [opt.hsHMCRDynamic], [opt.hsPARStart], [opt.hsPAREnd], [opt.hsPARDynamic], [opt.hsHMC], [opt.hsPA], [opt.random], [opt.debug], [opt.funLog] | 和聲搜尋演算法(Harmony Search) |
| WOptimization.omlPSO | dps, funFit, [opt], [opt.Nl], [opt.Np], [opt.NContiguous], [opt.NRepeat], [opt.NCore], [opt.ModeOutLimit], [opt.UseRepeat], [opt.UseImmigration], [opt.LocalSearchMethod], [opt.funGetBetter], [opt.funEndLoop], [opt.funGenerationBefore], [opt.funGenerationAfter], [opt.psoC1Start], [opt.psoC1End], [opt.psoC1Dynamic], [opt.psoC2Start], [opt.psoC2End], [opt.psoC2Dynamic], [opt.psoBeta], [opt.psoGamma], [opt.psoInertiaMin], [opt.random], [opt.debug], [opt.funLog] | 粒子群最佳化(Particle Swarm Optimization) |
| WOptimization.omlACO | dps, funFit, [opt], [opt.Nl], [opt.Na], [opt.NContiguous], [opt.NRepeat], [opt.NCore], [opt.UseRepeat], [opt.UseImmigration], [opt.LocalSearchMethod], [opt.ModeOutLimit], [opt.UseForcedExplore], [opt.funGetBetter], [opt.funEndLoop], [opt.funGenerationBefore], [opt.funGenerationAfter], [opt.acoExploitationRateStart], [opt.acoExploitationRateEnd], [opt.acoExploitationRateDynamic], [opt.acoAlphaStart], [opt.acoAlphaEnd], [opt.acoAlphaDynamic], [opt.acoRoStart], [opt.acoRoEnd], [opt.acoRoDynamic], [opt.random], [opt.debug], [opt.funLog] | 蟻群最佳化(Ant Colony Optimization) |

<!-- wpt:api:end -->

## Installation

### Using npm(ES6 module):
```alias
npm i w-optimization
```

### Algorithm
`w-optimization`'s algorithm includes the following:
* arrBinarySearch [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.arrBinartSearch.mjs)]
* arrBinarySearchClosest [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.arrBinarySearchClosest.mjs)]
* binarySearch [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.binarySearch.mjs)]
* cobyla [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.cobyla.mjs)], [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.cobyla.mjs)], [[3p](https://github.com/yuda-lyu/w-optimization/blob/master/g3.cobyla.mjs)]
* goldenSection [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.goldenSection.mjs)]
* goldenSectionLiberate [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.goldenSectionLiberate.mjs)]
* limitBFGS [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.limitBFGS.mjs)], [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.limitBFGS.mjs)], [[3p](https://github.com/yuda-lyu/w-optimization/blob/master/g3.limitBFGS.mjs)]
* nelderMead [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.nelderMead.mjs)], [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.nelderMead.mjs)], [[3p](https://github.com/yuda-lyu/w-optimization/blob/master/g3.nelderMead.mjs)]
* omlACO [[4p](https://github.com/yuda-lyu/w-optimization/blob/master/g4.omlACO.mjs)] (random multi-point, see `oml*` below)
* omlDE [[4p](https://github.com/yuda-lyu/w-optimization/blob/master/g4.omlDE.mjs)] (random multi-point, see `oml*` below)
* omlHS [[4p](https://github.com/yuda-lyu/w-optimization/blob/master/g4.omlHS.mjs)] (random multi-point, see `oml*` below)
* omlPSO [[4p](https://github.com/yuda-lyu/w-optimization/blob/master/g4.omlPSO.mjs)] (random multi-point, see `oml*` below)
* omlRGA [[4p](https://github.com/yuda-lyu/w-optimization/blob/master/g4.omlRGA.mjs)] (random multi-point, see `oml*` below)
* omlSA [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.omlSA.mjs)] (random multi-point, see `oml*` below)
* omlTA [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.omlTA.mjs)] (random multi-point, see `oml*` below)
* sdm [[2p](https://github.com/yuda-lyu/w-optimization/blob/master/g2.sdm.mjs)]
* setpBracket [[1p](https://github.com/yuda-lyu/w-optimization/blob/master/g1.setpBracket.mjs)]

### oml* (random multi-point optimization) and the reproducible `opt.random`
`omlPSO`, `omlRGA`, `omlDE`, `omlHS`, `omlACO`, `omlSA` and `omlTA` minimize a function over a discrete space: every design variable is given as the list of its available values, and the search moves on the **indices** of those lists. They are random algorithms, so by default two runs on the same problem follow different paths. Pass `opt.random` to make a run reproducible.

* **Call**: `await omlPSO(dps, funFit, opt)`; the others are called the same way.
* **`dps`** (required): a non-empty array, one element per design variable, each `{ values: [...available values], n: values.length }`. `n` must equal the length of `values`. The search works on the indices and only hands the values to `funFit`, but the default local search `'NelderMead'` needs numeric values (set `LocalSearchMethod` to another method for values of other kinds). A value can be anything, including an object, a class instance or a function, and is never copied: `funFit`, the callbacks and the result receive the very same value as `dps[i].values[ind]`.
* **`funFit`** (required): a function that receives the array of the chosen values (one per design variable, in the order of `dps`) and returns the fitness; the search **minimizes** it. It may return a Promise. A fitness of `NaN`, `Infinity` or `-Infinity` is always the worst value: it is recorded as `Infinity` and the search goes on, so `Infinity` can be returned as the penalty of an infeasible point.
* **Result** (a Promise resolving an object): `bestSolution` (`{ ps: [{ ind, value }, ...], fitness }`, the lowest fitness of all the points that were evaluated), `hists` (the history: the start, then one entry per loop), `stopMode` (why it stopped), `stopNl` / `stopNg` / `stopNi` (the loop count; `omlPSO`, `omlACO`, `omlSA`, `omlTA` use `stopNl`, `omlDE`, `omlRGA` use `stopNg`, `omlHS` uses `stopNi`; the five population algorithms `omlPSO`, `omlACO`, `omlDE`, `omlRGA` and `omlHS` also give the same number as `stopIteration`), `stopExecutions` (the number of fitness evaluations). Invalid input rejects with a string such as `invalid opt.random: must be a function` (see Breaking changes).
* **Common options** (all optional): the loop limit (`Nl`; `Ng` for `omlDE` and `omlRGA`; `Ni` for `omlHS`), the population size (`Np`; `Na` for `omlACO`; `Ns` for `omlHS`), `NContiguous` (stop after that many loops without a better solution), `UseRepeat` and `NRepeat` (restart the population when `NContiguous` is reached, at most `NRepeat` times; `NRepeat` has no effect when `UseRepeat` is `false`), `UseImmigration` (replace duplicated individuals; in `omlHS` this and the local search run once every `Ns` improvisations), `NCore` (limit of `funFit` calls; it is compared only at the end of a loop or generation, so the initial population and a generation in progress, with its local search, are not cut short and `stopExecutions` can be higher than `NCore`), `ModeOutLimit` (`'Mapping'`, `'Limit'` or `'Random'`: how an index that leaves its list is handled; of the local searches only `'Neighbor'`, `'TA'` and `'SA'` use it, and in `omlACO` it has no other use), `LocalSearchMethod` (`'None'`, `'Neighbor'`, `'TA'`, `'SA'`, `'OneGold'`, `'Gold'`, `'NelderMead'`; default `'NelderMead'`), the callbacks `funGetBetter(best, loopIndex)`, `funEndLoop(current, best, loopIndex)` (`omlSA`, `omlTA`, `omlPSO`, `omlACO`; `current` is the current solution for `omlSA` and `omlTA`, and the array of the whole population for `omlPSO` and `omlACO`; it is not called in the loop in which the search stops because `NContiguous`, `NCore` or `Nl` is reached, except that `omlTA` checks `Nl` at the start of the next loop and so calls it in every loop when it stops at `Nl`), `funGenerationBefore({ params })` (the five population algorithms; it may return `{ params: { ...keys to override } }`, and the override is used in that generation only) and `funGenerationAfter({ params, childrenBestFitness })`, and the operator options of each algorithm. Every callback may return a Promise: the search waits for it before it goes on, and a callback that throws or rejects makes the whole call reject with the same reason. An override of `deMutation` (`omlDE`), `rgaCrossover` (`omlRGA`) or `hsHMC` (`omlHS`) that needs a larger population than `Np` / `Ns` rejects with the message of the check at the entry. The time of one generation grows with the square of `Np` in `omlDE`, and in `omlRGA` with the selections `'Roulette Wheel Selection'` and `'Ranking Selection'` or the crossover `'Guiding Function'`. Some operator options have an effect only together with another one: a `...Dynamic` option when its `...Start` and `...End` differ, `deLanda...` with the `deMutation` operators `'1R4RRRR'`, `'1B4RRRR'`, `'1R4BRRR'` and `'1S4BSRR'`, `rgaSelection` with every `rgaCrossover` except `'Guiding Function'`. Not every option exists in every function; all options are listed in the documentation of each function.
* **`opt.random`** (optional): a function that returns a number in `[0, 1)` and is called without arguments, the same contract as `Math.random` (the returned value is not checked). When it is given, **every** random value of that call, the initial population, the operators of the algorithm, immigration, restart, the local search (including the `'TA'`, `'SA'` and `'Neighbor'` local searches) and the picking by weights, is drawn only through it; `Math.random` is not called. The same problem, the same options and the same sequence of numbers from `opt.random` therefore give the same result, and `funFit` is called with the same values in the same order. To get that, `funFit` itself must be deterministic, and one generator must not be handed to several calls that run at the same time. When `opt.random` is not given (`undefined` or `null`) nothing changes: `Math.random` is used, and integers are drawn by the `randomIntRange` and `randomIntsNdpRange` functions of `wsemi` as before. A value that is given but is not a function rejects with `invalid opt.random: must be a function`. There is no `opt.seed`: write or import the pseudo random generator you prefer (the example below uses mulberry32).

```alias
import omlPSO from 'w-optimization/src/omlPSO.mjs'

//a small seeded generator (mulberry32); any function that returns a number in [0, 1) works
function mulberry32(seed) {
    let a = seed >>> 0
    return () => {
        a = (a + 0x6D2B79F5) >>> 0
        let t = a
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

async function test() {

    //two design variables, each given as the list of its available values
    let dps = [
        { values: [-4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6], n: 11 },
        { values: [0, 0.5, 1, 1.5, 2, 2.5, 3], n: 7 },
    ]

    //fitness function to be minimized, it receives the chosen values, e.g. [2, 1.5]
    function funFit(params) {
        let x = params[0]
        let y = params[1]
        return (x - 2) * (x - 2) + (y - 1.5) * (y - 1.5) + 0.5 * Math.sin(3 * x * y)
    }

    let opt = { Nl: 30, Np: 10, NContiguous: 5, LocalSearchMethod: 'None' }

    let r1 = await omlPSO(dps, funFit, { ...opt, random: mulberry32(1) })
    console.log(r1.bestSolution, r1.stopMode, r1.stopExecutions)
    // => {
    //   ps: [ { ind: 6, value: 2 }, { ind: 4, value: 2 } ],
    //   fitness: -0.01828645900021747
    // } stop by iContinue[5] >= NContiguous[5] 188

    //the same seed gives the same result, and funFit is called in the same order
    let r2 = await omlPSO(dps, funFit, { ...opt, random: mulberry32(1) })
    console.log(r2.stopExecutions)
    // => 188

    //another seed gives another path (here 181 calls of funFit)
    let r3 = await omlPSO(dps, funFit, { ...opt, random: mulberry32(2) })
    console.log(r3.stopExecutions)
    // => 181

}

test()
    .catch((err) => {
        console.log(err)
    })

```
`sdm`, which the local search uses, takes `opt.random` as well. The adapter factories (`_adapterACO`, `_adapterHS`, `_adapterSA`, `_adapterTA`) do not take `opt.random` and keep using `Math.random`.

### The result of goldenSection
`goldenSection` and `goldenSectionLiberate` resolve `{ count, x, y }`, or `null` when the interval has not converged to `minTolerance` or the function gives something that is not a number (`NaN` included) at the two inner points of the last interval, or the given range is so wide that its width overflows; check for `null` before reading the result. `x` is the middle of the converged interval and `y` is **the mean of the function at its two inner points, not `fun(x)`**; the two differ slightly. Call `fun(x)` once more if the value at `x` is needed. When an end point of the given range is lower, `x` is that end point (the lower one when both are) and `y` is its value.

### What the continuous searches can and can not do
All of them search for one minimum near the start or inside the range; none of them proves that it is the lowest one.

* **`binarySearch`** needs a function with one valley inside `[xMin, xMax]`: falling then rising, only falling, or only rising. It keeps the lowest point evaluated so far with its two neighbors and narrows the range around it; a minimum at an end gives exactly that end. `opt.delta` is the width at which it ends (default: the width of the range times `1e-9`). When the function has several valleys, one of the low points is returned.
* **`limitBFGS`** needs a function that can be differentiated and that does not lose digits. The gradient comes from `fun` at `x + delta` and `x - delta`. It usually rejects instead of giving a result when the slopes on both sides of the minimum differ (corners, sums of absolute values), when the minimum is within about `opt.delta` of an infeasible region (`Infinity`), when `fun` carries noise (a relative noise of `1e-9` is already too much for the default `opt.minTolerance`), or when the variables are far from the size of 1 (minima about `1e-6` or `1e6` wide). With the default `opt.delta` a variable of about `1.4e11` or more is rejected, because `x + delta` and `x - delta` are the same number. In narrow curved valleys (the Rosenbrock function) 2 and 3 variables converged in all our trials, 5 and 10 variables in 7 to 8 of 10.
* **`nelderMead`** needs no gradient. `opt.minErrorDelta` and `opt.minTolerance` are absolute values: convert the variables and the function to about the size of 1 first. When the function is flat around the start (the first points have the same value and are close together), it ends there, so a result does not prove that the start was improved. In our trials it became unreliable from 3 variables on for functions with corners, and from 5 variables on for flat bottoms with sharp edges and for the Rosenbrock function; start again from the result, or from several points, and keep the lowest.
* **`goldenSection`** needs one valley as well; `goldenSectionLiberate` looks for the range by itself, starting from `x`.

### Misspelled options (`opt.debug`)
A key of `opt` that a function does not declare is ignored. Give `debug: true` to be told about it: every function and adapter then reports `[w-optimization] invalid opt.<key>: unknown option, ignored` once per key and process, through `opt.funLog(message, { fn, reason, key })` when it is a function, otherwise through `console.warn`. Only the name of the key is reported, never its value, and the result is the same with or without it.

### Iteration limits
The number of rounds that are really run when the limit is `N`:

| Function | Option | Rounds run at most | When the limit is reached |
|---|---|---|---|
| `omlSA`, `omlPSO`, `omlACO` | `Nl` | `N + 1` loops (index `0` to `N`) | resolves, `stopNl` is `N` |
| `omlDE`, `omlRGA` | `Ng` | `N + 1` generations (index `0` to `N`) | resolves, `stopNg` is `N` |
| `omlHS` | `Ni` | `N + 1` improvisations (index `0` to `N`) | resolves, `stopNi` is `N` |
| `omlTA` | `Nl` | `N` loops (index `0` to `N - 1`) | resolves, `stopNl` is `N` |
| `goldenSection`, `goldenSectionLiberate` | `maxIterations` | `N - 1` reductions of the interval | resolves `null` if the interval is still wider than `minTolerance`, otherwise the result |
| `binarySearch` | `maxIterations` | `N` checks of the width, with one more evaluation after each one that has not converged (at most `N + 2` evaluations; about 45 rounds are enough for the default `opt.delta`) | returns `null` |
| `nelderMead` | `maxIterations` | `N` iterations | resolves the best point so far |
| `limitBFGS` | `maxIterations` | `N + 2` line searches | rejects `iterator > maxIterations[N]` |
| `cobyla` | `maxIterations` | `N` calls of `fun` | rejects `maxIterations error` |

The initial solution or population of the `oml*` functions is evaluated before the first loop and is not counted. `setpBracket` has no such option; it ends when a minimum is enclosed or when `opt.min` or `opt.max` is reached, and resolves `null` when its step has grown to a value that is not finite first. Keep `opt.dxR` above `1`: with `1` or less the step does not grow, and the search may not finish when the function keeps decreasing or is constant.

### nelderMead for x1
```alias
import nelderMead from 'w-optimization/src/nelderMead.mjs'

async function test() {

    async function fun(params) {
        let x = params[0] / 180 * Math.PI
        return Math.sin(x)
    }

    console.log(await nelderMead(fun, [0]))
    // => { count: 78, y: -1, x: [ -90.0000000000001 ] }

    console.log(await nelderMead(fun, [87]))
    // => { count: 58, y: -1, x: [ -90.00000057220495 ] }

    console.log(await nelderMead(fun, [90]))
    // => { count: 58, y: -1, x: [ 270 ] }

}

test()
    .catch((err) => {
        console.log(err)
    })

```

### nelderMead for x1~x2
```alias
import nelderMead from 'w-optimization/src/nelderMead.mjs'

async function test() {

    async function fun(params) {
        let x = params[0]
        let y = params[1]
        return Math.sin(y) * x + Math.sin(x) * y + x * x + y * y
    }

    console.log(await nelderMead(fun, [-3.5, 3.5]))
    // => {
    //   count: 130,
    //   y: 5.786322126017525e-19,
    //   x: [ 0.000007191110664735547, -0.00000719035057196422 ]
    // }

}

test()
    .catch((err) => {
        console.log(err)
    })

```

### nelderMead for x1~x3
```alias
import _ from 'lodash-es'
import w from 'wsemi'
import nelderMead from 'w-optimization/src/nelderMead.mjs'

async function test() {

    let t = `
0 
3 
4 
5 157
6 164
7 186
8 177
9 178
10 188
11 189
12 180
13 180
14 197
15 198
16 200
17 214
18 221
19 219
20 248
21 252
22 244
23 289
24 282
25 276
26 306
27 299
28 269
29 282
30 287
31 298
32 275
33 273
34 269
35 281
36 288
37 310
38 308
39 297
40 301
41 282
42 304
43 291
44 275
45 279
46 300
47 309
48 306
49 367
50 308
51 315
52 282
53 302
54 271
55 290
56 290
57 299
58 290
59 304
60 308
61 306
62 309
63 351
64 309
65 306
66 297
67 334
68 304
69 323
70 318
71 328
72 295
73 301
74 295
75 297
76 308
77 295
78 345
79 361
80 370
81 381
82 334
83 374
84 385
85 354
86 311
87 345
88 331
89 364
90 339
91 311
92 323
93 295
94 318
95 310
96 315
97 315
98 358
99 342
100 351
`
    let ps = w.sep(t, '\n')
    let _ps = []
    _.each(ps, (v) => {
        let s = w.sep(v, ' ')
        let Depth = _.get(s, 0, '')
        let Vs = _.get(s, 1, '')
        if (w.isnum(Depth) && w.isnum(Vs)) {
            _ps.push({
                Depth: w.cdbl(Depth),
                Vs: w.cdbl(Vs),
            })
        }
        ps = _ps
    })
    // console.log(ps)

    async function fun(params) {
        //Vs=166.92*ln(x+35)-455.84
        //a=166.02, b=35, c=-455.84
        let a = params[0]
        let b = params[1]
        let c = params[2]
        let fitness = 0
        _.each(ps, (v) => {
            let d = Math.max(v.Depth + b, 0.001) //深度+b需>0
            let Vs = a * Math.log(d) + c
            Vs = Math.max(Vs, 0) //不能給予0.001, 否則適應函數為分連續可微
            let dy = Vs - v.Vs
            // fitness += dy * dy
            fitness += Math.abs(dy)
        })
        // fitness = Math.sqrt(fitness)
        // console.log('x', x, 'fitness', fitness)
        return fitness
    }

    console.log(await nelderMead(fun, [0, 0, 0])) //初始值影響很大, 用0,0,0比較是曲線, 否則很容易找到高係數而近直線之回歸線
    // => {
    //   count: 326,
    //   y: 1782.0083185373996,
    //   x: [ 79.27689137899918, 4.16685541895392, -19.853651133415656 ]
    // }

}

test()
    .catch((err) => {
        console.log(err)
    })

```

## 用法
```alias
import wo from 'w-optimization'

async function test() {

    //以度為單位之sin函數求最小值, 初始值0
    async function fun(params) {
        let x = params[0] / 180 * Math.PI
        return Math.sin(x)
    }

    console.log(await wo.nelderMead(fun, [0]))
    // => { count: 78, y: -1, x: [ -90.0000000000001 ] }

}

test()
    .catch((err) => {
        console.log(err)
    })
```

## Breaking changes

### Input parameters are checked strictly (no silent fallback)

Every public function now checks its input parameters by kind, converts numeric strings once, and uses the converted value. Calls that used to be accepted silently (default substituted, garbage computed) now fail.

* **Failure channel**: functions that return a Promise (`goldenSection`, `goldenSectionLiberate`, `setpBracket`, `nelderMead`, `cobyla`, `limitBFGS`, `sdm`, `omlSA`, `omlTA`, `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO`) **reject with a string**; synchronous functions (`binarySearch`, `arrBinarySearch`, `arrBinarySearchClosest`, `_adapterACO`, `_adapterHS`, `_adapterSA`, `_adapterTA` and their `feedback`) **throw an Error**. Message format: `invalid <name>: must be <kind>`, e.g. `invalid xL: must be a valid number`, `invalid params[1]: must be a valid number`, `invalid opt.UseRepeat: must be a boolean`. The message never contains the input value. (`sdm` and the `oml*` functions used to reject with an `Error` object for `dps` problems; they now reject with a string like the others.)
* **Valid number** (end points, initial values, search target, array elements of `params`, coefficients): a finite number or a decimal numeric string such as `'12'`, `' 1.5 '`, `'-0.5'`, `'1.2e-5'`. A numeric string is converted and only the converted number is used, so `goldenSection(f, '1', '5')` equals `goldenSection(f, 1, 5)` (it used to return `{ x: '1', y: 4 }`). `'-'`, `'NP'`, `''`, `null`, `true`/`false`, `NaN`, `Infinity`, `'Infinity'`, `'0x10'`, BigInt and wrapped objects are invalid and are never treated as 0.
* **Positive number** (tolerances, steps, radii) and **positive integer** (iteration and population counts): the same as valid number plus the range.
* **Boolean options** accept only `true`/`false` (`'n'`, `'false'`, `1`, `0` are invalid), **enumerated options** accept only the listed strings (case sensitive), **callbacks** must be functions.
* `opt` may be omitted (`undefined`/`null`); each key may be `undefined`/`null` (default is used). **A key that is given but invalid is an error and never falls back to the default.**
* **Plain object** (`opt`, each element of `dps` and `schema`, `opt.initSolution`, the `params` of `feedback`): judged only by the prototype (`Object.prototype` or `null`, including the `Object.prototype` of another realm such as a `vm` context or an iframe; `Symbol.toStringTag` is not read); the `params` of `feedback` additionally may not be an array or a boxed value, even if its prototype was changed. A value that throws when judged (a revoked Proxy) is not a plain object.

Calls that change from silent to error:

| Call | Before | Now |
|---|---|---|
| `goldenSection(f, 0, Infinity)`, any end point / initial value / target that is not a valid number | resolved a meaningless result (`NaN`/`null`) | rejects `invalid xU: must be a valid number` |
| `nelderMead(f, ['NP'])`, `cobyla`, `limitBFGS` with a non-number in `params` | ran to the iteration limit and returned `{ x: ['NP'], y: null }` | rejects `invalid params[0]: must be a valid number` |
| `{ minTolerance: 'abc' }`, `{ maxIterations: 0 }`, `{ Nl: -1 }`, `{ Np: 1.5 }`, `{ delta: 0 }` ... | default used | rejects `invalid opt.<key>: must be a positive number` / `a positive integer` / `a valid number` |
| `{ UseRepeat: 'n' }`, `{ UseHists: 'false' }`, `{ sorted: 1 }` ... | default used (`'n'` still behaved as `true`) | rejects `invalid opt.<key>: must be a boolean` |
| `{ ModeOutLimit: 'limit' }`, `{ LocalSearchMethod: ['None'] }`, `{ rgaCrossover: 'xxx' }` ... | default used | rejects `invalid opt.<key>: must be one of ...` |
| `{ funGetBetter: 5 }`, `{ calcFitness: 'x' }`, `{ random: 'x' }` (`opt.random` is new, see `oml*` below) ... | ignored | rejects `invalid opt.<key>: must be a function` |
| `opt` that is not a plain object (`'abc'`, `5`, `[]`), see the section "Judgement through wsemi" below | ignored | `oml*`, `sdm`: `invalid opt: must be a readable object`; every other function: treated as not given (all keys take the default) |
| a `dps` element, `opt.initSolution`, a `schema` element or the `params` of `feedback` that throws when its prototype is read (a revoked Proxy, a Proxy whose `getPrototypeOf` throws) | `TypeError` (thrown, or the Promise rejected with it) | the usual failure: `invalid dps[0]: must be a plain object` and the like |
| the same values created in another realm (a `vm` context, an iframe) as plain objects | `invalid ...: must be a plain object` | accepted as plain objects |
| `{ initSolution: ... }` of the wrong shape | ignored (random start) | rejects `invalid opt.initSolution...` |
| `omlDE` / `omlHS` / `omlRGA` / `_adapterHS` with a too small `Np` / `Ns` for the chosen operator | error text contained the values | `invalid opt.Np: must be at least the minimum required by opt.deMutation` (and the like), no values |
| `dps` with `n` as a numeric string | rejected (`n !== values.length`) | accepted, converted; your `dps` is not modified |
| `arrBinarySearch(arr, x)` / `arrBinarySearchClosest` with a non-array `arr` | returned `null` | throws `invalid arr: must be an array` |
| `arr` elements `null`, `true`, `NaN`, `Infinity`, objects | silently dropped | throws `invalid arr[i]: ...` |
| `arr` marker strings (`'-'`, `'NP'`, `''`) | dropped, so `ind` was the index in the filtered array | kept in place and ignored by the search; `ind` is the index in your array |
| `arrBinarySearch(arr, '3')` | never found (strict `===`) | the target is converted and found |
| `arrBinarySearchClosest([], x)` / array without numbers | `null` or an object with `null` fields | `null` |
| `setpBracket(f, x, { dxR: 3 })` | `dxR` was ignored | `dxR` (positive number, or `'speed'`) takes effect |
| `_adapter*` with an invalid `schema`, `feedback(params, fitness)` with a non-number `fitness` | garbage or `TypeError` | throws `invalid schema...` / `invalid fitness: must be a number or numeric string` |

Other changes: `nelderMead` no longer writes into the array you pass as `params`; `binarySearch` still validated `opt.delta` without using it in that version (it is used now, see "version after 1.0.120" below).

### Judgement through wsemi, `opt` that is not a plain object, penalty value `Infinity` with local search

The input checks now use the wsemi judgement functions (`isenum`, `iseint`, `isfun`, `isestr`) and the wsemi `opt` reader (`getOptReader`) instead of the hand-written ones. Results for valid input are unchanged (checked bit for bit against the previous version, with fixed `opt.random` sequences). What changes:

| Call | Before | Now |
|---|---|---|
| a numeric string that underflows to 0, such as `'1e-400'` or `'4.9e-325'`, as a valid number (end points, `params`, coefficients, `initSolution.fitness`, the `fitness` of an adapter `feedback`, ...) | accepted, silently used as `0` | rejects `invalid <name>: must be a valid number` (`invalid <name>: must be a number or numeric string` for the two fitness values) (`'0e-400'`, a zero mantissa, is still the valid `0`; `'5e-324'` is a valid subnormal number) |
| a numeric string of an integer option or `dps[i].n` that loses precision, such as `'3.0000000000000001'`, `'4503599627370496.5'` | accepted (converted to `3`, `4503599627370496`) | rejects `invalid <name>: must be a positive integer` (`'3.0'`, `'1e3'`, `'00012'` are still accepted; a number type is judged as before: a safe integer) |
| `arrBinarySearch` / `arrBinarySearchClosest` with an underflow string such as `'1e-400'` as an element of `arr` | taken as the number `0` | a marker string, kept in place and ignored by the search |
| a digit string of tens of thousands of characters followed by an invalid character (such as `'1…1x'`) | quadratic-time check (seconds to minutes) | linear-time check |
| `opt` that is not a plain object (`'abc'`, `5`, `[]`, a class instance, a `Map`, a function, a revoked Proxy), for `binarySearch`, `arrBinarySearch`, `arrBinarySearchClosest`, `goldenSection`, `goldenSectionLiberate`, `setpBracket`, `nelderMead`, `cobyla`, `limitBFGS` and the four `_adapter*` | `invalid opt: must be a plain object` | treated as not given: every key takes its default (no error) |
| the same `opt`, for `omlSA`, `omlTA`, `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` and `sdm` (they declare `opt.random`, a key that decides reproducibility and is never replaced by a default) | `invalid opt: must be a plain object` | `invalid opt: must be a readable object` (the message changed, still rejected before any fitness call) |
| `opt.random` that throws when read (an accessor that throws) | `invalid opt.random: must be readable` | `invalid opt.random: must be a function` |
| `opt` keys are read as own properties only (each key once), through the wsemi reader | read with `opt[key]` (the prototype chain and a Proxy `get` trap were consulted) | an inherited key is not read, and a Proxy is read through its `getOwnPropertyDescriptor` trap (its `get` trap is not consulted; a throwing trap makes that key invalid `invalid opt.<key>: must be readable`); the reader also reads `opt.debug` (and `opt.funLog` when `debug` is `true`) once, and printed no warning in that version (see "version after 1.0.120" below) |
| `limitBFGS` whose gradient norm is `NaN` or `Infinity` (the fitness function returns `NaN`, or a step lands in an `Infinity` penalty region) | went on iterating with a meaningless norm | rejects `the norm of the gradient was unconverged` (a gradient whose squared components overflow, about 1e154 and above, is also unconverged) |
| `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` with `LocalSearchMethod` `'SA'` or `'TA'` (the only functions with a `LocalSearchMethod`) when the fitness function returns `Infinity` (a penalty value) for the current best solution | the whole call rejected `invalid opt.saInitialTemperature: must be a valid number` (or `taThresholdInitial`) | works: the initial temperature (SA) or threshold (TA) of the local search is 5% of the fitness, at least 1, and is 1 when the fitness is `±Infinity` |

Not changed: the value of a key that is given but invalid is still an error (never replaced by the default); the return values of the fitness function are still not checked. (In those versions a `NaN` fitness was rejected later by `opt.initSolution.fitness` when the local search took it as the start; see "A fitness that is not a finite number" below for the current behavior.)

### Checks through wsemi `chkValue` / `chkValues` (version after 1.0.106)

Single values are now checked by wsemi `chkValue`, data arrays (`params` of `nelderMead`, `cobyla`, `limitBFGS`; `arr` of `arrBinarySearch` / `arrBinarySearchClosest`) by wsemi `chkValues`, and the integers drawn from `opt.random` come from wsemi `randomIntRange` / `randomIntsNdpRange`. Results for ordinary input, the messages and, with a fixed `opt.random`, the sequences of draws are unchanged. What changes (unusual input only):

| Call | Before | Now |
|---|---|---|
| an array element that is an accessor (defined with `get`) | the getter was called and its value used (a throwing getter threw its own error) | `invalid <name>[i]: must be a readable value`; the getter is not called |
| a sparse array whose hole is filled by its prototype chain | the inherited value was used | the hole is `undefined`, so invalid |
| a data array that is a revoked Proxy, or a Proxy whose `length` is shorter than its own elements or not a length | `TypeError` for a revoked Proxy; the others were accepted truncated | `invalid <name>: must be a readable array` |
| a data array that is a Proxy with a `get` trap | the values returned by the trap were used | the own values of the elements are used |
| `feedback(params, fitness)` of the adapters with `params` that is an array or a boxed value whose prototype was changed to `Object.prototype` / `null` | accepted | `invalid params: must be a plain object` |

Checking a very large data array takes longer than before (about 1 ms became about 14 ms for 100,000 elements).

### A fitness that is not a finite number, large values, state of the adapters (version after 1.0.115)

With a fixed `opt.random` (or a fixed `Math.random`), the results for a fitness function that returns finite numbers are unchanged bit for bit, except for the rows about `funGenerationBefore`, the adapters and the overflow of the pheromone below; the same holds for `+Infinity` as a penalty, except in the cases that used to stop or reject. What changes:

| Call | Before | Now | What to do |
|---|---|---|---|
| `oml*` and `sdm` whose fitness function returns `NaN` | the `NaN` was carried on: the call could reject with `invalid opt.initSolution.fitness: ...`, return a `NaN` fitness, or (`sdm` and `LocalSearchMethod: 'Neighbor'`) never finish | the point is the worst one: its fitness is recorded as `Infinity` and the search goes on | nothing; a run with a fixed seed that met a `NaN` gives another result. If every point is `NaN`, `bestSolution.fitness` is `Infinity`: check it with `Number.isFinite` |
| `oml*` and `sdm` whose fitness function returns `-Infinity` | taken as the best possible solution | the worst, the same as `Infinity` | return a finite number for a point that is really the best |
| `sdm` with `sdmMode` `'OneGold'` or `'Gold'` (and the same `LocalSearchMethod`) starting from a solution whose fitness is `Infinity`, with a neighbor whose fitness is finite | rejected `ind[NaN] in not an integer` | the search goes on; an infinite slope only gives the direction | nothing |
| the `feedback(params, fitness)` of the adapters with `-Infinity` | the best | the worst, the same as `Infinity` (`NaN` is still an invalid argument and throws `invalid fitness: must be a number or numeric string`) | return a finite number for a result that is really the best |
| `limitBFGS` whose start already has a zero gradient, or whose fitness is `1e20` or more everywhere | `x: null`, `y: 100000000000000000000` | the start (or the best point met) and its fitness | remove a special handling of `x: null` |
| `arrBinarySearchClosest` when the closest element is `1e20` or more away | `{ ind: null, indSorted: null, value: null, diff: 100000000000000000000 }` | the closest element | remove a special handling of `ind: null` |
| `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` with `LocalSearchMethod: 'NelderMead'` (the default) and values that are `1e20` or more apart | the fitness function could receive `null` instead of a value of the list | always receives a value of the list (the closest one) | nothing |
| `_adapterSA` / `_adapterTA`: `feedback` called again without a `suggest` in between | replaced the current state without comparing it, and the best so far could be lost | the reported `params` are judged by the acceptance rule like any other proposal | call `suggest` once before each `feedback` |
| `_adapterACO` / `_adapterHS` / `_adapterSA` / `_adapterTA`: changing the `schema` after the adapter is created, or changing what `getSchema`, `getPheromones` or `getMemory` returned | changed the state inside the adapter | has no effect: the adapter keeps its own copy and returns copies | create a new adapter for a new `schema` |
| `omlRGA`, `omlHS`, `omlPSO`, `omlACO`: `params` returned by `funGenerationBefore` | stayed in effect in the following generations | used in that generation only, as documented and as `omlDE` does | return the override in every generation in which it is wanted |
| `omlACO` / `_adapterACO` with a fitness of about `-709` or less | the pheromone became `Infinity` and every later pick took the last value of the list | the pheromone is kept as relative weights and the search goes on; `getPheromones` then returns the relative weights | compare the values of `getPheromones` within one variable, not their size |
| `goldenSectionLiberate` whose `opt` has accessors | the same key was read twice, and the two values could differ | each key is read once and the checked value is used everywhere | nothing |

### The best solution of the population algorithms (version after 1.0.116)

| Call | Before | Now | What to do |
|---|---|---|---|
| `bestSolution` of `omlACO`, `omlPSO`, `omlDE`, `omlRGA` and `omlHS` | a better solution found by the restart (`UseRepeat`), or by the forced exploration of `omlACO` (`UseForcedExplore`, on by default), could be lost: `omlACO` and `omlPSO` overwrote it in the next loop, the other three lost it when the search stopped in the same loop | always the lowest fitness of all the points that were evaluated | nothing; with a fixed seed the points that are evaluated, their order, `hists`, `stopMode` and `stopExecutions` are unchanged, only `bestSolution` can be better than before |
| `funGetBetter` of the same five functions, and the `best` handed to `funEndLoop` (`omlPSO`, `omlACO`) | not told about such a solution, or told one loop later | told in the loop in which it is found | nothing, unless the number of calls is counted |

`NContiguous` is counted as before: a better solution that comes from the restart or from the forced exploration does not reset the count by itself.

### Convergence, callbacks, values and overrides (version after 1.0.117)

With a fixed `opt.random` (or a fixed `Math.random`) and ordinary input, the results are unchanged bit for bit. What changes:

| Call | Before | Now | What to do |
|---|---|---|---|
| `goldenSection` whose interval is already within `minTolerance`, or converges at the last allowed reduction | `null` | the result | nothing |
| `goldenSection` whose function gives `NaN` at the inner points of the last interval | `{ count, x, y: NaN }` | `null` | check for `null` |
| `goldenSectionLiberate` that does not converge within `maxIterations`, or meets `NaN` in the same way | rejected with a `TypeError`, or `y: NaN` | resolves `null` | check for `null` instead of catching the error |
| `limitBFGS` whose line search has no result | rejected with a `TypeError`, or with `the norm of the gradient was unconverged` one step later | rejects `can not find approximate stepsize` | nothing, unless the error is compared |
| `omlTA` with a negative `taThresholdInitial`, and `getBestEver` of `_adapterTA` with a negative threshold | a better point that was evaluated but not accepted was lost | it is the best solution (`funGetBetter` is told, `getBestEver` returns it); the points that are evaluated, `hists`, `stopMode` and `stopExecutions` are unchanged | nothing; with a fixed seed only `bestSolution` can be better than before |
| `sdm` with `sdmMode: 'Neighbor'`, and `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` with `LocalSearchMethod: 'Neighbor'`, when the improvements of several neighbors are equal (the current solution is infeasible, or the difference is lost by rounding) | the first of them was followed, and a lower one could be lost | the lowest one is counted as the best solution; the path is unchanged | the same as above |
| the values of `dps` that are objects, class instances or functions, in `oml*` and `sdm` | `funFit`, the callbacks and `bestSolution` could receive a copy (a function became `{}`) | always the very same value as `dps[i].values[ind]` | do not change the properties of a received value: it is yours, not a copy |
| `opt.initSolution` of `omlSA`, `omlTA` and `sdm` whose `value` is not the one at its `ind` in `dps` | the given `value` was handed on | the value is taken from `dps` by `ind` | give the right `ind`; `value` may be left out |
| `funGetBetter` and `funEndLoop` that return a Promise | not awaited: the call could finish first, and a rejection was unhandled | awaited like `funGenerationBefore` and `funGenerationAfter`; a rejection rejects the whole call with the same reason | catch inside the callback the errors that should not stop the search; do not return a Promise that waits for the end of the search |
| `funGenerationBefore` that overrides `deMutation`, `rgaCrossover` or `hsHMC` with an operator that needs a larger `Np` / `Ns` | a `TypeError`, or a population too small for the operator was used | rejects `invalid opt.Np: must be at least the minimum required by opt.deMutation` (and the like) before the generation starts | give an `Np` / `Ns` that is enough for every operator that may be used |
| the adapters with a parameter named like a member of `Object.prototype`, such as `'__proto__'` | `suggest` lost it | it is an own key of the object that `suggest` returns | nothing |
| `_adapterHS`: `feedback` without a `suggest` before it, with a value that is not in the `schema` | an unusable entry was put into the memory | the state is unchanged, as in `_adapterSA` and `_adapterTA` | give values of the `schema` |
| `omlACO` / `_adapterACO` with an update rate of `0` | the scale of the pheromone could change, and later deposits could become `0` | nothing is changed | nothing |
| `dps`, `schema` or `opt.initSolution` that throws when it is read (an accessor that throws, a Proxy) | the thrown error came out as it was | `invalid dps[0].values: must be readable` and the like, through the usual failure channel | nothing, unless the error is compared |

### Deposits that differ greatly, and a step that overflows (version after 1.0.118)

| Call | Before | Now | What to do |
|---|---|---|---|
| `omlACO` / `_adapterACO` when the fitness goes from about `-708` to about `-750` or lower | the pheromone left before could become `0` or lose digits although its ratio to the new one can still be expressed | it keeps the ratio `exp(difference)` | nothing |
| `setpBracket` whose step overflows in the very round that enclosed the minimum | `null` | the bracket that was found | nothing |

### Ends whose sum overflows, keys that are not enumerable, and the length of an array (version after 1.0.119)

| Call | Before | Now | What to do |
|---|---|---|---|
| `goldenSection` / `goldenSectionLiberate` whose two ends are finite but their sum is not (both near `1e308`) | `x` was `Infinity` or `-Infinity` | `x` is the middle of the converged interval | nothing |
| `goldenSection` / `goldenSectionLiberate` whose `fun` returns finite values with a sum that is not (above about `9e307`) | the average became `Infinity`, so an end of the range was returned, or `y` was `-Infinity` | `y` is the average | nothing |
| `opt.initSolution` of `omlSA`, `omlTA` and `sdm` whose `ps` or `fitness` is not enumerable | rejected as if the key were missing | the key is used, as `values` of `dps` and `name` of `schema` are | nothing |
| `dps`, `dps[i].values`, `schema` or `schema[i].values` whose `length` is not a positive integer (a Proxy) | a `TypeError`, or a message about another item | `invalid dps: must be a non-empty array` and the like; `must be readable` when comparing the length throws | nothing, unless the error is compared |

### The minimum of `binarySearch` and `limitBFGS`, infeasible starts, small populations, `opt.debug` (version after 1.0.120)

What is not listed here is unchanged bit for bit: `cobyla`, `arrBinarySearch`, `arrBinarySearchClosest`, and with a fixed `opt.random` the points that are evaluated, their order and the results of `omlSA`, `omlTA`, `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` and `sdm`.

| Call | Before | Now | What to do |
|---|---|---|---|
| `binarySearch` with the minimum inside the range | usually another point: `(x - 3) ** 2` on `[0, 5]` gave `x: 2.5`, `Math.sin` of degrees on `[90, 300]` gave `300` | the minimum (`3` and `270`, to about `1e-9` of the width of the range) | compute stored results again |
| `opt.delta` of `binarySearch` | checked but not used | the width of the range at which the search ends; the default is the width of the given range times `1e-9` | leave it out, or give the accuracy wanted for `x`: a value such as `0.1` now gives a coarse result |
| `opt.maxIterations` of `binarySearch` below about 45, without `opt.delta` | could give a result | `null`, because the range is still too wide | give 45 or more (the default is 100), or a larger `opt.delta` |
| `binarySearch` with `xMin` above `xMax` | returned one of the points, usually not the minimum | the same as with the two exchanged | nothing |
| `binarySearch` whose `fun` returns something that is not a finite number | the value was compared as it was | the worst value; `null` when no value is finite | return a finite number for a point that is really the best |
| `limitBFGS`, every call | one-sided differences: most smooth functions, even `(x - 3) ** 2`, were rejected with `iterator > maxIterations[200]` | central differences: they converge; `count`, `x` and `y` differ from before | remove a special `opt.delta` that was only needed to converge; compute stored results again |
| `limitBFGS` with a function that can not be differentiated, such as a sum of absolute errors | could stop by chance at a point that was not the minimum | can be rejected with `iterator > maxIterations[200]` | use `nelderMead`, or try a larger `opt.delta` such as `0.001` |
| `limitBFGS` whose start is already flat | `count` was `2 * n` for `n` variables | `2 * n + 1`: the start itself is evaluated once more | nothing |
| `limitBFGS` with a variable of about `1.4e11` or more and the default `opt.delta` | returned the start as the result | rejects `the norm of the gradient was unconverged` | convert the variable, or give a larger `opt.delta` |
| `nelderMead` with a start value that is not `0` but so small that its first step (5% of it) is below `opt.minTolerance`, about `2e-4` with the defaults | could end at the start | the first step is `opt.delta`, as for `0` | nothing |
| `omlDE`, `omlRGA`, `omlHS`, `omlPSO`, `omlACO` with `LocalSearchMethod: 'NelderMead'` (the default) and available values of that size | the same as above | the same as above; with a fixed seed the result can differ | nothing |
| `goldenSection` / `goldenSectionLiberate` whose two ends are both lower than the inside | the lower end `xL` was returned even when `xU` was lower still | the lower one of the two | nothing |
| `setpBracket` / `goldenSectionLiberate` with a start outside `opt.min` or `opt.max` | `fun` was evaluated outside the limits | the start is moved to the limit first | nothing |
| `guess` and `fGuess` of `setpBracket` | could belong to two different points | `fGuess` is the value at `guess`, the lowest point evaluated | nothing |
| `omlSA`, `omlTA`, `_adapterSA`, `_adapterTA` and the local searches `'SA'` and `'TA'`, when the current point and its neighbor are both infeasible (`Infinity`) | stayed where they were until they stopped | move as between two points of equal height, so they can leave an infeasible region | nothing; with a fixed seed only a run that meets this case changes |
| `sdm` with `sdmMode` `'OneGold'` or `'Gold'` (and the same `LocalSearchMethod`) from an infeasible start with a feasible point on one side | that side gave no direction | the search goes to that side | the same as above |
| `omlRGA` with `Np` equal to the number of parents that `opt.rgaCrossover` needs (2, 3 or 4), or with `'Roulette Wheel Selection'` when all the candidates are infeasible | the parents of one child were often the same individual | they are always different individuals | nothing; with a fixed seed the result changes in these cases only |
| `omlPSO` whose restart (`UseRepeat`, on by default) finds a better particle than the best so far | the next loop was still drawn to the old best | drawn to the new one | nothing; with a fixed seed the result changes in this case only |
| `omlTA` with a very large `Nl` | reserved a list of `Nl` numbers: slow, or rejected with `Invalid array length` | the threshold of each loop is computed when it is needed, with the same value | nothing |
| `limitBFGS`, `nelderMead` and `cobyla` whose `fun` changes the array it receives | changed the search itself, and the result could be wrong | `fun` receives a copy | nothing |
| `opt.debug: true` with a key that is not declared | no message | reported once, see "Misspelled options" above | correct the name of the key |

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-optimization/global.html).
