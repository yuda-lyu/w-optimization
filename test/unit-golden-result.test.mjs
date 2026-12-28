import assert from 'assert/strict'
import goldenSection from '../src/goldenSection.mjs'
import goldenSectionLiberate from '../src/goldenSectionLiberate.mjs'
import limitBFGS from '../src/limitBFGS.mjs'


//規則帳本 rulebook_search.md 之 R-GOLDEN-01: 有無結果以區間是否收斂判定, 適應值非數字者無結果


let PHI = 2 / (1 + Math.sqrt(5))


describe('goldenSection: a result is given when the interval has converged', function() {

    //spec(JSDoc): 起始區間已不大於 minTolerance 者即為收斂, 與 maxIterations 無關; 不縮減, 只評估 4 點
    it('an interval already within minTolerance gives a result for any maxIterations', async function() {
        for (let maxIterations of [1, 2, 3, 100]) {
            let n = 0
            let r = await goldenSection((x) => {
                n++
                if (n > 4) {
                    throw new Error('evaluated more than 4 points')
                }
                return (x - 2) ** 2
            }, 2 - 1e-9, 2 + 1e-9, { maxIterations })
            assert.ok(r !== null, `maxIterations ${maxIterations}`)
            assert.equal(r.count, 4)
            assert.ok(Math.abs(r.x - 2) <= 1e-9)
        }
    })

    //spec(JSDoc): 至多縮減 maxIterations - 1 次; 恰於最後一次收斂者有結果, 少一次即為 null
    it('convergence at the last allowed reduction gives a result, one reduction fewer gives null', async function() {
        for (let k of [1, 2, 7]) {
            //寬度為 1, 縮減 k 次後為 PHI^k, 收斂門檻取在第 k 次與第 k-1 次之間
            let minTolerance = (PHI ** k + PHI ** (k - 1)) / 2
            let f = (x) => (x - 0.3) ** 2
            let r = await goldenSection(f, 0, 1, { minTolerance, maxIterations: k + 1 })
            assert.ok(r !== null, `k ${k}`)
            assert.equal(r.count, 4 + k)
            //與上限充足時之結果相同
            assert.deepEqual(r, await goldenSection(f, 0, 1, { minTolerance, maxIterations: 100 }))
            assert.equal(await goldenSection(f, 0, 1, { minTolerance, maxIterations: k }), null)
        }
    })

    //spec(JSDoc): 區間寬度等於 minTolerance 即為收斂
    it('an interval exactly as wide as minTolerance has converged', async function() {
        assert.equal((await goldenSection((x) => x, 0, 0.5, { minTolerance: 0.5, maxIterations: 1 })).count, 4)
    })

})


describe('goldenSection: a fitness that is not a number', function() {

    //spec(JSDoc): 收斂時兩內點之適應值非數字(含 NaN)者為 null
    it('NaN gives null, not { y: NaN }', async function() {
        assert.equal(await goldenSection(() => NaN, 0, 1), null)
        assert.equal(await goldenSection(async () => NaN, 0, 1), null)
        assert.equal(await goldenSection(() => undefined, 0, 1), null)
        assert.equal(await goldenSection(() => '1', 0, 1), null)
    })

    //spec(JSDoc): 起始範圍之寬度超出數值上限而算不出位置者亦為 null, 即使適應函數對 NaN 仍給數字
    it('a range so wide that no position can be computed gives null, not { x: NaN }', async function() {
        assert.equal(await goldenSection(() => 5, -1.7e308, 1.7e308), null)
        assert.notEqual(await goldenSection(() => 5, -8e307, 8e307, { maxIterations: 5000 }), null)
    })

    //spec(JSDoc): 只有一個內點為 NaN 亦同(區間寬度已收斂, 不縮減)
    it('NaN at only one of the two inner points gives null', async function() {
        let xs = []
        await goldenSection((x) => {
            xs.push(x)
            return 1
        }, 0, 1, { minTolerance: 2 })
        for (let k of [0, 1]) {
            assert.equal(await goldenSection((x) => (x === xs[k] ? NaN : 1), 0, 1, { minTolerance: 2 }), null, `inner point ${k}`)
        }
    })

    //spec(JSDoc): 只有一個內點為非數字亦同, 不以字串相接之結果充當平均
    it('a numeric string at only one of the two inner points gives null', async function() {
        let xs = []
        await goldenSection((x) => {
            xs.push(x)
            return 1
        }, 0, 1, { minTolerance: 2 })
        for (let k of [0, 1]) {
            assert.equal(await goldenSection((x) => (x === xs[k] ? '1' : 1), 0, 1, { minTolerance: 2 }), null, `inner point ${k}`)
        }
    })

    //spec(JSDoc): 兩內點為相反之無限大時平均為 NaN, 亦無結果; 同為 Infinity 者照舊回傳
    it('Infinity and -Infinity at the inner points give null, both Infinity is returned as before', async function() {
        assert.equal(await goldenSection((x) => (x < 0.5 ? Infinity : -Infinity), 0, 1, { minTolerance: 2 }), null)
        assert.deepEqual(await goldenSection(() => Infinity, 0, 1, { minTolerance: 2 }), { count: 4, y: Infinity, x: 0.5 })
    })

    //spec(JSDoc): 途中經過 NaN 而收斂處為數字者仍有結果(行為不變)
    it('NaN met on the way does not matter when the converged points are numbers', async function() {
        let f = (x) => (x < 0.2 ? NaN : (x - 0.7) ** 2)
        let r = await goldenSection(f, 0, 1)
        assert.ok(Math.abs(r.x - 0.7) < 1e-6)
        assert.ok(r.y >= 0 && r.y < 1e-12)
    })

})


describe('goldenSection: y is the mean of the fitness at the two inner points', function() {

    //spec(JSDoc): y 為收斂區間兩內點適應值之平均, 不是 x 處之適應值
    it('y is the mean of the two inner points, not fun(x)', async function() {
        let f = (x) => (x - 0.5) ** 2
        let r = await goldenSection(f, 0, 1, { minTolerance: 2 })
        assert.equal(r.x, 0.5)
        assert.equal(r.y, 0.5 * (f(1 - PHI) + f(PHI)))
        assert.ok(r.y > f(r.x))
    })

})


describe('functions built on goldenSection', function() {

    //spec(JSDoc): goldenSection 無結果者 goldenSectionLiberate 亦 resolve 為 null
    it('goldenSectionLiberate: null when not converged or the fitness is NaN, a result otherwise', async function() {
        let f = (x) => (x - 3) ** 2
        assert.equal(await goldenSectionLiberate(f, 0, { maxIterations: 2 }), null)
        assert.equal(await goldenSectionLiberate(f, 0, { min: -10, max: 10, maxIterations: 2 }), null)
        assert.equal(await goldenSectionLiberate(() => NaN, 0, { min: 0, max: 1 }), null)
        let r = await goldenSectionLiberate(f, 0, { min: -10, max: 10 })
        assert.deepEqual(r, await goldenSection(f, -10, 10))
    })

    //spec(JSDoc): limitBFGS 於方向搜尋無結果時以固定字串拒絕
    it('limitBFGS: rejects with its fixed message when the line search has no result', async function() {
        //起點之梯度正常, 其後沿搜尋方向皆為 NaN
        let n = 0
        await assert.rejects(limitBFGS((p) => {
            n++
            return n <= 2 ? p[0] : NaN
        }, [0]), (err) => err === 'can not find approximate stepsize')
    })

})
