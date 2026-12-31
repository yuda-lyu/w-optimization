import assert from 'assert/strict'
import limitBFGS from '../src/limitBFGS.mjs'
import arrBinarySearchClosest from '../src/arrBinarySearchClosest.mjs'
import _discreteValue from '../src/_discreteValue.mjs'
import omlDE from '../src/omlDE.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//初始最佳值不寫死界限(規則帳本 R-FIT-02): 合法輸入之值或差值再大, 仍取得到候選; 沒有做過任何方向搜尋時, 最佳解為起點


describe('limitBFGS: start already converged, and values of 1e20 and above', function() {

    //spec(JSDoc): 起點之梯度範數小於門檻即收斂, 回傳起點與其適應值; 每個變數評估 x + delta 與 x - delta 兩次, 另評估 1 次起點以取得 y
    it('returns the start and its value when the gradient there is already below the tolerance', async function() {
        assert.deepEqual(await limitBFGS((p) => p[0] * p[0], [0], { minTolerance: 1e-4 }), { count: 3, y: 0, x: [0] })
        assert.deepEqual(await limitBFGS((p) => p[0] * 0 + 7, ['3', -4]), { count: 5, y: 7, x: [3, -4] })
        assert.deepEqual(await limitBFGS(async() => 1e25, [2]), { count: 3, y: 1e25, x: [2] })
    })

    //spec: 候選值皆不小於 1e20 時取其中最小者. 左側為 1e22 之平台, 右側上升, 起點在上升段
    it('candidates of 1e20 and above are taken: the smallest one evaluated is returned', async function() {
        let ys = []
        let r = await limitBFGS((p) => {
            let y = 1e22 + Math.max(p[0], 0) * 1e22
            ys.push(y)
            return y
        }, [1])
        assert.equal(r.y, 1e22)
        assert.equal(r.y, Math.min(...ys))
        assert.ok(Array.isArray(r.x) && r.x[0] <= 0, `x ${JSON.stringify(r.x)}`)
    })

    //spec: 不改寫呼叫端之 params, 回傳之 x 亦非同一陣列
    it('the returned x is not the array passed in', async function() {
        let p0 = [5]
        let r = await limitBFGS(() => 3, p0)
        r.x[0] = 99
        assert.deepEqual(p0, [5])
    })

})


describe('arrBinarySearchClosest: distances of 1e20 and above', function() {

    //spec(JSDoc @returns): 有數字可搜尋即回最接近者
    it('returns the closest element however far it is', function() {
        assert.deepEqual(arrBinarySearchClosest([1e21], 0), { ind: 0, indSorted: 0, value: 1e21, diff: 1e21 })
        assert.deepEqual(arrBinarySearchClosest([5e25, -3e22, 2e24], 0), { ind: 1, indSorted: 0, value: -3e22, diff: 3e22 })
        assert.deepEqual(arrBinarySearchClosest([1e20], 0), { ind: 0, indSorted: 0, value: 1e20, diff: 1e20 })
    })

    //spec: 差值超過雙精度上限(兩端皆為有效數字)時仍回傳元素, diff 為 Infinity
    it('a distance that overflows still returns an element', function() {
        assert.deepEqual(arrBinarySearchClosest([-1.7e308], 1.7e308), { ind: 0, indSorted: 0, value: -1.7e308, diff: Infinity })
        assert.deepEqual(arrBinarySearchClosest([-1.7e308, 1e300], 1.7e308), { ind: 1, indSorted: 1, value: 1e300, diff: 1.7e308 - 1e300 })
    })

})


describe('_discreteValue: distances of 1e20 and above', function() {

    let dps = (values) => [{ values, n: values.length }]

    //spec: 取最接近之可用值
    it('returns the closest value however far it is', function() {
        assert.deepEqual(_discreteValue(0, 0, dps([1e21])), { ind: 0, value: 1e21 })
        assert.deepEqual(_discreteValue(0, 0, dps([5e25, 2e24, -3e22])), { ind: 2, value: -3e22 })
        assert.deepEqual(_discreteValue(0, 0, dps([1e20, 3e20])), { ind: 0, value: 1e20 })
    })

    //spec: 差值溢位時取第一個候選; 其後有較近者則取較近者
    it('a distance that overflows still returns a value, and a nearer one wins', function() {
        assert.deepEqual(_discreteValue(1.7e308, 0, dps([-1.7e308, -1.6e308])), { ind: 0, value: -1.7e308 })
        assert.deepEqual(_discreteValue(1.7e308, 0, dps([-1.7e308, 1e300])), { ind: 1, value: 1e300 })
    })

    //spec(行為不變): 等距取先出現者; 不能相減之候選不取; 沒有可取者為 null
    it('ties take the first one; candidates that cannot be subtracted are not taken', function() {
        assert.deepEqual(_discreteValue(2, 0, dps([1, 3])), { ind: 0, value: 1 })
        assert.deepEqual(_discreteValue(2, 0, dps(['x', 9])), { ind: 1, value: 9 })
        assert.deepEqual(_discreteValue(2, 0, dps(['x', 'y'])), { ind: null, value: null })
    })

    //spec(README `funFit`): 適應函數收到者恆為可用值; 可用值間距達 1e20 以上之設計變數, 以預設之局部搜尋(由連續值對應至可用值)亦同
    it('omlDE with values more than 1e20 apart: the default local search hands over listed values only', async function() {
        let values = [-3e21, -1e21, 1e21, 5e21]
        let got = new Set()
        let r = await omlDE([{ values, n: 4 }], (x) => {
            got.add(x[0])
            return Math.abs(x[0] - 5e21) / 1e21
        }, { Ng: 5, Np: 6, random: mulberry32(2) })
        assert.deepEqual([...got].filter((v) => !values.includes(v)), [])
        assert.equal(r.bestSolution.ps[0].value, 5e21)
        assert.equal(r.bestSolution.fitness, 0)
    })

})
