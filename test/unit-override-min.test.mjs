import assert from 'assert/strict'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import { mulberry32, makeDps, fitOf } from './tools/randomKit.mjs'


//規則帳本 rulebook_search.md 之 R-GEN-02: funGenerationBefore 覆寫之運算子所需之最小個體數, 每代以入口之同一張下限表重檢


//[函數, 族群大小之鍵, 運算子之鍵, 訊息, 基底選項, 各運算子之最小個體數]
let table = [
    [omlDE, 'Np', 'deMutation', 'invalid opt.Np: must be at least the minimum required by opt.deMutation', { Ng: 3 }, {
        '1R2RR': 3, '1B2RR': 2, '1R2BR': 2, '1R4RRRR': 5, '1B4RRRR': 4, '1R4BRRR': 4, '1S4BSRR': 4,
    }],
    [omlRGA, 'Np', 'rgaCrossover', 'invalid opt.Np: must be at least the minimum required by opt.rgaCrossover', { Ng: 3 }, {
        'Flat Crossover': 2,
        'BLX-a Crossover': 2,
        'Linear Crossover': 2,
        'Arithmetical Crossover': 2,
        'Chung Crossover': 2,
        'DE1 Crossover': 3,
        '3P Crossover': 3,
        '3PB Crossover': 3,
        'DE2 Crossover': 4,
        '4P Crossover': 4,
        '4PB Crossover': 4,
        'HS Crossover': 2,
        'Guiding Function': 2,
    }],
    [omlHS, 'Ns', 'hsHMC', 'invalid opt.Ns: must be at least the minimum required by opt.hsHMC', { Ni: 3 }, {
        'Original': 1,
        '2M Consideration': 2,
        '2MB Consideration': 2,
        '3M Consideration': 3,
        '3MB Consideration': 3,
        '4M Consideration': 4,
        '4MB Consideration': 4,
    }],
]


for (let [fn, sizeKey, opKey, msg, base, mins] of table) {

    describe(`${fn.name}: the operator given by funGenerationBefore is checked against opt.${sizeKey}`, function() {

        //最小個體數最少之運算子, 供入口檢查通過
        let easy = Object.keys(mins).find((k) => mins[k] === Math.min(...Object.values(mins)))

        //run, 於第 at 代覆寫運算子; 回傳 { r, err, n, nBefore }
        let run = async (opName, size, at) => {
            let n = 0
            let nBefore = -1
            let gen = -1
            let opt = {
                ...base,
                [sizeKey]: size,
                [opKey]: easy,
                NContiguous: 1000,
                LocalSearchMethod: 'None',
                random: mulberry32(3),
                funGenerationBefore: () => {
                    gen++
                    if (gen === at) {
                        nBefore = n
                        return { params: { [opKey]: opName } }
                    }
                },
            }
            let r = null
            let err = null
            try {
                r = await fn(makeDps([7, 6]), (x) => {
                    n++
                    return fitOf(x)
                }, opt)
            }
            catch (e) {
                err = e
            }
            return { r, err, n, nBefore }
        }

        for (let [opName, min] of Object.entries(mins)) {

            //spec(R-GEN-02): 恰為最小個體數者可執行; 少一個者以入口檢查之同一字串拒絕, 該代不評估任何點
            it(`${opName}: ${sizeKey} ${min} runs${min > mins[easy] ? `, ${min - 1} rejects before evaluating` : ''}`, async function() {
                for (let at of [0, 2]) {
                    let ok = await run(opName, min, at)
                    assert.equal(ok.err, null)
                    assert.ok(ok.n > ok.nBefore, 'the generation with the override runs')
                    if (min > mins[easy]) {
                        let ng = await run(opName, min - 1, at)
                        assert.equal(ng.err, msg)
                        assert.equal(ng.n, ng.nBefore, 'nothing is evaluated in that generation')
                    }
                }
            })
        }

        //對照: 入口檢查之字串相同
        it('the message is the one of the check at the entry', async function() {
            let hard = Object.keys(mins).find((k) => mins[k] === Math.max(...Object.values(mins)))
            await assert.rejects(fn(makeDps([7, 6]), fitOf, { ...base, [sizeKey]: mins[hard] - 1, [opKey]: hard }), (err) => err === msg)
        })

    })

}
