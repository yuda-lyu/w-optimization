import cloneDeepWith from 'lodash-es/cloneDeepWith.js'


//_cloneSolution, 解之複製與取值, 給 oml*、sdm 與其輔助共用(規則帳本 R-VALUE-01)
//
//解為 { ps: [{ ind, value }, ...], fitness }, 其 value 為 dps[i].values[ind] 之可用值, 可為任意值(數字、字串、物件、函數、類別實例等)
//value 一律維持同一參照而不複製: 複製會使適應函數、回呼與結果所得者不是使用端給的那一個, 函數與部分類別實例亦無從複製


//_cloneSolution, 複製解之結構, 改動複本之 ind、value、fitness 不影響原解
//可收解、解之陣列、ps 陣列, 或另含他鍵之解(粒子之 bs、velocity、inertia)
function _cloneSolution(s) {
    return cloneDeepWith(s, (v, key) => (key === 'value' ? v : undefined))
}


//_takeValues, 依各 ind 自 dps 取原值, 直接改寫 s(呼叫端須給複本)並回傳; ind 不是 dps 之有效指標者保留原值
//供 opt.initSolution 用: 使用端給的可能是另行複製或反序列化而得之解, 其 value 不是 dps 內之同一參照
function _takeValues(s, dps) {
    s.ps.forEach((p, i) => {
        if (i < dps.length && p && Number.isInteger(p.ind) && p.ind >= 0 && p.ind < dps[i].n) {
            p.value = dps[i].values[p.ind]
        }
    })
    return s
}


//_keepLowest, 記錄已評估者中適應值最小者: s 較 sLow 更低時回傳 s 之複本, 否則回傳 sLow; sLow 初始為 null
//只計有限數: 不可行者(Infinity)不是解, 非數字之回傳值無從比較大小
function _keepLowest(sLow, s) {
    if (Number.isFinite(s.fitness) && (sLow === null || sLow.fitness > s.fitness)) {
        return _cloneSolution(s)
    }
    return sLow
}


export {
    _takeValues,
    _keepLowest
}
export default _cloneSolution
