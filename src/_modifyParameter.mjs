import isint from 'wsemi/src/isint.mjs'
import isp0int from 'wsemi/src/isp0int.mjs'
import cint from 'wsemi/src/cint.mjs'
import { _defaultRandom } from './_random.mjs'


//R, 隨機取值之統一出口(見 _random.mjs), 僅 mode 為 'Random' 時用到, 未給用預設(同未有 opt.random 之前)
function _modifyParameter(ind, iUp, mode = 'Mapping', R = _defaultRandom) {

    //check ind, 整數number(呼叫端之常態)直接使用而不經isint與cint之通用轉換; 加0使-0成為0, 同cint
    if (Number.isInteger(ind)) {
        ind = ind + 0
    }
    else if (isint(ind)) {
        ind = cint(ind)
    }
    else {
        throw new Error(`ind[${ind}] in not an integer`)
    }

    //check iUp, 同ind
    if (Number.isInteger(iUp) && iUp >= 0) {
        iUp = iUp + 0
    }
    else if (isp0int(iUp)) {
        iUp = cint(iUp)
    }
    else {
        throw new Error(`iUp[${iUp}]<0`)
    }

    //若iUp為0, 代表設計變數僅提供1值, 唯一合法ind即為0
    if (iUp === 0) {
        return 0
    }

    if (mode === 'Limit') {
        //指標限制0至iUp
        ind = Math.min(ind, iUp)
        ind = Math.max(ind, 0)
    }
    else if (mode === 'Mapping') {
        //指標低於0或超過iUp, 則由另一側重算; 合法ind範圍為[0, iUp], 周期為iUp+1
        let n = iUp + 1
        ind = ((ind % n) + n) % n
    }
    else if (mode === 'Random') {
        //指標低於0或超過iUp, 則隨機重產
        if (ind < 0 || ind > iUp) {
            ind = R.randInt(0, iUp)
        }
    }
    else {
        throw new Error(`invalid mode[${mode}]`)
    }

    return ind
}


export default _modifyParameter
