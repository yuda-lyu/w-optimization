import assert from 'assert/strict'
import _pickByWeights from '../src/_pickByWeights.mjs'
import { _createPheromone, _updatePheromone } from '../src/_pheromone.mjs'
import _adapterACO from '../src/_adapterACO.mjs'
import omlACO from '../src/omlACO.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//費洛蒙與加權挑選(規則帳本 R-FIT-03)
//  P1  有限之適應值, 費洛蒙恆為有限值, 較佳者沉積較多
//  P2  沉積值未溢位者(適應值約 -709 以上)依原式, 逐位不變
//  P3  沉積值溢位後改存相對值, 同列之比例仍為 exp(適應值之差)
//  P4  權重總和超過雙精度上限時仍依比例挑選; 含無限大之權重時只在無限大者之間挑
//  P5  不改變任何值之更新(更新率為 0, 或索引皆不在範圍內)不改變狀態


describe('_pickByWeights: weights whose sum exceeds the double range', function() {

    //spec(P4)
    it('finite weights with an overflowing sum are picked in proportion', function() {
        let w = [1e308, 1e308, 0, 1e308, 1e308]
        assert.deepEqual([0, 0.24, 0.26, 0.49, 0.51, 0.74, 0.76, 0.99].map((r) => _pickByWeights(w, r)), [0, 0, 1, 1, 3, 3, 4, 4])
        assert.deepEqual([0.32, 0.34, 0.99].map((r) => _pickByWeights([0.8e308, 1.6e308], r)), [0, 1, 1])
    })

    it('infinite weights: only the infinite ones are picked, evenly', function() {
        assert.deepEqual([0, 0.5, 0.99].map((r) => _pickByWeights([Infinity, 0, 0], r)), [0, 0, 0])
        assert.deepEqual([0, 0.49, 0.51, 0.99].map((r) => _pickByWeights([5, Infinity, 3, Infinity, 1e308], r)), [1, 1, 3, 3])
    })

    it('zero, negative and NaN weights are still skipped', function() {
        assert.deepEqual([0, 0.49, 0.51, 0.99].map((r) => _pickByWeights([-Infinity, 1.5e308, NaN, 1.5e308, -1], r)), [1, 1, 3, 3])
    })

})


describe('_updatePheromone', function() {

    let dep = (f) => (f >= 1 ? 1 / f : Math.exp(1 - f))
    let feed = (fs, ratio, n = fs.length) => {
        let p = _createPheromone([n])
        fs.forEach((f, i) => _updatePheromone(p, [i], ratio, f, dep(f)))
        return p.values[0]
    }

    it('starts with zeros of the given lengths', function() {
        assert.deepEqual(_createPheromone([2, 3]).values, [[0, 0], [0, 0, 0]])
    })

    //spec(P2): 原式 (1 - r) * 舊值 + r * 沉積值, 於測試內另行計算
    it('is the plain convex combination while no deposit overflows', function() {
        let p = _createPheromone([3, 2])
        let e = [[0, 0, 0], [0, 0]]
        for (let [i, j, f] of [[0, 0, 4], [2, 1, 49], [1, 1, 49], [2, 1, 0.5], [0, 1, -700], [1, 0, 1], [0, 1, 1e300], [2, 0, Infinity]]) {
            _updatePheromone(p, [i, j], 0.3, f, dep(f))
            e[0][i] = (1 - 0.3) * e[0][i] + 0.3 * dep(f)
            e[1][j] = (1 - 0.3) * e[1][j] + 0.3 * dep(f)
        }
        assert.deepEqual(p.values, e)
        assert.equal(p.logScale, 0)
    })

    //spec(P2): 沉積值未曾溢位者用呼叫端所算之值, 不另以指數重算(兩式捨入不同, 重算即改變固定種子之結果). 更新率 1 時新值即為沉積值
    it('without overflow the deposit given by the caller is used bit for bit', function() {
        let table = [
            ...[3, 6, 7, 49].map((f) => [f, 1 / f, Math.exp(-Math.log(f))]),
            ...[-19.5, -8, -1].map((f) => [f, 1 / (Math.exp(f) / Math.exp(1)), Math.exp(1 - f)]),
        ]
        for (let [f, given, recomputed] of table) {
            assert.notEqual(given, recomputed, `premise: the two formulas round differently at ${f}`)
            let p = _createPheromone([1])
            _updatePheromone(p, [0], 1, f, given)
            assert.equal(p.values[0][0], given, `fitness ${f}`)
        }
    })

    it('indices outside a row are skipped', function() {
        let p = _createPheromone([2, 2])
        _updatePheromone(p, [-1, 2], 0.5, 2, 0.5)
        assert.deepEqual(p.values, [[0, 0], [0, 0]])
    })

    //spec(P1, P3): 比例為 exp(適應值之差), 與先後次序無關
    it('overflowing deposits keep the ratio exp(difference), in either order', function() {
        let ratio = (fs) => {
            let v = feed(fs, 0.1)
            assert.ok(v.every((x) => Number.isFinite(x) && x > 0), JSON.stringify(v))
            return Math.log(v[0] / v[1])
        }
        for (let [fa, fb] of [[-705, -715], [-715, -705], [-1000, -1003], [-1003, -1000], [-5000, -5300], [-5300, -5000]]) {
            assert.ok(Math.abs(ratio([fa, fb]) - (fb - fa)) < 1e-9, `${fa}, ${fb}: ${ratio([fa, fb])}`)
        }
    })

    //spec(P3): 適應值差使縮放倍數本身小到 0 或次正規數, 而縮放後之值仍可表示者, 比例不變
    it('the ratio also holds when the rescale factor itself underflows', function() {
        for (let [fa, fb] of [[-708, -750], [-708, -745], [-700, -720], [-708, -1300]]) {
            let v = feed([fa, fb], 1)
            assert.equal(v[1], 1)
            assert.ok(Math.abs(Math.log(v[0]) - (fb - fa)) < 1e-9, `${fa}, ${fb}: ${v[0]}`)
        }
        assert.deepEqual(feed([-708, -3000], 1), [0, 1])
    })

    //spec(P3): 改存相對值後, 適應值不小於 1 者之沉積值(1 / f)亦在同一尺度
    it('a fitness of 1 or more keeps its place after the rescale', function() {
        let v = feed([-710, 2, 8], 0.5)
        assert.ok(Math.abs(v[1] / v[2] - 4) < 1e-9, `${v[1] / v[2]}`)
        assert.ok(Number.isFinite(v[0]) && v[0] > v[1] && v[2] > 0, JSON.stringify(v))
    })

    //spec(P3): 分界 1 之兩側各依其式: 1 以上為 1 / f, 未滿 1 為 exp(1 - f)
    it('after the rescale the deposits on both sides of fitness 1 follow their own formula', function() {
        for (let [fa, fb] of [[1.5, 6], [0.5, 3], [0, 0.5], [1, 2]]) {
            let v = feed([-710, fa, fb], 0.5)
            let want = dep(fa) / dep(fb)
            assert.ok(Math.abs(v[1] / v[2] / want - 1) < 1e-9, `${fa}, ${fb}: ${v[1] / v[2]} / ${want}`)
        }
    })

    it('the update ratio 0 and 1 stay finite, and an infeasible point deposits nothing', function() {
        assert.deepEqual(feed([-2000, -1000], 0), [0, 0])
        assert.ok(feed([-1000, -2000], 1).every((x) => Number.isFinite(x)))
        let p = _createPheromone([2])
        _updatePheromone(p, [0], 0.5, -2000, Infinity)
        _updatePheromone(p, [1], 0.5, Infinity, 0)
        assert.deepEqual(p.values, [[0.5, 0]])
    })

    //spec(P5): 更新率為 0, 或沒有任何索引在範圍內者, 狀態(各值與尺度)完全不變, 其後之沉積與未曾更新者相同
    it('an update that changes no value leaves the scale unchanged too', function() {
        for (let [inds, ratio] of [[[0, 1], 0], [[-1, -1], 0.5], [[2, 5], 0.5]]) {
            for (let before of [[], [[[0, 1], 0.5, 3]], [[[0, 1], 0.5, -900]]]) {
                let a = _createPheromone([2, 2])
                let b = _createPheromone([2, 2])
                before.forEach(([i, r, f]) => {
                    _updatePheromone(a, i, r, f, dep(f))
                    _updatePheromone(b, i, r, f, dep(f))
                })
                _updatePheromone(a, inds, ratio, -2000, Infinity)
                assert.deepEqual(a, b)
                _updatePheromone(a, [1, 0], 0.5, 20, dep(20))
                _updatePheromone(b, [1, 0], 0.5, 20, dep(20))
                assert.deepEqual(a, b)
            }
        }
        //只要有一個索引在範圍內即為有效更新
        let p = _createPheromone([2, 2])
        _updatePheromone(p, [-1, 1], 0.5, -2000, Infinity)
        assert.deepEqual(p, { values: [[0, 0], [0, 0.5]], logScale: 2001 })
    })

    it('the lowest finite fitness stays finite', function() {
        let v = feed([-1e308, -Number.MAX_VALUE, -3], 0.5)
        assert.ok(v.every((x) => Number.isFinite(x)), JSON.stringify(v))
        assert.equal(v.indexOf(Math.max(...v)), 1)
    })

})


describe('_adapterACO: very negative fitness', function() {

    //spec(P1): 只開發時抽中最佳者(權重為其餘之 e^500 倍)
    it('the best candidate is suggested, not the last one', function() {
        let ad = _adapterACO([{ name: 'a', values: ['x', 'y', 'z'] }], { acoExploitationRate: 1 })
        ad.feedback({ a: 'x' }, -1500)
        ad.feedback({ a: 'y' }, -2000)
        ad.feedback({ a: 'z' }, -1000)
        let p = ad.getPheromones()[0]
        assert.ok(p.every((v) => Number.isFinite(v)), JSON.stringify(p))
        assert.ok(p[1] > p[0] && p[0] >= p[2], JSON.stringify(p))
        for (let i = 0; i < 50; i++) {
            assert.equal(ad.suggest().a, 'y')
        }
    })

    //spec(檔頭〈suggest〉): 探索只選尚無費洛蒙之候選值; 開發只選有費洛蒙者
    it('exploration picks candidates without pheromone, exploitation those with it', function() {
        for (let [rate, want] of [[0, ['w', 'y']], [1, ['x', 'z']]]) {
            let ad = _adapterACO([{ name: 'a', values: ['w', 'x', 'y', 'z'] }], { acoExploitationRate: rate })
            ad.feedback({ a: 'x' }, 2)
            ad.feedback({ a: 'z' }, 2)
            let got = new Set()
            for (let i = 0; i < 200; i++) {
                got.add(ad.suggest().a)
            }
            assert.deepEqual([...got].sort(), want)
        }
    })

    it('unknown candidates in params are skipped', function() {
        let ad = _adapterACO([{ name: 'a', values: [1, 2] }, { name: 'b', values: [1, 2] }], { acoAlpha: 1 })
        ad.feedback({ a: 9, b: 2 }, 2)
        assert.deepEqual(ad.getPheromones(), [[0, 0], [0, 0.5]])
    })

})


describe('omlACO: shifting the fitness by a constant', function() {

    //spec(P3): 適應值恆小於 1 時沉積值為 exp(1 - f), 全部加減同一常數不改變權重之比例, 故同種子之路徑相同.
    //平移 -400 之沉積值為有限(走原式), 平移 -5000 則溢位(走相對值); 適應值取整數, 平移為精確運算
    it('the path with overflowing deposits equals the path with finite deposits', async function() {
        let axis = Array.from({ length: 12 }, (_, i) => i)
        let dps = [{ values: axis, n: 12 }, { values: axis, n: 12 }]
        for (let seed of [1, 2, 3]) {
            let go = async (shift) => {
                let calls = []
                let r = await omlACO(dps, (x) => {
                    calls.push(x.join(','))
                    return (x[0] - 4) ** 2 + (x[1] - 7) ** 2 + shift
                }, { Nl: 12, Na: 10, LocalSearchMethod: 'None', random: mulberry32(seed) })
                return { calls, best: r.bestSolution.fitness - shift, stop: r.stopMode }
            }
            let a = await go(-400)
            assert.ok(new Set(a.calls).size > 20, 'premise: many distinct points')
            assert.deepEqual(await go(-5000), a, `seed ${seed}`)
        }
    })

})
