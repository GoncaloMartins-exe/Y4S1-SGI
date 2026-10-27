class LSystem {

    /**
     * constructs the l-system
     * @param {Object} options
     * @param {string} options.axiom        initial string
     * @param {Object} options.rules        symbol -> successor or [{ prob, successor }]
     * @param {number} options.iterations   number of iterations
     * @param {Function} options.random     random generator (default Math.random)
     */
    constructor({ axiom = "F", rules = {}, iterations = 3, random = Math.random } = {}) {
        this.axiom = axiom;
        this.rules = rules;
        this.iterations = iterations;
        this.random = random;
    }

    generate() {
        let current = this.axiom;
        for (let i = 0; i < this.iterations; i++) {
            let next = "";
            for (const symbol of current) {
                next += this.rewrite(symbol);
            }
            current = next;
        }
        return current;
    }

    rewrite(symbol) {
        const options = this.rules[symbol];
        if (!options) return symbol;
        if (typeof options === "string") return options;

        const r = this.random();
        let sum = 0;
        for (const option of options) {
            sum += option.prob;
            if (r < sum) return option.successor;
        }
        return options[options.length - 1].successor;
    }
}

// mulberry32
function seededRandom(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export { LSystem, seededRandom };
