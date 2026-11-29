class QueryStats {
    constructor(smoothing = 0.05) {
        this.smoothing = smoothing;
        this.times = { bvh: {}, bruteForce: {} };
    }

    record(bvh, name, ms, average = true) {
        const times = this.times[bvh ? 'bvh' : 'bruteForce'];
        const previous = times[name];
        times[name] = previous === undefined || !average
            ? ms
            : previous + (ms - previous) * this.smoothing;
    }

    format(bvh, name) {
        const time = this.times[bvh ? 'bvh' : 'bruteForce'][name];
        return time === undefined ? '-' : time.toFixed(2);
    }
}

export { QueryStats };
