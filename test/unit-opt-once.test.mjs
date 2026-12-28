import assert from 'assert/strict'
import goldenSectionLiberate from '../src/goldenSectionLiberate.mjs'


//opt 之各鍵只讀一次, 檢測之值即使用之值(規則帳本 R-PARAM-14: 轉傳給下層函數者為已檢測之值, 不轉傳原始之 opt)


let f = (x) => (x + 8) ** 2

//每次讀取依序給出 vals 之值(用盡後重複最後一個), 並計數
function readOnceOpt(o, later) {
    let n = {}
    let opt = {}
    for (let [k, v] of Object.entries(o)) {
        n[k] = 0
        Object.defineProperty(opt, k, {
            enumerable: true,
            get() {
                n[k]++
                return n[k] === 1 ? v : later
            },
        })
    }
    return { opt, n }
}


describe('goldenSectionLiberate reads every opt key once', function() {

    for (let o of [
        { delta: 0.3, dxR: 1.5, minTolerance: 1e-4, maxIterations: 60 },
        { delta: '0.3', dxR: 'speed', min: -50, minTolerance: '1e-4', maxIterations: '60' },
        { min: -7, max: 9, minTolerance: 1e-3, maxIterations: 30 },
    ]) {

        //spec: 第二次讀取會得到無效值之選項, 仍以第一次讀得之值完成, 且結果與一般物件者相同
        it(`the first value read is the one used: ${JSON.stringify(o)}`, async function() {
            let e = await goldenSectionLiberate(f, 0, o)
            let { opt, n } = readOnceOpt(o, 'invalid')
            let r = await goldenSectionLiberate(f, 0, opt)
            assert.deepEqual(r, e)
            for (let k of Object.keys(o)) {
                assert.equal(n[k], 1, `opt.${k} was read ${n[k]} times`)
            }
        })

        //前提(鑑別力): 各鍵確實傳到下層, 換掉即得不同之評估次數或結果
        it(`premise: the options reach the inner functions: ${JSON.stringify(o)}`, async function() {
            let e = await goldenSectionLiberate(f, 0, o)
            for (let k of Object.keys(o).filter((v) => v !== 'maxIterations')) {
                let r = await goldenSectionLiberate(f, 0, { ...o, [k]: { delta: 1, dxR: 3, min: -5, max: 4, minTolerance: 1e-2 }[k] })
                assert.notDeepEqual(r, e, `opt.${k}`)
            }
        })
    }

    //spec: 給了而無效之鍵於任何適應函數呼叫之前 reject
    it('an invalid key rejects before any evaluation', async function() {
        for (let k of ['delta', 'dxR', 'min', 'max', 'minTolerance', 'maxIterations']) {
            let n = 0
            await assert.rejects(() => goldenSectionLiberate((x) => {
                n++
                return f(x)
            }, 0, { [k]: 'invalid' }).catch((err) => {
                throw new Error(String(err))
            }), new RegExp(`invalid opt\\.${k}: `))
            assert.equal(n, 0, k)
        }
    })

})
