//_penalizeFitness, 適應函數值為 NaN 或 +-Infinity 時一律視為最差(求最小值, 故回傳 Infinity), 其餘原樣回傳
//+-Infinity 為不可行點之懲罰值(規則帳本 R-PARAM 之 kFit); NaN 與任何數比較皆為 false, 不換掉則該個體永遠不被取代, 以相等判定收斂之迴圈亦不會停
//7 個 oml*、sdm 之 calcFitness 與 4 個 adapter 之 feedback 皆經本函數, 其後之比較與排序只會遇到有限值與 Infinity
//非數字之回傳值(undefined、null、字串、物件等)不在此處置, 原樣回傳
function _penalizeFitness(fitness) {
    if (typeof fitness === 'number' && !Number.isFinite(fitness)) {
        return Infinity
    }
    return fitness
}


//_diffFitness, 兩適應值之差 a - b, 供接受判定與改善量使用
//兩者皆為 Infinity(皆不可行)者視為等高而取 0: 直接相減為 NaN, 與任何數比較皆不成立, 現解不可行時即無法移往其他不可行點
function _diffFitness(a, b) {
    if (a === Infinity && b === Infinity) {
        return 0
    }
    return a - b
}


export { _diffFitness }
export default _penalizeFitness
