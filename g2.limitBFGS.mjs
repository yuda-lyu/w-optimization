import limitBFGS from './src/limitBFGS.mjs'

async function test() {

    async function fun(params) {
        let x = params[0]
        let y = params[1]
        return Math.sin(y) * x + Math.sin(x) * y + x * x + y * y
    }

    console.log(await limitBFGS(fun, [-3.5, 3.5]))
    // => {
    //   count: 55,
    //   y: 0,
    //   x: [ 1.3546309407530543e-8, -1.3546309407530543e-8 ]
    // }

}

test()
    .catch((err) => {
        console.log(err)
    })

//node g2.limitBFGS.mjs
