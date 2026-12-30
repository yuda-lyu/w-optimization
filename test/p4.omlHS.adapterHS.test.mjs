import assert from 'assert'
import _ from 'lodash-es'
import w from 'wsemi'
import omlHS from '../src/omlHS.mjs'
import _adapterHS from '../src/_adapterHS.mjs'


describe('omlHS + _adapterHS', function() {

    let t = `
-5 77.5
-4 81.375
-3 85.25
-2 89.125
-1 93
0
3 155
4 163
5 141
6 168
7 158
8 148
9 172
10 198
11 181
12 143
13 161
14 209
15 193
16 177
17 190
18 174
19 194
20 205
21 211
22 235
23 210
24 208
25 216
26 207
27 223
28 241
29 226
30 251
31 243
32 227
33 242
34 235
35 250
36 225
37 236
38 228
39 235
40 250
41 230
42 240
43 260
44 273
45 243
46 255
47 244
48 246
49 234
50 249
51 304
52 276
53 331
54 273
55 258
56 282
57 316
58 288
59 282
60 273
61 316
62 342
63 307
64 323
65 273
66 299
67 308
68 292
69 295
70 333
71 328
72 336
73 400
74 331
75 327
76 375
77 337
78 347
79 358
80 358
81 355
82 325
83 342
84 361
85 334
86 342
87 334
88 348
89 370
90 323
91 354
92 352
93 377
94 371
95 370
96 351
97 361
98 367
99 377
100 381
`
    let ps = w.sep(t, '\n')
    let _ps = []
    _.each(ps, (v) => {
        let s = w.sep(v, ' ')
        let Depth = _.get(s, 0, '')
        let Vs = _.get(s, 1, '')
        if (w.isnum(Depth) && w.isnum(Vs)) {
            _ps.push({
                Depth: w.cdbl(Depth),
                Vs: w.cdbl(Vs),
            })
        }
        ps = _ps
    })

    let dps = [
        { values: w.rang(100, 300, 1000), n: 1001 },
        { values: w.rang(0, 50, 1000), n: 1001 },
        { values: w.rang(-1000, 0, 1000), n: 1001 },
    ]

    async function fun(params) {
        let a = params[0]
        let b = params[1]
        let c = params[2]
        let fitness = 0
        _.each(ps, (v) => {
            let d = Math.max(v.Depth + b, 0.001)
            let Vs = a * Math.log(d) + c
            Vs = Math.max(Vs, 0)
            fitness += Math.abs(Vs - v.Vs)
        })
        return fitness
    }

    let schema = [
        { name: 'hsHMCR', values: w.rang(0, 1, 20) },
        { name: 'hsPAR', values: w.rang(0, 1, 20) },
        { name: 'hsHMC', values: ['Original', '2M Consideration', '2MB Consideration', '3M Consideration', '3MB Consideration', '4M Consideration', '4MB Consideration'] },
        { name: 'hsPA', values: ['Constant1', 'Constant2', 'Constant3', 'Linear0.1', 'Linear0.2', 'Linear0.3', 'Exponent0.1', 'Exponent0.2', 'Exponent0.3', 'Global Space', 'Available Space', 'Modified Global Best'] },
        { name: 'ModeOutLimit', values: ['Mapping', 'Limit', 'Random'] },
        { name: 'LocalSearchMethod', values: ['None', 'Neighbor', 'TA', 'SA', 'OneGold', 'Gold', 'NelderMead'] },
    ]

    it(`should return true when omlHS controlled by _adapterHS`, async function() {
        let hs = _adapterHS(schema, {
            Ns: 10,
            hsHMCR: 0.9,
            hsPAR: 0.3,
            hsHMC: 'Original',
            hsPA: 'Linear0.1',
        })
        let n = 0 //評估次數
        let nInit = null //第1次迭代之前之評估次數, 即起始記憶之個數
        let rr = await omlHS(dps, (params) => {
            n++
            return fun(params)
        }, {
            Ns: 12,
            NContiguous: 100,
            funGenerationBefore: () => {
                nInit = nInit === null ? n : nInit
                return { params: hs.suggest() }
            },
            funGenerationAfter: (ctx) => hs.feedback(ctx.params, ctx.childrenBestFitness),
        })
        //隨機單點最佳化不能保證穩定值, 故偵測欄位是否存在
        let rt = w.iseobj(_.get(rr, 'bestSolution')) && w.isearr(_.get(rr, 'bestSolution.ps')) && w.isnum(_.get(rr, 'bestSolution.fitness'))
        assert.strict.deepEqual(true, rt)
        //spec(JSDoc): opt.Ns 為記憶之個數
        assert.strict.deepEqual(12, nInit)
    })

})
