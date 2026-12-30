import isPlainObj from 'wsemi/src/isPlainObj.mjs'
import iseint from 'wsemi/src/iseint.mjs'
import setOwnKey from 'wsemi/src/setOwnKey.mjs'
import { kCustom, chkValue, kFit, kStr } from './_checkParam.mjs'
import _cloneSolution from './_cloneSolution.mjs'


//讀取拋錯之處置(規則帳本 R-PARAM-15): dps、schema、opt.initSolution 由使用端給之物件組成, 讀取其鍵、元素或長度可能拋錯(存取器、Proxy)
//  - 以固定字串 `invalid <名稱>: must be readable` 回報(字樣同 _checkParam 之 opt 各鍵), 不外洩原錯誤
//  - 判定是否為陣列即拋錯者(已撤銷之 Proxy)視為非陣列, 同一般物件之判定
//  - 各鍵只讀一次, 檢測之值即使用之值


//fail, 檢測不通過之回傳
function fail(name, desc) {
    return { ok: false, v: undefined, msg: `invalid ${name}: must be ${desc}` }
}


//tryRead, 執行讀取, 回傳 { ok, v }; 拋錯者 ok 為 false
function tryRead(fn) {
    try {
        return { ok: true, v: fn() }
    }
    catch (err) {
        return { ok: false, v: undefined }
    }
}


//readArr, 檢測非空陣列並讀取其長度, 回傳 { ok, v, msg }, v為長度; 代理之 length 可為任意值, 比較亦可能拋錯, 故讀取與判定在同一個 tryRead 內, 不是正整數者視同空陣列
function readArr(arr, name) {
    if (!tryRead(() => Array.isArray(arr)).v) {
        return fail(name, 'a non-empty array')
    }
    let r = tryRead(() => {
        let n = arr.length
        return n > 0 && Number.isInteger(n) ? n : 0
    })
    if (!r.ok) {
        return fail(name, 'readable')
    }
    if (r.v === 0) {
        return fail(name, 'a non-empty array')
    }
    return { ok: true, v: r.v, msg: '' }
}


//_validateDps, 檢測 dps 是否符合不變式, 回傳 { ok, v, msg }(同 _checkParam 之 chkValue)
//dps = [{ values: [...可用值], n: 總數量 }, ...]
//核心不變式: n === values.length, 即 n 是 values 的數量(非「切分數」也非「上界」)
//
//常見錯誤: caller 寫 `{ values: w.rang(s,e,N), n: N }`
//  w.rang(s,e,N) 是「切 N 段、回 N+1 點」, caller 把 N 當點數就會違反 n===values.length
//  正確: `{ values: w.rang(s,e,N), n: N+1 }` 或 `{ values: w.rang(s,e,N-1), n: N }`
//
//種類(dspec 輸入參數之檢測機制):
//  dps                非空陣列, 各元素為一般物件
//  dps[i].values      非空陣列, 元素為設計變數之可用值(任意值, 由 funFit 自行解讀, 不檢)
//  dps[i].n           N2 正整數(數字字串轉換後使用, 回傳之 v 為新陣列且 n 已為數值, 不改寫呼叫端之 dps)
//
//訊息不回顯輸入值(dspec §6), 僅含名稱與索引
function _validateDps(dps, name = 'dps') {

    let ra = readArr(dps, name)
    if (!ra.ok) {
        return ra
    }

    let vs = []
    for (let i = 0; i < ra.v; i++) {
        let ni = `${name}[${i}]`

        let rdp = tryRead(() => dps[i])
        if (!rdp.ok) {
            return fail(ni, 'readable')
        }
        let dp = rdp.v
        if (!isPlainObj(dp)) {
            return fail(ni, 'a plain object')
        }

        let rvs = tryRead(() => dp.values)
        if (!rvs.ok) {
            return fail(`${ni}.values`, 'readable')
        }
        let values = rvs.v
        let rl = readArr(values, `${ni}.values`)
        if (!rl.ok) {
            return rl
        }

        //各可用值為任意值, 只確認可讀; 不複製陣列, 求解時仍讀使用端之陣列
        if (!tryRead(() => values.forEach(() => {})).ok) {
            return fail(`${ni}.values`, 'readable')
        }

        //n之判定為wsemi iseint(安全整數, 字串轉換後遺失精度者無效), 取值為Number(rn); 判定與取值用同一次讀取(dp.n)之值
        let rrn = tryRead(() => dp.n)
        if (!rrn.ok) {
            return fail(`${ni}.n`, 'readable')
        }
        let rn = rrn.v
        if (!iseint(rn) || !(Number(rn) > 0)) {
            return fail(`${ni}.n`, 'a positive integer')
        }
        let n = Number(rn)

        if (n !== rl.v) {
            return { ok: false, v: undefined, msg: `invalid ${ni}.n: must equal the length of ${ni}.values` }
        }

        //只取宣告之鍵, 其餘不讀
        vs.push({ values, n })
    }

    return { ok: true, v: vs, msg: '' }
}


//_validateInitSolution, 檢測 opt.initSolution(LocalSearch模式由 _localSearch 傳入之現解), 回傳 { ok, v, msg }
//initSolution = { ps: [{ ind, value }, ...], fitness }
//  ps          非空陣列(元素為本套件內部產生之結構, 不逐一檢測)
//  fitness     適應函數值(kFit: 數字或數字字串, 另收+-Infinity), 轉換後使用
//回傳之 v 為複本(見 _cloneSolution), 不改寫呼叫端之物件; 先複製再檢測, 使各層之讀取皆在此處
function _validateInitSolution(v, name = 'opt.initSolution') {

    if (!isPlainObj(v)) {
        return fail(name, 'a plain object')
    }

    let rc = tryRead(() => {
        let s = _cloneSolution(v)
        //宣告之鍵不可列舉者不在複本內, 直接讀取再複製(與 dps[i].values、schema[i].name 一致); 可列舉者於複製時已讀, 不讀第二次
        for (let key of ['ps', 'fitness']) {
            if (!Object.prototype.hasOwnProperty.call(s, key)) {
                s[key] = _cloneSolution(v[key])
            }
        }
        return s
    })
    if (!rc.ok) {
        return fail(name, 'readable')
    }
    let s = rc.v

    if (!Array.isArray(s.ps) || s.ps.length === 0) {
        return fail(`${name}.ps`, 'a non-empty array')
    }

    let r = chkValue(s.fitness, `${name}.fitness`, kFit)
    if (!r.ok) {
        return r
    }
    s.fitness = r.v

    return { ok: true, v: s, msg: '' }
}


//_copySchema, 複製 schema 至 values 陣列一層, 候選值本身為任意值, 維持同一參考
function _copySchema(schema) {
    return schema.map((s) => ({ ...s, values: [...s.values] }))
}


//_validateSchema, 檢測 adapter 之 schema(要調適之超參數清單), 回傳 { ok, v, msg }
//schema = [{ name, values }, ...]
//  schema            非空陣列, 各元素為一般物件
//  schema[i].name    非空字串, 不得重複(以 name 作為 params 之鍵)
//  schema[i].values  非空陣列(元素為候選值, 任意值, 不檢)
function _validateSchema(v, name = 'schema') {

    let ra = readArr(v, name)
    if (!ra.ok) {
        return ra
    }

    let names = Object.create(null)
    let vs = []
    for (let i = 0; i < ra.v; i++) {
        let ni = `${name}[${i}]`

        let rs = tryRead(() => v[i])
        if (!rs.ok) {
            return fail(ni, 'readable')
        }
        let s = rs.v
        if (!isPlainObj(s)) {
            return fail(ni, 'a plain object')
        }

        let rsn = tryRead(() => s.name)
        if (!rsn.ok) {
            return fail(`${ni}.name`, 'readable')
        }
        let rn = chkValue(rsn.v, `${ni}.name`, kStr)
        if (!rn.ok) {
            return rn
        }
        if (names[rn.v] === true) {
            return fail(`${ni}.name`, 'unique')
        }
        names[rn.v] = true

        let rvs = tryRead(() => s.values)
        if (!rvs.ok) {
            return fail(`${ni}.values`, 'readable')
        }
        let rl = readArr(rvs.v, `${ni}.values`)
        if (!rl.ok) {
            return rl
        }
        let rc = tryRead(() => [...rvs.v])
        if (!rc.ok) {
            return fail(`${ni}.values`, 'readable')
        }

        //其餘之鍵原樣保留(getSchema 會回傳), 依原鍵序
        let known = { name: rn.v, values: rc.v }
        let ro = tryRead(() => {
            let o = {}
            Reflect.ownKeys(s).filter((key) => Object.prototype.propertyIsEnumerable.call(s, key)).forEach((key) => {
                setOwnKey(o, key, Object.prototype.hasOwnProperty.call(known, key) ? known[key] : s[key])
            })
            return { ...o, ...known }
        })
        if (!ro.ok) {
            return fail(ni, 'readable')
        }
        vs.push(ro.v)
    }

    //回傳複本, 其後呼叫端改動原陣列不影響adapter
    return { ok: true, v: vs, msg: '' }
}


const kDps = kCustom(_validateDps)
const kInitSolution = kCustom(_validateInitSolution)
const kSchema = kCustom(_validateSchema)


export {
    kDps,
    kInitSolution,
    kSchema,
    _copySchema
}
