import assert from 'assert/strict'
import crypto from 'crypto'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import sdm from '../src/sdm.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//規則帳本 rulebook_search.md 之 R-BEST-01: 回傳之最佳解即為全部已評估者中適應值最小者, 不因出自哪一步驟而遺失


let fns = { omlSA, omlTA, omlDE, omlRGA, omlHS, omlPSO, omlACO, sdm }

//各演算法之輪數與族群數鍵, 取小值使再搜尋、強制探索與停止常落在同一輪
let sizes = {
    omlSA: (n) => ({ Nl: n }),
    omlTA: (n) => ({ Nl: n }),
    omlDE: (n) => ({ Ng: n, Np: 8 }),
    omlRGA: (n) => ({ Ng: n, Np: 8 }),
    omlHS: (n) => ({ Ni: n, Ns: 8 }),
    omlPSO: (n) => ({ Nl: n, Np: 8 }),
    omlACO: (n, rand) => ({ Nl: n, Na: rand() < 0.2 ? 1 : 6 }),
    sdm: () => ({}),
}

//各函數之題數, omlPSO 之再搜尋較少得到較佳者, 故題數較多
let getNum = (name) => name === 'omlPSO' ? 1500 : 200

//初始族群之大小, 其餘為由單一解起始
let getNumInit = (opt) => opt.Np || opt.Ns || opt.Na || 1

//各題之評估次數合計與評估序列之雜湊(sha256 前 16 碼), 期望值由 1.0.116 版產生: 較佳者計入最佳解不影響搜尋過程
//omlPSO 者為再搜尋後同步全域最佳(規則帳本 R-PSO-01)之值, 該項改變之前為 [235609, 'e46c594bf6e14599']
let paths = {
    omlSA: [868, '2e18d12eb8bc6548'],
    omlTA: [812, 'd8a7ee6f6bde6fc5'],
    omlDE: [31917, '55474a4419f5fb2a'],
    omlRGA: [30683, '9e97bbb4bfd906fa'],
    omlHS: [5074, 'abd6da94ca0404cd'],
    omlPSO: [235910, '0dbe4b5420e6d992'],
    omlACO: [31367, '23bd4fdacb7fdf0a'],
    sdm: [3131, 'e14f9c18929e29ab'],
}

let pick = (rand, arr) => arr[Math.floor(rand() * arr.length)]

//solve, 以固定種子求解一題, 回傳結果、全部評估值與各次funGetBetter
let solve = async (name, seed) => {
    let rand = mulberry32(seed)
    let nd = 1 + Math.floor(rand() * 4)
    let dps = Array.from({ length: nd }, () => {
        let n = 2 + Math.floor(rand() * 12)
        return { values: Array.from({ length: n }, (_, k) => k - 3), n }
    })
    let opt = { ...sizes[name](1 + Math.floor(rand() * 8), rand), NContiguous: 1 + Math.floor(rand() * 4) }
    if (name === 'sdm') {
        opt = { sdmMode: pick(rand, ['Neighbor', 'OneGold', 'Gold']) }
    }
    else if (name !== 'omlSA' && name !== 'omlTA') {
        opt.NRepeat = 1 + Math.floor(rand() * 4)
        opt.LocalSearchMethod = pick(rand, ['None', 'Neighbor', 'OneGold', 'NelderMead'])
    }
    let ys = []
    let betters = []
    let r = await fns[name](dps, (vs) => {
        let y = vs.reduce((s, v, k) => s + (v - k) ** 2 * (1 + k) + 3 * Math.sin(v * 2), 0)
        ys.push([vs.join(), y])
        return y
    }, { ...opt, funGetBetter: (s) => betters.push(s.fitness), random: mulberry32(seed + 1) })
    return { r, ys, betters, numInit: getNumInit(opt) }
}


describe('the returned best solution is the lowest of all evaluated solutions', function() {

    for (let name of Object.keys(fns)) {
        it(`${name}: ${getNum(name)} problems, small numbers of loops`, async function() {
            let lost = []
            let n = 0
            let h = crypto.createHash('sha256')
            for (let seed = 1; seed <= getNum(name); seed++) {
                let { r, ys, betters, numInit } = await solve(name, seed)
                let min = Math.min(...ys.map((v) => v[1]))
                n += ys.length
                h.update(`${ys.map((v) => v[0]).join(';')}|${r.stopMode}|${r.stopExecutions}\n`)
                if (r.bestSolution.fitness !== min) {
                    lost.push([seed, r.stopMode, r.bestSolution.fitness, min])
                }
                //最佳解之取值與適應值屬同一次評估
                let vs = r.bestSolution.ps.map((p) => p.value).join()
                assert.ok(ys.some((v) => v[0] === vs && v[1] === r.bestSolution.fitness), `seed ${seed}`)
                //funGetBetter 逐次變好, 末次即回傳者
                assert.ok(betters.every((v, k) => k === 0 || v < betters[k - 1]), `seed ${seed} funGetBetter ${betters}`)
                let isBetter = r.bestSolution.fitness < Math.min(...ys.slice(0, numInit).map((v) => v[1]))
                assert.equal(betters.length > 0, name !== 'sdm' && isBetter, `seed ${seed} funGetBetter`)
                if (betters.length > 0) {
                    assert.equal(betters.at(-1), r.bestSolution.fitness, `seed ${seed}`)
                }
            }
            assert.deepEqual([n, h.digest('hex').slice(0, 16)], paths[name])
            assert.deepEqual(lost, [])
        })
    }

})
