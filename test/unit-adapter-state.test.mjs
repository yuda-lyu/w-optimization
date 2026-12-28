import assert from 'assert/strict'
import _adapterACO from '../src/_adapterACO.mjs'
import _adapterSA from '../src/_adapterSA.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import _adapterHS from '../src/_adapterHS.mjs'


//adapter 之內部狀態(規則帳本 R-ADAPTER-01、R-ADAPTER-02、R-ADAPTER-03)
//  S1  feedback 沒有對應之待回饋提案(重複回饋, 或未經 suggest)時, 以 params 為回饋對象, 走正常接受判定; 歷史最佳只會變好
//  S2  params 對應不到候選值者不更新狀態
//  S3  呼叫端改動傳入之 schema, 或改動存取子回傳之物件, 不影響 adapter
//  S4  schema 之名稱可為任意非空字串, 含與 Object.prototype 之成員同名者; params 以自有鍵寫入與讀取


let schema = () => [{ name: 'a', values: [1, 2, 3] }, { name: 'b', values: [10, 20] }]


for (let [name, make, heat] of [
    ['_adapterSA', () => _adapterSA(schema(), { saInitialTemperature: 1e-9, saAlpha: 0.5 }), (ad) => ad.getTemperature()], //溫度極小, 惡化必不接受
    ['_adapterTA', () => _adapterTA(schema(), { taThresholdInitial: 1, taThresholdRatio: 0.5 }), (ad) => ad.getThreshold()],
]) {

    describe(`${name}: feedback without a pending suggestion`, function() {

        //spec(S1): 較差之重複回饋不得取代現解與歷史最佳
        it('a second, worse feedback changes neither the current point nor the best ever', function() {
            let ad = make()
            ad.feedback(ad.suggest(), 5)
            ad.feedback(ad.suggest(), 3)
            let cur = ad.getCurrent()
            let best = ad.getBestEver()
            assert.equal(best.fitness, 3)
            ad.feedback({ a: 3, b: 20 }, 999)
            assert.deepEqual(ad.getCurrent(), cur)
            assert.deepEqual(ad.getBestEver(), best)
        })

        //spec(S1): 較佳者被接受, 指標取自 params
        it('a second, better feedback is accepted at the point given by params', function() {
            let ad = make()
            ad.feedback(ad.suggest(), 5)
            let h0 = heat(ad)
            ad.feedback({ a: 3, b: 10 }, 1)
            assert.deepEqual(ad.getCurrent(), { ind: [2, 0], fitness: 1 })
            assert.deepEqual(ad.getBestEver(), { ind: [2, 0], fitness: 1 })
            assert.equal(heat(ad), h0 * 0.5)
        })

        //spec(S1): 未經 suggest 之第一次回饋同樣取自 params
        it('a first feedback without suggest takes the point given by params', function() {
            let ad = make()
            ad.feedback({ a: 2, b: 20 }, 7)
            assert.deepEqual(ad.getCurrent(), { ind: [1, 1], fitness: 7 })
            assert.deepEqual(ad.getBestEver(), { ind: [1, 1], fitness: 7 })
        })

        //spec(S2): 對應不到候選值(任一鍵)不更新
        it('params that are not among the candidates change nothing', function() {
            let ad = make()
            ad.feedback({ a: 99, b: 10 }, 1)
            assert.equal(ad.getBestEver(), null)
            assert.equal(ad.getCurrent().fitness, null)
            ad.feedback(ad.suggest(), 5)
            let st = [ad.getCurrent(), ad.getBestEver(), heat(ad)]
            for (let p of [{ a: 99, b: 10 }, { a: 1, b: 99 }, { a: 1 }, {}]) {
                ad.feedback(p, 0)
                assert.deepEqual([ad.getCurrent(), ad.getBestEver(), heat(ad)], st, JSON.stringify(p))
            }
        })

        //spec(行為不變): 有待回饋之提案時以該提案為準, 不看 params
        it('with a pending suggestion the suggested point is used, whatever params says', function() {
            let ad = make()
            let p = ad.suggest()
            ad.feedback({ a: 'other', b: 'other' }, 5)
            let s = schema()
            assert.deepEqual(ad.getCurrent(), { ind: [s[0].values.indexOf(p.a), s[1].values.indexOf(p.b)], fitness: 5 })
            let q = ad.suggest()
            ad.feedback({}, 1)
            assert.deepEqual(ad.getCurrent(), { ind: [s[0].values.indexOf(q.a), s[1].values.indexOf(q.b)], fitness: 1 })
        })

    })

}


describe('_adapterSA and _adapterTA: a worse point within the acceptance rule', function() {

    //spec(接受判定): 溫度極高(或門檻極大)時惡化亦接受, 現解換為該提案, 歷史最佳不變
    for (let [name, make] of [
        ['_adapterSA', () => _adapterSA(schema(), { saInitialTemperature: 1e300 })],
        ['_adapterTA', () => _adapterTA(schema(), { taThresholdInitial: 1e300 })],
    ]) {
        it(`${name}: becomes the current point, the best ever stays`, function() {
            let ad = make()
            let s = schema()
            let indOf = (p) => [s[0].values.indexOf(p.a), s[1].values.indexOf(p.b)]
            let p = ad.suggest()
            ad.feedback(p, 5)
            let q = ad.suggest()
            ad.feedback(q, 50)
            assert.deepEqual(ad.getCurrent(), { ind: indOf(q), fitness: 50 })
            assert.deepEqual(ad.getBestEver(), { ind: indOf(p), fitness: 5 })
        })
    }

})


for (let [name, make] of [['_adapterACO', _adapterACO], ['_adapterSA', _adapterSA], ['_adapterTA', _adapterTA], ['_adapterHS', _adapterHS]]) {

    describe(`${name}: schema is copied`, function() {

        let ruin = (s) => {
            s[0].values.length = 0
            s[1].name = 'zz'
            s.pop()
        }
        let check = (ad) => {
            for (let i = 0; i < 30; i++) {
                let p = ad.suggest()
                assert.deepEqual(Object.keys(p), ['a', 'b'])
                assert.ok([1, 2, 3].includes(p.a) && [10, 20].includes(p.b), JSON.stringify(p))
                ad.feedback(p, 100 - i)
            }
            assert.deepEqual(ad.getSchema(), schema())
        }

        //spec(S3)
        it('changing the schema array after creation has no effect', function() {
            let s = schema()
            let ad = make(s, {})
            ruin(s)
            check(ad)
        })

        it('changing what getSchema returned has no effect', function() {
            let ad = make(schema(), {})
            ruin(ad.getSchema())
            check(ad)
        })

        //spec: 候選值為任意值, 維持同一參考(物件候選值仍可對應)
        it('candidate values keep their identity', function() {
            let o1 = { k: 1 }
            let ad = make([{ name: 'a', values: [o1] }], {})
            let p = ad.suggest()
            assert.equal(p.a, o1)
            assert.equal(ad.getSchema()[0].values[0], o1)
        })

    })

}


describe('_adapterHS: feedback without a pending suggestion', function() {

    //spec(S2): 對應不到候選值(任一鍵)不更新, 填滿記憶之前後皆同
    it('params that are not among the candidates change nothing', function() {
        let ad = _adapterHS(schema(), { Ns: 2 })
        let unknown = [{ a: 99, b: 10 }, { a: 1, b: 99 }, { a: 1 }, {}]
        unknown.forEach((p) => ad.feedback(p, 0))
        assert.deepEqual(ad.getMemory(), [])
        ad.feedback({ a: 1, b: 20 }, 2)
        ad.feedback({ a: 3, b: 10 }, 1)
        let m = ad.getMemory()
        assert.equal(m.length, 2)
        for (let p of unknown) {
            ad.feedback(p, 0)
            assert.deepEqual(ad.getMemory(), m, JSON.stringify(p))
        }
        //其後之有效回饋照常取代最差者
        ad.feedback({ a: 2, b: 10 }, 0)
        assert.deepEqual(ad.getMemory(), [{ ind: [1, 0], fitness: 0 }, { ind: [2, 0], fitness: 1 }])
    })

    //spec(行為不變): 有待回饋之提案時以該提案為準, 不看 params; 回饋後提案即失效
    it('with a pending suggestion the suggested point is used once, whatever params says', function() {
        let ad = _adapterHS(schema(), { Ns: 3 })
        let p = ad.suggest()
        ad.feedback({ a: 'other' }, 5)
        let s = schema()
        let first = [{ ind: [s[0].values.indexOf(p.a), s[1].values.indexOf(p.b)], fitness: 5 }]
        assert.deepEqual(ad.getMemory(), first)
        ad.feedback({ a: 'other' }, 4)
        assert.deepEqual(ad.getMemory(), first)
    })

})


for (let [name, make, state] of [
    ['_adapterACO', (s) => _adapterACO(s, { acoAlpha: 0.5 }), (ad) => ad.getPheromones()],
    ['_adapterSA', (s) => _adapterSA(s), (ad) => ad.getBestEver()],
    ['_adapterTA', (s) => _adapterTA(s), (ad) => ad.getBestEver()],
    ['_adapterHS', (s) => _adapterHS(s, { Ns: 1 }), (ad) => ad.getMemory()],
]) {

    describe(`${name}: any non-empty name can be used`, function() {

        let names = ['__proto__', 'constructor', 'toString', 'a.b', ' ', '0']

        //spec(S4): suggest 之結果含全部名稱之自有鍵, 且仍為一般物件
        it('suggest gives an own key for every name', function() {
            let ad = make(names.map((n, i) => ({ name: n, values: [i, i + 100] })))
            for (let k = 0; k < 10; k++) {
                let p = ad.suggest()
                assert.deepEqual(Object.keys(p).sort(), [...names].sort())
                assert.equal(Object.getPrototypeOf(p), Object.prototype)
                names.forEach((n, i) => assert.ok([i, i + 100].includes(p[n]), n))
                ad.feedback(p, 10 - k)
            }
        })

        //spec(S4): 由 params 反查時讀自有鍵, 與名稱為一般字串者結果相同
        it('feedback reads the own key', function() {
            for (let n of names) {
                let a = make([{ name: n, values: [1, 2] }])
                let b = make([{ name: 'plain', values: [1, 2] }])
                a.feedback(JSON.parse(`{${JSON.stringify(n)}:2}`), 4)
                b.feedback({ plain: 2 }, 4)
                assert.deepEqual(state(a), state(b), n)
            }
        })

        //spec(S4): 不是自有鍵者(原型上之成員)不算給了該參數
        it('an inherited member is not a given parameter', function() {
            let ad = make([{ name: 'toString', values: [1, Object.prototype.toString] }])
            let st = state(ad)
            ad.feedback({}, 4)
            assert.deepEqual(state(ad), st)
        })

    })

}


describe('accessors return copies', function() {

    //spec(S3)
    it('_adapterACO.getPheromones', function() {
        let ad = _adapterACO(schema(), { acoAlpha: 0.5 })
        ad.feedback({ a: 1, b: 20 }, 2)
        let p = ad.getPheromones()
        assert.deepEqual(p, [[0.25, 0, 0], [0, 0.25]])
        p[0][0] = 9
        p.pop()
        assert.deepEqual(ad.getPheromones(), [[0.25, 0, 0], [0, 0.25]])
    })

    it('_adapterHS.getMemory', function() {
        let ad = _adapterHS(schema(), { Ns: 2 })
        ad.feedback({ a: 1, b: 20 }, 2)
        ad.feedback({ a: 3, b: 10 }, 1)
        let expect = [{ ind: [2, 0], fitness: 1 }, { ind: [0, 1], fitness: 2 }]
        let m = ad.getMemory()
        assert.deepEqual(m, expect)
        m[0].ind[0] = 9
        m[0].fitness = -5
        m.pop()
        assert.deepEqual(ad.getMemory(), expect)
    })

})
