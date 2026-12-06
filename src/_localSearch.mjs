import map from 'lodash-es/map.js'
import isenum from 'wsemi/src/isenum.mjs'
import nelderMead from './nelderMead.mjs'
import _discreteValue from './_discreteValue.mjs'
import omlSA from './omlSA.mjs'
import omlTA from './omlTA.mjs'
import sdm from './sdm.mjs'


//_fitnessScale, 由現解之fitness推得局部搜尋SA之初始溫度、TA之初始門檻: fitness之5%, 至少為1
//fitness為適應函數之輸出, 允許+-Infinity(不可行點之懲罰值, 規則帳本 R-PARAM 之 kFit, dspec §3.2〈領域特例由套件宣告〉), 亦可能為NaN等非有效數字;
//此時無從由fitness推得量級, 取中性預設1(即下限, 同fitness不大於20之現解), 不把Infinity或NaN交給下層(下層之saInitialTemperature、taThresholdInitial為有效數字, 收到即整次最佳化reject)
//有效數字(含數字字串)之結果與原式Math.max(fitness * 0.05, 1)逐位相同
function _fitnessScale(fitness) {
    return isenum(fitness) ? Math.max(Number(fitness) * 0.05, 1) : 1
}


//_localSearch, 局部搜尋統一分派, 給5隨機演算法之strategyLocalSearch呼叫
//
//method (從輕到重排列):
//  'None':              不做局部搜尋, 直接回傳 currentBest
//  'Neighbor':          SDM Neighbor模式, 對每變數試 ±1 選最大改善
//  'TA':                Threshold Accepting 短週期精煉
//  'SA':                Simulated Annealing 短週期精煉
//  'OneGold':           SDM 一次黃金比例梯度搜尋
//  'Gold':              SDM 重複黃金比例梯度搜尋至無改善
//  'NelderMead' (預設): Nelder-Mead simplex法, 對連續變數效果好
//
//currentBest: 當前最佳解 { ps, fitness }
//opt.random: 呼叫端之 opt.random(函數或 undefined), 原樣轉給 sdm / omlSA / omlTA, 使局部搜尋之隨機取值亦只經它
//回傳: 改善後的解(若無改善或 method='None' 則回傳原解 currentBest)
async function _localSearch(method, currentBest, dps, funFit, calcFitness, ModeOutLimit, opt = {}) {

    if (method === 'None') {
        return currentBest
    }
    else if (method === 'NelderMead') {

        let fun = async (vs) => {
            let _ps = map(vs, (v, i) => _discreteValue(v, i, dps))
            let _s = { ps: _ps, fitness: null }
            let s = await calcFitness(_s, 'localSearchNelderMead')
            return s.fitness
        }

        let bestVs = map(currentBest.ps, 'value')
        let r = await nelderMead(fun, bestVs)

        if (r.y >= currentBest.fitness) {
            return currentBest
        }

        let _ps = map(r.x, (v, i) => _discreteValue(v, i, dps))
        return { ps: _ps, fitness: r.y }
    }
    else if (method === 'Neighbor' || method === 'OneGold' || method === 'Gold') {

        let r = await sdm(dps, funFit, {
            sdmMode: method,
            ModeOutLimit,
            initSolution: currentBest,
            calcFitness,
            random: opt.random,
        })
        return r.bestSolution
    }
    else if (method === 'SA') {

        //LocalSearch模式SA: 短週期, NContiguous=5, 溫度=fitness的5%
        let r = await omlSA(dps, funFit, {
            initSolution: currentBest,
            calcFitness,
            ModeOutLimit,
            Nl: 1000,
            NContiguous: 5,
            saInitialTemperature: _fitnessScale(currentBest.fitness),
            saAlpha: 0.9,
            UseHists: false,
            random: opt.random,
        })
        return r.bestSolution
    }
    else if (method === 'TA') {

        //LocalSearch模式TA: 短週期, NContiguous=5, 門檻=fitness的5%
        let r = await omlTA(dps, funFit, {
            initSolution: currentBest,
            calcFitness,
            ModeOutLimit,
            Nl: 1000,
            NContiguous: 5,
            taThresholdType: 'Geometric Series',
            taThresholdInitial: _fitnessScale(currentBest.fitness),
            UseHists: false,
            random: opt.random,
        })
        return r.bestSolution
    }
    else {
        throw new Error('invalid LocalSearchMethod: must be one of \'None\', \'Neighbor\', \'TA\', \'SA\', \'OneGold\', \'Gold\', \'NelderMead\'')
    }
}


export default _localSearch
