import assert from 'assert/strict'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import { mulberry32, makeDps, fitOf } from './tools/randomKit.mjs'


//funGenerationBefore 之覆寫範圍(規則帳本 R-GEN-01; JSDoc: 可覆寫[本代]要用的超參數)
//  G1  某代之覆寫只及於該代, 下一代收到之 params 為使用端給之原始值(動態者依其公式)
//  G2  沒有覆寫之各代, 實際使用者(funGenerationAfter 之 params)即為所收到者


let table = [
    ['omlDE', omlDE, { Ng: 5, Np: 8 }, { deMutation: '1R2RR', ModeOutLimit: 'Limit', LocalSearchMethod: 'None', deF: 0.123 }, 8],
    ['omlRGA', omlRGA, { Ng: 5, Np: 8 }, { rgaSelection: 'Uniform Selection', rgaCrossover: '3P Crossover', rgaMutation: 'Global Space', rgaElitism: 'AllPop', ModeOutLimit: 'Limit', LocalSearchMethod: 'None', rgaMutationRate: 0.77 }, 8],
    ['omlHS', omlHS, { Ni: 5, Ns: 1 }, { hsHMC: 'Original', hsPA: 'Global Space', ModeOutLimit: 'Limit', LocalSearchMethod: 'None', hsPAR: 0.77 }, 1],
    ['omlPSO', omlPSO, { Nl: 5, Np: 8 }, { psoBeta: 0.7, psoGamma: 0.3, psoInertiaMin: 0.2, ModeOutLimit: 'Limit', LocalSearchMethod: 'None', psoC1: 1.23 }, 8],
    ['omlACO', omlACO, { Nl: 5, Na: 8, UseForcedExplore: false }, { ModeOutLimit: 'Limit', LocalSearchMethod: 'None', acoRo: 0.33 }, 8],
]


for (let [name, fn, base, over, perGen] of table) {

    describe(`${name} funGenerationBefore`, function() {

        let go = async (before) => {
            let got = []
            let used = []
            let counts = []
            let n = 0
            let opt = {
                ...base,
                ModeOutLimit: 'Random',
                LocalSearchMethod: 'Neighbor',
                UseImmigration: false,
                UseRepeat: false,
                NContiguous: 1000,
                random: mulberry32(4),
                funGenerationBefore: ({ params }) => {
                    got.push({ ...params })
                    return before(got.length)
                },
                funGenerationAfter: ({ params }) => {
                    used.push(params)
                    counts.push(n)
                },
            }
            let given = { ...opt }
            let r = await fn(makeDps([9, 7, 11]), (x) => {
                n++
                return fitOf(x)
            }, opt)
            assert.deepEqual(opt, given, 'the caller\'s opt is not modified')
            return { got, used, evals: counts.map((v, i) => v - (i ? counts[i - 1] : 0)), r }
        }

        //spec(G1, G2)
        it('an override in one generation applies to that generation only', async function() {
            let plain = await go(() => undefined)
            let t = await go((i) => (i === 2 ? { params: over } : undefined))
            assert.equal(t.got.length, 6)
            assert.ok(plain.got.every((p) => p.ModeOutLimit === 'Random' && p.LocalSearchMethod === 'Neighbor'), 'the given options are handed over')
            t.got.forEach((p, i) => {
                assert.deepEqual(p, plain.got[i], `generation ${i + 1}: the received params are the original ones`)
                assert.deepEqual(t.used[i], i === 1 ? { ...p, ...over } : p, `generation ${i + 1}: the params in use`)
            })
        })

        //spec(G1): 實際行為亦只及於該代. 第 2 代不做局部搜尋, 評估次數恰為個體數; 其餘各代另有局部搜尋之評估
        it('the behaviour also returns to the original settings: only the overridden generation skips the local search', async function() {
            let t = await go((i) => (i === 2 ? { params: { LocalSearchMethod: 'None' } } : undefined))
            assert.equal(t.evals[1], perGen)
            for (let i of [2, 3, 4, 5]) {
                assert.ok(t.evals[i] > perGen, `generation ${i + 1} evaluated ${t.evals[i]} points`)
            }
        })

    })

}
