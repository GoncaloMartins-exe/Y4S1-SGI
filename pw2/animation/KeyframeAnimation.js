import * as THREE from 'three';

const _matrix = new THREE.Matrix4();
const _origin = new THREE.Vector3();
const _tangent = new THREE.Vector3();

// keyframe animation of the position and orientation of an object
class KeyframeAnimation {

    /**
     * @param {THREE.Object3D} object
     * @param {Object} options
     * @param {THREE.Vector3[]} options.positions keyframe positions
     * @param {number[]} options.times            keyframe times (seconds)
     * @param {number} options.duration           loop duration
     * @param {boolean} options.loop
     * @param {number} options.speed
     * @param {number} options.startTime
     */
    constructor(object, {
        positions,
        times,
        duration = null,
        loop = true,
        speed = 1,
        startTime = 0
    }) {
        if (positions.length < 2 || positions.length !== times.length) {
            throw new Error("KeyframeAnimation: needs at least 2 keyframes and one time per position");
        }
        if (loop && !(duration > times[times.length - 1])) {
            throw new Error("KeyframeAnimation: a loop needs a duration after the last keyframe");
        }

        this.object = object;
        this.times = times;
        this.loop = loop;
        this.speed = speed;
        this.duration = loop ? duration : times[times.length - 1];

        // end time of each segment
        this.segmentEnds = loop ? [...times.slice(1), duration] : times.slice(1);

        this.curve = new THREE.CatmullRomCurve3(positions, loop, 'centripetal');

        this.time = 0;
        this.setTime(startTime);
    }

    /**
     * @param {number} delta seconds since the last frame
     */
    update(delta) {
        this.setTime(this.time + delta * this.speed);
    }

    /**
     * @param {number} time
     */
    setTime(time) {
        this.time = this.loop
            ? THREE.MathUtils.euclideanModulo(time, this.duration)
            : THREE.MathUtils.clamp(time, 0, this.duration);

        const u = this.getCurveParameter();

        this.curve.getPoint(u, this.object.position);

        // +Z looks along the tangent
        this.curve.getTangent(u, _tangent);
        _matrix.lookAt(_tangent, _origin, this.object.up);
        this.object.quaternion.setFromRotationMatrix(_matrix);
    }

    /**
     * curve parameter (0 to 1) for the current time
     */
    getCurveParameter() {
        const segments = this.segmentEnds.length;

        let i = 0;
        while (i < segments - 1 && this.time >= this.segmentEnds[i]) i++;

        const start = this.times[i];
        const end = this.segmentEnds[i];
        const local = THREE.MathUtils.clamp((this.time - start) / (end - start), 0, 1);

        return (i + local) / segments;
    }
}

export { KeyframeAnimation };
