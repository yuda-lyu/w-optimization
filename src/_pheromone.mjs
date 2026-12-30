//_pheromone, 費洛蒙矩陣之建立與更新, 給 omlACO 與 _adapterACO 共用
//
//更新式為凸組合: 新值 = (1 - rRatio) * 舊值 + rRatio * 沉積值
//沉積值於 fitness < 1 時為 exp(1 - fitness), fitness 約 -709 以下即超過雙精度上限而為 Infinity, 該節點之權重為無限大後即無從比較
//故沉積值溢位時整個矩陣改存相對值: 各值皆除以 exp(logScale), 即先減去最大指數再取指數(同 softmax 之作法), 加權挑選只看同列之比例, 不受影響
//相對值小到雙精度無法表示者為 0, 視同尚無費洛蒙
//沉積值未曾溢位者 logScale 恆為 0, 走原式, 結果逐位不變


//_createPheromone, 各列長度為 ns[i], 初始皆為 0(尚無費洛蒙)
function _createPheromone(ns) {
    return {
        values: ns.map((n) => new Array(n).fill(0)),
        logScale: 0,
    }
}


//_updatePheromone, 以沉積值更新各列之指定節點, 直接改寫 pheromone
//  inds       各列之節點索引, 不在範圍內者略過
//  rRatio     更新率, 為 0 者不改變任何狀態(含 logScale)
//  fitness    已經 _penalizeFitness 之適應函數值
//  deposit    依 fitness 算得之沉積值(兩個呼叫端之算式捨入不同, 故由呼叫端算)
function _updatePheromone(pheromone, inds, rRatio, fitness, deposit) {

    //沒有任何值會改變者直接結束, 否則僅改尺度會使其後正常之沉積下溢為0
    let isInRow = (ind, i) => ind >= 0 && ind < pheromone.values[i].length
    if (rRatio === 0 || !inds.some(isInRow)) {
        return
    }

    if (pheromone.logScale !== 0 || deposit === Infinity) {

        //沉積值之指數
        let logDeposit = fitness >= 1 ? -Math.log(fitness) : 1 - fitness

        //超過目前尺度可表示之範圍, 改以本次指數為尺度
        if (Math.exp(logDeposit - pheromone.logScale) === Infinity) {
            //倍數分兩次乘: 一次乘者倍數本身會先下溢, 而使縮放後仍可表示之值成為 0 或失去有效位
            let r = Math.exp((pheromone.logScale - logDeposit) / 2)
            pheromone.values = pheromone.values.map((row) => row.map((v) => v * r * r))
            pheromone.logScale = logDeposit
        }

        deposit = Math.exp(logDeposit - pheromone.logScale)
    }

    inds.forEach((ind, i) => {
        if (isInRow(ind, i)) {
            let row = pheromone.values[i]
            row[ind] = (1 - rRatio) * row[ind] + rRatio * deposit
        }
    })
}


export {
    _createPheromone,
    _updatePheromone
}
