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
import { mulberry32, makeDps } from './tools/randomKit.mjs'


//同一種子、有效輸入之結果不隨版本改變(規則帳本 rulebook_search.md 之共通前提): 使用端以固定種子重現既存結果
//期望值由 1.0.115 版產生: 評估次數、最佳適應值、評估點序列之雜湊(sha256 前 16 碼). 轉紅即表示使用端之既存結果重現不出來,
//須先確認是否為刻意之破壞性變更並寫入 README〈Breaking changes〉, 不得逕以新結果取代


let fns = { omlSA, omlTA, omlDE, omlRGA, omlHS, omlPSO, omlACO, sdm }

let table = [
    ['omlSA', { Nl: 60, NContiguous: 30 }, 45, 2.34375, 'b890759d16d880e0'],
    ['omlTA', { Nl: 60, NContiguous: 30 }, 52, 0.28125, '1f52d5c1a35337a7'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'None' }, 119, 0.28125, 'e4130fd3d576e75b'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'NelderMead' }, 438, 0.28125, '7345fd4ccf142f6e'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'Neighbor' }, 157, 0.28125, '3850cf64fc8b0b98'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'Gold' }, 162, 0.28125, 'decc9b3010b4f74f'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'SA' }, 165, 0.28125, '8adc0140b71f1c30'],
    ['omlDE', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'TA' }, 168, 0.28125, '416d771802ba4616'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'None' }, 106, 0.28125, '193e302183571430'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'NelderMead' }, 429, 0.28125, '89fea922db0b2955'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'Neighbor' }, 148, 0.28125, '0a084c2aa8e13953'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'Gold' }, 158, 0.28125, '91e8f5db7192e72e'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'SA' }, 155, 0.28125, '0635760ec79a0356'],
    ['omlRGA', { NContiguous: 6, NRepeat: 1, Ng: 8, Np: 8, LocalSearchMethod: 'TA' }, 157, 0.28125, 'c4d949ab3cc89eeb'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'None' }, 25, 1.15625, '36679da513340a8a'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'NelderMead' }, 80, 1.15625, '9e19cf0580007d3b'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'Neighbor' }, 35, 0.28125, '2533840b32e4f1d0'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'Gold' }, 44, 0.28125, '3290cc63b59f0cb4'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'SA' }, 37, 0.28125, '7c084bcc272d0e25'],
    ['omlHS', { NContiguous: 6, NRepeat: 1, Ni: 8, Ns: 8, LocalSearchMethod: 'TA' }, 32, 0.46875, '391d9ccc5135a567'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'None' }, 90, 0.28125, '100aa9cd2cb02fc3'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'NelderMead' }, 513, 0.28125, '8d5119cb07022434'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'Neighbor' }, 143, 0.28125, '66fd56d265aa993f'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'Gold' }, 162, 0.28125, '5836ba6ac4b6c7a6'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'SA' }, 145, 0.28125, '4fdf82bfc0f0adc8'],
    ['omlPSO', { NContiguous: 6, NRepeat: 1, Nl: 8, Np: 8, LocalSearchMethod: 'TA' }, 137, 0.28125, '8d16a2150722d458'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'None' }, 135, 0.28125, 'd1d52e6daf63d32d'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'NelderMead' }, 434, 0.28125, '94f11fe46b7cf0bc'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'Neighbor' }, 174, 0.28125, 'b03b4506b5ac4d16'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'Gold' }, 179, 0.28125, 'b8df2e131c18bb6d'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'SA' }, 181, 0.28125, '45d6a80d0ad1effa'],
    ['omlACO', { NContiguous: 6, NRepeat: 1, Nl: 8, Na: 8, LocalSearchMethod: 'TA' }, 181, 0.28125, 'e8f680b0358f6df2'],
    ['sdm', { sdmMode: 'Neighbor' }, 26, 0.28125, '6066655363ccbbac'],
    ['sdm', { sdmMode: 'OneGold' }, 12, 1.34375, '5b8d547d662d5024'],
    ['sdm', { sdmMode: 'Gold' }, 25, 0.46875, 'e1dd8fb011a1c8bc'],
]


describe('results of a fixed seed stay the same as in version 1.0.115', function() {

    for (let [name, opt, count, best, hash] of table) {
        it(`${name} ${opt.LocalSearchMethod || opt.sdmMode || ''}`.trim(), async function() {
            let h = crypto.createHash('sha256')
            let n = 0
            let r = await fns[name](makeDps([13, 9]), (p) => {
                n++
                h.update(`${p.join(',')};`)
                return p[0] ** 2 + 2 * (p[1] - 0.5) ** 2 + p[0] * p[1]
            }, { ...opt, random: mulberry32(7) })
            assert.deepEqual([n, r.bestSolution.fitness, h.digest('hex').slice(0, 16)], [count, best, hash])
        })
    }

})
