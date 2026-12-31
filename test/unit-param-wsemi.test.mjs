import assert from 'assert'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import limitBFGS from '../src/limitBFGS.mjs'
import { kNum, kPint, kFun, parseOpt, chkValue } from '../src/_checkParam.mjs'
import { kDps } from '../src/_validateDps.mjs'


//判定、opt 讀取與取亂數改用 wsemi(chkValue、chkValues、iseint、getOptReader、randomIntRange、randomIntsNdpRange)之行為案與靜態守門(規則帳本 R-PARAM 共用檢測實作、R-RANDOM-04)
//  數字(下溢字串、線性時間)、整數、函數與字串之行為見 unit-param-checkParam; 改用 chkValue / chkValues 後之邊界行為亦見該檔
//  本檔: dps[i].n 之判定與只讀一次、parseOpt 不另出警告、limitBFGS 梯度範數(O9)、原始碼靜態守門


describe('dps[i].n (wsemi iseint)', function() {

    //spec(O2): n 為字串時轉換後須無精度遺失
    it('a string n that loses precision is invalid; a lossless string is converted', function() {
        for (let n of ['1.0000000000000001', '1.00000000000000000001']) {
            let r = chkValue([{ values: [1], n }], 'dps', kDps)
            assert.ok(r.ok === false && r.msg === 'invalid dps[0].n: must be a positive integer', `n=${n}`)
        }
        for (let [n, e] of [['1.0', 1], ['1e0', 1], [' 1 ', 1], ['01', 1], [1, 1]]) {
            let r = chkValue([{ values: [1], n }], 'dps', kDps)
            assert.ok(r.ok === true && r.v[0].n === e && r.v[0].n === Number(r.v[0].n), `n=${n}`)
        }
    })

    //spec(K4 檢測之值即使用之值): n 為存取器時, 判定與取值用同一次讀取(其後讀取之值不被採用)
    it('a getter n: the value judged is the value used (later reads are not used)', function() {
        let reads = 0
        let dp = { values: [1, 2, 3] }
        Object.defineProperty(dp, 'n', {
            enumerable: true,
            get() {
                reads++
                return reads === 1 ? '3' : 99
            },
        })
        let r = chkValue([dp], 'dps', kDps)
        assert.ok(r.ok === true && r.v[0].n === 3, 'the first read gives 3 and it is the value used')
    })

})


describe('parseOpt (wsemi getOptReader)', function() {

    //getOptReader 於 opt.debug 為 true 時會對 rd() 之無效值出警告; parseOpt 只用 status/read/strictFun(不警告), 無效值以錯誤字串回報, 故不重複警告. 未宣告之鍵另有提示, 見 unit-option-debug
    it('opt.debug: true produces no console output for declared keys, valid or invalid', function() {
        let warns = []
        let origWarn = console.warn
        let origLog = console.log
        console.warn = (...a) => warns.push(a)
        console.log = (...a) => warns.push(a)
        try {
            let decl = { n: [kPint, 10], f: [kFun, undefined], x: [kNum, 1], random: [kFun, undefined] }
            parseOpt({ debug: true, n: 5, x: '2' }, decl)
            parseOpt({ debug: true, n: 0 }, decl)
            parseOpt({ debug: true, random: 'abc' }, decl)
            parseOpt({ debug: true, funLog: () => warns.push('funLog'), n: 'abc' }, decl)
        }
        finally {
            console.warn = origWarn
            console.log = origLog
        }
        assert.ok(warns.length === 0, 'no output expected')
    })

    //debug 之存取器拋錯不影響解析(getOptReader 視為未給)
    it('a throwing accessor on opt.debug does not affect the parse', function() {
        let opt = { n: 5 }
        Object.defineProperty(opt, 'debug', {
            enumerable: true,
            get() {
                throw new Error('x')
            },
        })
        let r = parseOpt(opt, { n: [kPint, 10] })
        assert.ok(r.err === '' && r.o.n === 5)
    })

    //宣告表為空物件: 不讀任何鍵, 回傳空物件
    it('an empty declaration gives an empty object for any opt', function() {
        for (let opt of [undefined, null, {}, 'abc', 5, [], { a: 1 }]) {
            let r = parseOpt(opt, {})
            assert.ok(r.err === '' && Object.keys(r.o).length === 0)
        }
    })

})


describe('limitBFGS: the norm of the gradient must be a valid number (wsemi isenum)', function() {

    //spec(O9): 梯度範數為 NaN 或 Infinity 時視為未收斂(lodash isNumber 對兩者皆為 true, 舊式會續行迭代)
    it('a NaN gradient (the fitness function returns NaN) rejects as unconverged without further iterations', async function() {
        let calls = 0
        let err = null
        try {
            await limitBFGS(() => {
                calls++
                return NaN
            }, [1], { maxIterations: 3 })
        }
        catch (e) {
            err = e
        }
        assert.strictEqual(err, 'the norm of the gradient was unconverged')
        assert.strictEqual(calls, 2, 'only the initial gradient evaluation (2 calls for 1 variable) is made')
    })

    it('an Infinity gradient (a step into a penalty region) rejects as unconverged', async function() {
        let err = null
        try {
            await limitBFGS((v) => (v[0] > 1 ? Infinity : v[0] ** 2), [1], { maxIterations: 3 })
        }
        catch (e) {
            err = e
        }
        assert.strictEqual(err, 'the norm of the gradient was unconverged')
    })

    //spec(不改變有效輸入之結果): 有限梯度照常收斂
    it('a finite gradient converges to the minimum', async function() {
        let r = await limitBFGS((v) => (v[0] - 3) ** 2 + (v[1] + 1) ** 2, [1, 1])
        assert.deepStrictEqual(r, { count: 55, y: 3.626099507146857e-18, x: [3.0000000013464954, -1.0000000013464954] })
    })

})


//原始碼靜態守門(只作補強, 不取代上列行為案): 去除註解後以識別字比對; 盲點: 以字串拼接組出之識別字、動態取用(dynamic import)不在掃描範圍; 偏向多報(字串或正規式內含相同字樣亦命中)
let fdSrc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src')

function strip(c) {
    return c.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/.*$/gm, '')
}

function code(fn) {
    return strip(fs.readFileSync(path.resolve(fdSrc, fn), 'utf8').replace(/\r\n/g, '\n'))
}

function count(c, re) {
    let m = c.match(re)
    return m === null ? 0 : m.length
}

describe('source guard: judgement through wsemi (rulebook R-PARAM 共用檢測實作)', function() {

    //掃描器自測: 抓得到舊式寫法, 不計註解內者
    it('self-test of the scanner: legacy fixtures are found, comments are ignored', function() {
        let fx = strip('let a = Number.isSafeInteger(n) // Number.isSafeInteger in a comment\n/* reNumStr */\nlet b = typeof v === \'function\'\nlet c = reNumStr.test(s)\n')
        assert.strictEqual(count(fx, /Number\.isSafeInteger/g), 1)
        assert.strictEqual(count(fx, /typeof \w+ === 'function'/g), 1)
        assert.strictEqual(count(fx, /\breNumStr\b/g), 1)
    })

    //spec(跨套件規格〈輸入參數之檢測機制〉§7): 單值與資料陣列之判定經 wsemi chkValue、chkValues, 本檔不另寫種類判定
    it('_checkParam.mjs: judges single values by wsemi chkValue and arrays by wsemi chkValues; no hand-written kind judgement or direct opt[key] read', function() {
        let c = code('_checkParam.mjs')
        for (let [n, f] of [['isenum', 'isenum'], ['getOptReader', 'getOptReader'], ['wsemiChkValue', 'chkValue'], ['wsemiChkValues', 'chkValues']]) {
            assert.strictEqual(count(c, new RegExp(`^import ${n} from 'wsemi/src/${f}\\.mjs'$`, 'm')), 1, `import of ${f}`)
        }
        assert.strictEqual(count(c, /\breNumStr\b/g), 0, 'hand-written number regex')
        assert.strictEqual(count(c, /Number\.isSafeInteger/g), 0, 'Number.isSafeInteger')
        assert.strictEqual(count(c, /typeof \w+ === '(function|boolean)'/g), 0, 'typeof function/boolean judgement')
        assert.strictEqual(count(c, /typeof \w+ === 'string' && \w+\.length > 0/g), 0, 'typeof string and length judgement')
        assert.strictEqual(count(c, /\b(isPlainObj|iseint|isestr)\b|Array\.isArray/g), 0, 'predicates that duplicate chkValue / chkValues')
        assert.strictEqual(count(c, /\bopt\[key\]/g), 0, 'direct read of opt[key]')
        assert.strictEqual(count(c, /\bgetOptReader\(/g), 1, 'one reader per parseOpt')
        assert.strictEqual(count(c, /\bwsemiChkValue\(/g), 1, 'one call for single values')
        assert.strictEqual(count(c, /\bwsemiChkValues\(/g), 1, 'one call for arrays')
        assert.strictEqual(count(c, /\bisenum\(/g), 1, 'isenum: toNum only (kNumOr, kFit)')
        assert.strictEqual(count(c, /\brd\.strictFun\(key\)/g), 1, 'the strict key reads through rd.strictFun')
        assert.strictEqual(count(c, /\bisfun\b/g), 0, 'no own judgement of functions')
    })

    //spec(跨套件規格〈輸入參數之檢測機制〉§7、〈函數歸屬與數值計算來源〉): 給 opt.random 時取整數經 wsemi, 本檔不另寫公式
    it('_random.mjs: integer draws are wsemi randomIntRange / randomIntsNdpRange with opt.random (no own formula or shuffle)', function() {
        let c = code('_random.mjs')
        assert.strictEqual(count(c, /Math\.floor/g), 0, 'own scaling formula')
        assert.strictEqual(count(c, /\bfor\s*\(/g), 0, 'own shuffle loop')
        assert.strictEqual(count(c, /\brandomIntRange\(lo, hi, o\)/g), 1)
        assert.strictEqual(count(c, /\brandomIntsNdpRange\(lo, hi, n, o\)/g), 1)
    })

    it('_validateDps.mjs: dps[i].n is judged by iseint (no toNum, no Number.isSafeInteger)', function() {
        let c = code('_validateDps.mjs')
        assert.strictEqual(count(c, /^import iseint from 'wsemi\/src\/iseint\.mjs'$/gm), 1)
        assert.strictEqual(count(c, /\biseint\(/g), 1)
        assert.strictEqual(count(c, /\btoNum\b/g), 0)
        assert.strictEqual(count(c, /Number\.isSafeInteger/g), 0)
    })

    it('_localSearch.mjs: SA/TA scale derived through _fitnessScale only (no bare Math.max(currentBest.fitness * 0.05, 1))', function() {
        let c = code('_localSearch.mjs')
        assert.strictEqual(count(c, /Math\.max\(currentBest\.fitness/g), 0)
        assert.strictEqual(count(c, /\b_fitnessScale\(currentBest\.fitness\)/g), 2, 'two call sites: SA temperature and TA threshold')
        assert.strictEqual(count(c, /\bisenum\(fitness\)/g), 1)
    })

    it('limitBFGS.mjs: the gradient norm is judged by isenum (lodash isNumber stays only for the step size)', function() {
        let c = code('limitBFGS.mjs')
        assert.strictEqual(count(c, /\bisenum\(convergence\)/g), 1)
        assert.strictEqual(count(c, /\bisNumber\(convergence\)/g), 0)
        assert.strictEqual(count(c, /\bisNumber\(stepsize\)/g), 1, 'D class (rulebook): kept')
    })

})
