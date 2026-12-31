import binarySearch from './src/binarySearch.mjs'

function fun(param) {
    let x = param / 180 * Math.PI
    return Math.sin(x)
}

console.log(binarySearch(fun, 90, 300))
// => { y: -1, x: 269.999999868896 }

console.log(binarySearch(fun, 90, 267))
// => { y: -0.9986295347545739, x: 267 }

console.log(binarySearch(fun, 90, 270))
// => { y: -1, x: 270 }

//node g1.binarySearch.mjs
