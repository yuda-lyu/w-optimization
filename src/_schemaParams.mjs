import setOwnKey from 'wsemi/src/setOwnKey.mjs'


//_schemaParams, 4 個 adapter 共用之指標向量與 params 互轉(規則帳本 R-ADAPTER-03)
//
//ind     各 schema item 之候選值指標, 與 schema 逐筆對應
//params  以 schema[i].name 為鍵之物件
//鍵名由使用端決定, 可與 Object.prototype 之成員同名(如 '__proto__'), 故寫入經 setOwnKey 成為自有鍵, 讀取只認自有鍵


//_indToParams, ind 向量 → params 物件
function _indToParams(schema, ind) {
    let params = {}
    schema.forEach((s, i) => {
        setOwnKey(params, s.name, s.values[ind[i]])
    })
    return params
}


//_paramsToInd, params 物件 → ind 向量, 不屬候選值者為 -1; 沒有該自有鍵者視同 undefined
function _paramsToInd(schema, params) {
    return schema.map((s) => {
        let value = Object.prototype.hasOwnProperty.call(params, s.name) ? params[s.name] : undefined
        return s.values.indexOf(value)
    })
}


export {
    _indToParams,
    _paramsToInd
}
