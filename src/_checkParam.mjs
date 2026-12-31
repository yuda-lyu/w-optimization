import isenum from 'wsemi/src/isenum.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import wsemiChkValue from 'wsemi/src/chkValue.mjs'
import wsemiChkValues from 'wsemi/src/chkValues.mjs'


//_checkParam, 輸入參數檢測之共用輔助(依 跨套件規格〈輸入參數之檢測機制〉)
//
//單一值之種類判定與轉換經 wsemi chkValue, 資料陣列經 wsemi chkValues(規格§7之共用檢測函數), opt 讀取經 getOptReader; 本檔只留種類宣告、訊息與本套件特例(kNumOr、kFit、kCustom); 全套件之入口只經本檔判定與轉換, 不另寫等價實作
//不用 wsemi 之 isnum / cdbl / cint / isbol 作判定: isnum 收 '0x10' 與 'Infinity', cdbl / cint 對非數字回0, isbol 無效即靜默改預設
//
//種類(dspec §3; 代碼即 wsemi chkValue 之 kind):
//  N2  有效數字     有限number或數字字串(§3.1, 去頭尾空白後十進位寫法, 轉換後為有限數且未下溢), 轉換後只用轉換值(K4); '-'、'NP'、''、null、布林、NaN、Infinity、'1e-400'(下溢)、BigInt、包裝物件皆無效
//      範圍子型     kPnum 正數(gt:0), kPint 正整數(int + min:1: 安全整數, K6; 字串轉換後遺失精度者如 '3.0000000000000001' 無效)
//  N1  廣義數字     僅用於陣列元素: 同N2, 但非數字字串(標記字串, 含'')原樣保留且不算錯
//  B1  布林         只收true/false
//  F1  函數         typeof為function
//  O1  一般物件     原型為Object.prototype或null(含他realm之原生Object原型), 且非陣列、非包裝物件(改過原型者亦同), 不讀Symbol.toStringTag; 判型即拋錯之值(已撤銷之Proxy)為非一般物件
//  S1  非空字串     原始字串且長度大於0
//  S3  列舉字串     宣告之值之一
//資料陣列(chkValues): 元素以自有屬性描述讀取, 存取器元素無效(不呼叫存取器); length不可信或讀取拋錯之陣列Proxy無效
//
//失敗不拋錯, 回傳 { ok:false, msg }; 訊息格式 `invalid <名稱>: must be <種類描述>`, 不回顯輸入值(dspec §6, K9)
//失敗通道由各入口依函數型態決定(回傳Promise者reject字串, 同步者throw Error)


//toNum, 判定N2並轉換, 有效回傳數值, 無效回傳null; 不拋錯, 不呼叫被檢測值之方法(kNumOr與kFit用)
//判定為wsemi isenum(線性時間之格式比對, 下溢字串如'1e-400'無效), 取值為Number(v)(檢測之值即使用之值)
function toNum(v) {
    return isenum(v) ? Number(v) : null
}


//種類宣告; t 'one' 為經 wsemi chkValue 之單一值(kind, kopt), 'arr' 為經 wsemi chkValues 之資料陣列(kind為元素種類)
const kNum = { t: 'one', kind: 'N2', d: 'a valid number' }
const kPnum = { t: 'one', kind: 'N2', kopt: { gt: 0 }, d: 'a positive number' }
const kPint = { t: 'one', kind: 'N2', kopt: { int: true, min: 1 }, d: 'a positive integer' }
const kBol = { t: 'one', kind: 'B1', d: 'a boolean' }
const kFun = { t: 'one', kind: 'F1', d: 'a function' }
const kObj = { t: 'one', kind: 'O1', d: 'a plain object' }
const kStr = { t: 'one', kind: 'S1', d: 'a non-empty string' }

//kEnum, S3列舉字串
function kEnum(list) {
    return { t: 'one', kind: 'S3', kopt: { list }, d: `one of ${list.map((v) => `'${v}'`).join(', ')}` }
}

//kNumOr, N2正數或列舉字串
function kNumOr(list) {
    return { t: 'numor', list, d: `a positive number or one of ${list.map((v) => `'${v}'`).join(', ')}` }
}

//kNumArr, 非空陣列且各元素為N2; 元素檢測之名稱帶索引
const kNumArr = { t: 'arr', kind: 'N2', kopt: { nonEmpty: true } }

//kNumArrN1, 陣列且各元素為N1(標記字串原樣保留於原位置), 可為空陣列
const kNumArrN1 = { t: 'arr', kind: 'N1' }

//kFit, 適應函數值(目標函數之輸出, 非輸入參數): 同N2, 另收+-Infinity(懲罰值); NaN與其餘無效
const kFit = { t: 'fit', d: 'a number or numeric string' }

//kCustom, 自訂檢測: fn(v, name) 回傳 { ok, v, msg }
function kCustom(fn) {
    return { t: 'custom', fn }
}


//chkValue, 單值檢測, 回傳 { ok, v, msg }; v為轉換後之值
function chkValue(v, name, k) {

    //資料陣列, 訊息(含帶索引之元素訊息)由wsemi chkValues產生
    if (k.t === 'arr') {
        let r = wsemiChkValues(v, k.kind, name, k.kopt)
        return r.ok ? { ok: true, v: r.vs, msg: '' } : { ok: false, v: undefined, msg: r.msg }
    }

    if (k.t === 'custom') {
        return k.fn(v, name)
    }

    let fail = { ok: false, v: undefined, msg: `invalid ${name}: must be ${k.d}` }

    if (k.t === 'one') {
        let r = wsemiChkValue(v, k.kind, name, k.kopt)
        return r.ok ? { ok: true, v: r.v, msg: '' } : fail
    }

    if (k.t === 'numor') {
        if (typeof v === 'string' && k.list.indexOf(v) >= 0) {
            return { ok: true, v, msg: '' }
        }
        let n = toNum(v)
        if (n === null || !(n > 0)) {
            return fail
        }
        return { ok: true, v: n, msg: '' }
    }

    if (k.t === 'fit') {
        if (v === Infinity || v === -Infinity) {
            return { ok: true, v, msg: '' }
        }
        let n = toNum(v)
        if (n === null) {
            return fail
        }
        return { ok: true, v: n, msg: '' }
    }

    throw new Error('unknown kind of parameter')
}


//strictKeys, opt中之嚴格鍵(dspec §11〈決定可重現性之 opt〉), 種類皆為函數: 給了而非函數即拒絕、不改用預設, 且宣告此鍵之函數遇非一般物件之opt即整份拒絕(dspec §4 V4)
//  random 亂數產生函數: 若改用預設會靜默改用Math.random, 使用端以為可重現而實則不可
const strictKeys = ['random']


//parseOpt, opt解析, 回傳 { err, o }; 讀鍵經 wsemi getOptReader(只讀自有屬性, 每鍵只取一次, 讀取拋錯為該鍵無效)
//decl: { 鍵: [種類, 預設值] }
//  - opt為undefined或null視為{}
//  - opt給了而非一般物件(陣列、函數、數字、字串、類別實例、Map; 或判型即拋錯之已撤銷Proxy; dspec §4 V4): getOptReader 視各鍵為未給(rd.status 為 'absent'), 故各鍵取預設;
//    唯宣告了嚴格鍵(strictKeys)之函數, 於讀嚴格鍵時 rd.strictFun 即拋 `invalid opt: must be a readable object` 而整份拒絕(此行為由 getOptReader 提供, 不另寫判斷)
//  - 鍵為undefined或null取預設; 給了而不屬該鍵種類者無效, 不改用預設(R-PARAM-03); 嚴格鍵經 rd.strictFun 讀取
//  - 未宣告之鍵忽略; opt.debug 為 true 時由 getOptReader 依 known 提示其鍵名(出口為 opt.funLog 或 console.warn, 同一鍵每行程一次), 結果不受影響; debug 與 funLog 視為已宣告
//  - o為新物件, 只含宣告之鍵(不含debug、funLog, 故轉傳給下層函數時不會再提示), 不改寫呼叫端之opt
function parseOpt(opt, decl) {

    let keys = Object.keys(decl)
    let rd = getOptReader('w-optimization', opt, { known: keys })

    let o = {}
    for (let i = 0; i < keys.length; i++) {
        let key = keys[i]
        let k = decl[key][0]
        let def = decl[key][1]

        //嚴格鍵(目前僅opt.random): 未給取預設, 給了而無效(含讀取拋錯)即拒絕
        if (strictKeys.indexOf(key) >= 0) {
            let v
            try {
                v = rd.strictFun(key)
            }
            catch (err) {
                return { err: err.message, o: null }
            }
            o[key] = v === undefined ? def : v
            continue
        }

        let st = rd.status(key)
        if (st === 'absent') {
            o[key] = def
            continue
        }
        if (st === 'unreadable') {
            return { err: `invalid opt.${key}: must be readable`, o: null }
        }

        let r = chkValue(rd.read(key), `opt.${key}`, k)
        if (!r.ok) {
            return { err: r.msg, o: null }
        }
        o[key] = r.v
    }

    return { err: '', o }
}


//chkParams, 一般參數與opt之統一檢測, 回傳 { err, vs, o }
//args: [[值, 名稱, 種類], ...], vs為轉換後之值(與args逐筆對應)
//先檢一般參數(依序), 再檢opt; err為空字串代表通過
function chkParams(args, opt, decl) {

    let vs = []
    for (let i = 0; i < args.length; i++) {
        let r = chkValue(args[i][0], args[i][1], args[i][2])
        if (!r.ok) {
            return { err: r.msg, vs: null, o: null }
        }
        vs.push(r.v)
    }

    if (decl === undefined) {
        return { err: '', vs, o: null }
    }

    let p = parseOpt(opt, decl)
    if (p.err !== '') {
        return { err: p.err, vs: null, o: null }
    }

    return { err: '', vs, o: p.o }
}


export {
    toNum,
    kNum,
    kPnum,
    kPint,
    kBol,
    kFun,
    kObj,
    kStr,
    kEnum,
    kNumOr,
    kNumArr,
    kNumArrN1,
    kFit,
    kCustom,
    chkValue,
    parseOpt,
    chkParams
}
