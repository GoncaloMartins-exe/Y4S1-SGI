import * as THREE from 'three';
import { Flock } from './Flock.js';

const _danger = new THREE.Vector3();
const _away = new THREE.Vector3();
const _local = new THREE.Vector3();
const _branch = new THREE.Vector3();
const _inverse = new THREE.Matrix4();
const _hit = {};
const NEIGHBOUR_TYPES = ['bat', 'drone', 'owl'];
const TREE_TYPES = ['tree'];

// flock with a fourth rule: avoidance
// the boids move away abruptly from the dangers (drone, owl)
// they see them all around and fly faster than the max speed for a moment
class AvoidingFlock extends Flock {

    /**
     * @param {THREE.Object3D[]} objects
     * @param {Object} params                   same as Flock, and:
     * @param {number} params.avoidance         weight of the avoidance rule
     * @param {number} params.avoidanceRadius   distance at which a boid flees from a danger
     * @param {Object} bounds                   same as Flock
     * @param {Object} escape
     * @param {number} escape.acceleration      escape acceleration, in multiples of the max acceleration
     * @param {number} escape.speed             max speed while escaping, in multiples of the max speed
     * @param {number} escape.panicTime         seconds the boid keeps escaping after the danger is gone
     */
    constructor(objects, params, bounds, escape) {
        super(objects, params, bounds);
        this.escape = escape;
        this.dangers = [];
        this.trees = [];
        this.neighbourTypes = NEIGHBOUR_TYPES;
        this._nearDangers = [];
        this._treeEntities = [];

        // 0 calm, 1 escaping at full speed
        for (const boid of this.boids) boid.panic = 0;
    }

    update(delta) {
        if (this.spatialIndex && !this.spatialIndex.useBVH) {
            this.trees = this.spatialIndex.staticEntities.filter((entity) => entity.type === 'tree');
        }
        super.update(delta);
    }

    /**
     * @param {THREE.Object3D} object dangerous entity (only while visible)
     */
    addDanger(object) {
        this.dangers.push(object);
    }

    /**
     * @param {THREE.Object3D} object
     */
    removeDanger(object) {
        this.dangers = this.dangers.filter((danger) => danger !== object);
    }

    /**
     * the three rules and the bounds, then the avoidance
     * (added after the max acceleration limit, so it is abrupt)
     * @param {Object} boid
     */
    computeAcceleration(boid) {
        super.computeAcceleration(boid);
        this.addAvoidanceAcceleration(boid);
        this.addTreeAvoidanceAcceleration(boid);
    }

    neighbourRadius() {
        return Math.max(this.params.perceptionRadius, this.params.avoidanceRadius);
    }

    nearbyDangers() {
        if (!this.usesBVH()) return this.dangers;

        this._nearDangers.length = 0;
        for (const entity of this._entities) {
            if (entity.type !== 'bat' && this.dangers.includes(entity.object)) this._nearDangers.push(entity.object);
        }
        return this._nearDangers;
    }

    addTreeAvoidanceAcceleration(boid) {
        const { treeAvoidance, treeAvoidanceRadius, maxAcceleration } = this.params;
        if (!this.spatialIndex || treeAvoidance <= 0 || treeAvoidanceRadius <= 0) return;

        const strength = maxAcceleration * treeAvoidance;

        if (!this.usesBVH()) {
            for (const tree of this.trees) {
                const reach = tree.radius + treeAvoidanceRadius;
                const distance = _away.subVectors(boid.position, tree.center).length();
                if (distance < reach) this.pushAway(boid, distance, reach, strength);
            }
            return;
        }

        const trees = this.spatialIndex.queryNeighbours(
            boid.position, treeAvoidanceRadius, { types: TREE_TYPES }, this._treeEntities
        );
        for (const tree of trees) {
            const matrix = tree.object.matrixWorld;
            _local.copy(boid.position).applyMatrix4(_inverse.copy(matrix).invert());
            const reach = treeAvoidanceRadius / matrix.getMaxScaleOnAxis();

            const hit = tree.collider.getBVH().closestPointToPoint(_local, _hit, reach, reach);
            if (!hit) continue;

            _branch.copy(hit.point).applyMatrix4(matrix);
            const distance = _away.subVectors(boid.position, _branch).length();
            if (distance < treeAvoidanceRadius) this.pushAway(boid, distance, treeAvoidanceRadius, strength);
        }
    }

    pushAway(boid, distance, reach, strength) {
        if (distance === 0) _away.copy(boid.velocity);
        boid.acceleration.addScaledVector(_away.normalize(), strength * (1 - distance / reach));
    }

    /**
     * rule 4 (avoidance): away from every danger inside the avoidance radius
     * full strength in the inner half of the radius, then fades to 0 at the radius
     * @param {Object} boid
     */
    addAvoidanceAcceleration(boid) {
        const { avoidance, avoidanceRadius, maxAcceleration } = this.params;
        if (avoidance <= 0 || avoidanceRadius <= 0) return;

        const maxEscape = maxAcceleration * this.escape.acceleration * avoidance;

        for (const danger of this.nearbyDangers()) {
            if (!danger.visible) continue;

            danger.getWorldPosition(_danger);
            _away.subVectors(boid.position, _danger);
            const distance = _away.length();
            if (distance >= avoidanceRadius) continue;

            const threat = Math.min(1, 2 * (1 - distance / avoidanceRadius));
            if (distance === 0) _away.copy(boid.velocity);
            _away.normalize();

            boid.acceleration.addScaledVector(_away, maxEscape * threat);
            boid.panic = Math.max(boid.panic, threat);
        }
    }

    /**
     * while escaping the boid can fly faster than the max speed
     * the panic fades after the danger is gone, and the boid slows down again
     * @param {Object} boid
     * @param {number} delta
     */
    move(boid, delta) {
        if (boid.panic <= 0) {
            super.move(boid, delta);
            return;
        }

        // higher max speed only for this boid
        const maxSpeed = this.params.maxSpeed;
        this.params.maxSpeed = maxSpeed * THREE.MathUtils.lerp(1, this.escape.speed, boid.panic);
        try {
            super.move(boid, delta);
        } finally {
            this.params.maxSpeed = maxSpeed;
        }

        boid.panic = Math.max(0, boid.panic - delta / this.escape.panicTime);
    }

    /**
     * the boid leaves the roost calm
     * @param {Object} boid
     */
    release(boid) {
        super.release(boid);
        boid.panic = 0;
    }
}

export { AvoidingFlock };
