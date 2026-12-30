import assert from 'assert/strict'
import omlSA from '../src/omlSA.mjs'
import omlTA from '../src/omlTA.mjs'
import omlDE from '../src/omlDE.mjs'
import omlRGA from '../src/omlRGA.mjs'
import omlHS from '../src/omlHS.mjs'
import omlPSO from '../src/omlPSO.mjs'
import omlACO from '../src/omlACO.mjs'
import sdm from '../src/sdm.mjs'
import _adapterACO from '../src/_adapterACO.mjs'
import _adapterHS from '../src/_adapterHS.mjs'
import _adapterSA from '../src/_adapterSA.mjs'
import _adapterTA from '../src/_adapterTA.mjs'
import { mulberry32 } from './tools/randomKit.mjs'


//規則帳本 rulebook_param.md 之 R-PARAM-15: dps、schema、opt.initSolution 讀取拋錯者, 以固定字串走該函數之失敗通道, 不外洩原錯誤


let fns = { omlSA, omlTA, omlDE, omlRGA, omlHS, omlPSO, omlACO, sdm }
let adapters = { _adapterACO, _adapterHS, _adapterSA, _adapterTA }

//bad, 讀取指定之鍵即拋錯之物件或陣列
let bad = (o, key) => Object.defineProperty(o, key, {
    enumerable: true,
    get() {
        throw new Error('inner detail')
    },
})
let badArr = (key) => new Proxy([1, 2], {
    get(t, k) {
        if (k === key) {
            throw new Error('inner detail')
        }
        return Reflect.get(t, k)
    },
})
let revoked = () => {
    let p = Proxy.revocable([], {})
    p.revoke()
    return p.proxy
}

//counting, 記錄各鍵讀取次數之存取器物件
let counting = (o) => {
    let n = {}
    let r = {}
    Object.keys(o).forEach((key) => {
        n[key] = 0
        Object.defineProperty(r, key, {
            enumerable: true,
            get() {
                n[key]++
                return o[key]
            },
        })
    })
    return { r, n }
}


describe('dps that cannot be read', function() {

    let cases = [
        ['the array itself', () => revoked(), 'invalid dps: must be a non-empty array'],
        ['the length', () => badArr('length'), 'invalid dps: must be readable'],
        ['an element', () => bad([{ values: [1], n: 1 }], 0), 'invalid dps[0]: must be readable'],
        ['a later element', () => bad([{ values: [1], n: 1 }, null], 1), 'invalid dps[1]: must be readable'],
        ['values', () => [bad({ n: 1 }, 'values')], 'invalid dps[0].values: must be readable'],
        ['values as a revoked Proxy', () => [{ values: revoked(), n: 1 }], 'invalid dps[0].values: must be a non-empty array'],
        ['the length of values', () => [{ values: badArr('length'), n: 2 }], 'invalid dps[0].values: must be readable'],
        ['an element of values', () => [{ values: bad([1, 2], 1), n: 2 }], 'invalid dps[0].values: must be readable'],
        ['n', () => [bad({ values: [1] }, 'n')], 'invalid dps[0].n: must be readable'],
    ]
    for (let [name, fn] of Object.entries(fns)) {
        //spec(R-PARAM-15): 以固定字串拒絕, 不呼叫適應函數
        it(`${name}: rejects with a fixed string`, async function() {
            for (let [label, make, msg] of cases) {
                let n = 0
                await assert.rejects(fn(make(), () => n++), (err) => err === msg, label)
                assert.equal(n, 0, label)
            }
        })
    }

    //spec(R-PARAM-15): 各鍵只讀一次, 未宣告之鍵不讀
    it('each declared key is read once and an undeclared key is not read', async function() {
        let { r, n } = counting({ values: [1, 2], n: 2, note: 0 })
        let s = await omlSA([r], (x) => x[0], { Nl: 3, random: mulberry32(1) })
        assert.ok([1, 2].includes(s.bestSolution.fitness))
        assert.deepEqual(n, { values: 1, n: 1, note: 0 })
        assert.ok(await omlSA([bad({ values: [1, 2], n: 2 }, 'note')], (x) => x[0], { Nl: 3 }))
    })

})


describe('opt.initSolution that cannot be read', function() {

    let cases = [
        ['ps', () => bad({ fitness: 1 }, 'ps')],
        ['fitness', () => bad({ ps: [{ ind: 0, value: 1 }] }, 'fitness')],
        ['an element of ps', () => ({ ps: bad([null], 0), fitness: 1 })],
        ['ind', () => ({ ps: [bad({ value: 1 }, 'ind')], fitness: 1 })],
        ['value', () => ({ ps: [bad({ ind: 0 }, 'value')], fitness: 1 })],
        ['another key', () => bad({ ps: [{ ind: 0, value: 1 }], fitness: 1 }, 'note')],
        ['ps as a revoked Proxy', () => ({ ps: revoked(), fitness: 1 })],
    ]
    for (let name of ['omlSA', 'omlTA', 'sdm']) {
        //spec(R-PARAM-15): 與 opt 之其他鍵同一字樣
        it(`${name}: rejects with a fixed string`, async function() {
            for (let [label, make] of cases) {
                let n = 0
                await assert.rejects(fns[name]([{ values: [1, 2], n: 2 }], () => n++, { initSolution: make() }), (err) => err === 'invalid opt.initSolution: must be readable', label)
                assert.equal(n, 0, label)
            }
        })

        it(`${name}: each key is read once, another key stays in the solution`, async function() {
            let { r, n } = counting({ ps: [{ ind: 0, value: 1 }], fitness: '-5', note: 'a' })
            let s = await fns[name]([{ values: [1, 2], n: 2 }], () => 1, { initSolution: r, Nl: 2, random: mulberry32(1) })
            assert.deepEqual(s.bestSolution, { ps: [{ ind: 0, value: 1 }], fitness: -5, note: 'a' })
            assert.deepEqual(n, { ps: 1, fitness: 1, note: 1 })
        })

        //spec(R-PARAM-15): 宣告之鍵不論是否可列舉皆採用, 各只讀一次, 不改寫呼叫端之物件
        it(`${name}: ps and fitness that are not enumerable are used`, async function() {
            for (let hidden of [['ps'], ['fitness'], ['ps', 'fitness']]) {
                let given = { ps: [{ ind: 1, value: 'given' }], fitness: '-5' }
                let n = { ps: 0, fitness: 0 }
                let init = { note: 'a' }
                Object.keys(given).forEach((key) => Object.defineProperty(init, key, {
                    enumerable: !hidden.includes(key),
                    get() {
                        n[key]++
                        return given[key]
                    },
                }))
                let s = await fns[name]([{ values: [1, 2], n: 2 }], () => 1, { initSolution: init, Nl: 2, random: mulberry32(1) })
                assert.deepEqual(s.bestSolution, { ps: [{ ind: 1, value: 2 }], fitness: -5, note: 'a' }, hidden.join())
                assert.deepEqual(n, { ps: 1, fitness: 1 }, hidden.join())
                assert.deepEqual(given, { ps: [{ ind: 1, value: 'given' }], fitness: '-5' }, hidden.join())
            }
        })

        //spec(R-PARAM-15): 不可列舉者讀取拋錯, 與可列舉者同一字樣
        it(`${name}: ps or fitness that is not enumerable and throws rejects with a fixed string`, async function() {
            for (let key of ['ps', 'fitness']) {
                let init = Object.defineProperty({ ps: [{ ind: 0, value: 1 }], fitness: 1 }, key, {
                    enumerable: false,
                    get: () => {
                        throw new Error('inner detail')
                    },
                })
                await assert.rejects(fns[name]([{ values: [1, 2], n: 2 }], () => 1, { initSolution: init }), (err) => err === 'invalid opt.initSolution: must be readable', key)
            }
        })
    }

})


describe('an array whose length is not a positive integer', function() {

    //lenArr, length 為指定值之代理陣列
    let lenArr = (v, arr) => new Proxy(arr, { get: (t, k) => (k === 'length' ? v : Reflect.get(t, k)) })
    let lengths = [
        ['a symbol', Symbol('len'), 'readable'],
        ['an object whose valueOf throws', {
            valueOf() {
                throw new Error('inner detail')
            },
        }, 'readable'],
        ['NaN', NaN, 'a non-empty array'],
        ['a negative number', -1, 'a non-empty array'],
        ['a fraction', 1.5, 'a non-empty array'],
    ]

    for (let [name, fn] of Object.entries(fns)) {
        //spec(R-PARAM-15): 長度之判定亦不外洩原例外; 不是正整數者視同空陣列
        it(`${name}: dps and dps[0].values`, async function() {
            for (let [label, v, desc] of lengths) {
                await assert.rejects(fn(lenArr(v, [{ values: [1], n: 1 }]), () => 1), (err) => err === `invalid dps: must be ${desc}`, `dps, ${label}`)
                await assert.rejects(fn([{ values: lenArr(v, [1, 2]), n: 2 }], () => 1), (err) => err === `invalid dps[0].values: must be ${desc}`, `values, ${label}`)
            }
        })
    }

    for (let [name, make] of Object.entries(adapters)) {
        it(`${name}: schema and schema[0].values`, function() {
            for (let [label, v, desc] of lengths) {
                assert.throws(() => make(lenArr(v, [{ name: 'a', values: [1] }])), (err) => err instanceof Error && err.message === `invalid schema: must be ${desc}`, `schema, ${label}`)
                assert.throws(() => make([{ name: 'a', values: lenArr(v, [1, 2]) }]), (err) => err instanceof Error && err.message === `invalid schema[0].values: must be ${desc}`, `values, ${label}`)
            }
        })
    }

})


describe('schema that cannot be read', function() {

    let cases = [
        ['the array itself', () => revoked(), 'invalid schema: must be a non-empty array'],
        ['the length', () => badArr('length'), 'invalid schema: must be readable'],
        ['an element', () => bad([{ name: 'a', values: [1] }], 0), 'invalid schema[0]: must be readable'],
        ['a later element', () => bad([{ name: 'a', values: [1] }, null], 1), 'invalid schema[1]: must be readable'],
        ['name', () => [bad({ values: [1] }, 'name')], 'invalid schema[0].name: must be readable'],
        ['values', () => [bad({ name: 'a' }, 'values')], 'invalid schema[0].values: must be readable'],
        ['values as a revoked Proxy', () => [{ name: 'a', values: revoked() }], 'invalid schema[0].values: must be a non-empty array'],
        ['the length of values', () => [{ name: 'a', values: badArr('length') }], 'invalid schema[0].values: must be readable'],
        ['an element of values', () => [{ name: 'a', values: bad([1, 2], 1) }], 'invalid schema[0].values: must be readable'],
        ['another key', () => [bad({ name: 'a', values: [1] }, 'note')], 'invalid schema[0]: must be readable'],
    ]
    for (let [name, make] of Object.entries(adapters)) {
        //spec(R-PARAM-15): 同步拋出 Error, 訊息為固定字串
        it(`${name}: throws a fixed message`, function() {
            for (let [label, mk, message] of cases) {
                assert.throws(() => make(mk()), (err) => err instanceof Error && err.message === message, label)
            }
        })

        //spec(R-PARAM-15): 各鍵只讀一次; getSchema 仍含使用端另加之鍵且鍵序不變
        it(`${name}: each key is read once, getSchema keeps the other keys and the order`, function() {
            let { r, n } = counting({ note: 'x', values: [1, 2], name: 'a' })
            let ad = make([r])
            assert.deepEqual(n, { note: 1, values: 1, name: 1 })
            assert.equal(JSON.stringify(ad.getSchema()), '[{"note":"x","values":[1,2],"name":"a"}]')
            let sym = Symbol('s')
            assert.equal(make([{ name: 'a', values: [1], [sym]: 7 }]).getSchema()[0][sym], 7)
        })

        //spec(R-PARAM-15): 宣告之鍵不論是否可列舉皆採用
        it(`${name}: name and values that are not enumerable are used`, function() {
            let s = Object.defineProperties({ note: 'x' }, { name: { value: 'a' }, values: { value: [1, 2] } })
            let ad = make([s])
            assert.deepEqual(ad.getSchema(), [{ note: 'x', name: 'a', values: [1, 2] }])
            assert.ok([1, 2].includes(ad.suggest().a))
        })
    }

})
