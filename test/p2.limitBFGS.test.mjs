import assert from 'assert'
import limitBFGS from '../src/limitBFGS.mjs'


describe('limitBFGS', function() {

    async function fun(params) {
        let x = params[0]
        let y = params[1]
        return Math.sin(y) * x + Math.sin(x) * y + x * x + y * y
    }

    // console.log(await limitBFGS(fun, [-3.5, 3.5]))
    // => {
    //   count: 55,
    //   y: 0,
    //   x: [ 1.3546309407530543e-8, -1.3546309407530543e-8 ]
    // }
    let rt1 = {
        count: 55,
        y: 0,
        x: [1.3546309407530543e-8, -1.3546309407530543e-8]
    }

    it(`should return ${JSON.stringify(rt1)} when input fun, [-3.5, 3.5]`, async function() {
        let rr = await limitBFGS(fun, [-3.5, 3.5])
        let rt = rt1
        assert.strict.deepEqual(rr, rt)
    })

})
