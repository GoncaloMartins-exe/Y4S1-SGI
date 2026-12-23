import * as THREE from 'three';
import { Flock } from './Flock.js';
import { closestHitbox } from '../spatial/HitboxDistance.js';

const _danger = new THREE.Vector3();
const _away = new THREE.Vector3();
const _local = new THREE.Vector3();
const _branch = new THREE.Vector3();
const _inverse = new THREE.Matrix4();
const _hit = {};
const _previous = new THREE.Vector3();
const _normal = new THREE.Vector3();
const NEIGHBOUR_TYPES = ['bat', 'drone', 'owl'];
const TREE_TYPES = ['tree', 'tower'];
const OBSTACLE_TYPES = ['tree', 'tower', 'shrub', 'rock', 'log'];
const COLLISION_STEPS = 4;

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
        this.obstacles = [];
        this.neighbourTypes = NEIGHBOUR_TYPES;
        this._nearDangers = [];
        this._treeEntities = [];
        this._obstacleEntities = [];

        // 0 calm, 1 escaping at full speed
        for (const boid of this.boids) boid.panic = 0;
    }

    update(delta) {
        if (this.spatialIndex && !this.spatialIndex.useBVH) {
            this.obstacles = this.spatialIndex.staticEntities.filter((entity) => OBSTACLE_TYPES.includes(entity.type));
            this.trees = this.obstacles.filter((entity) => TREE_TYPES.includes(entity.type));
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
            const isTree = tree.type === 'tree';
            const boxes = closestHitbox(tree, boid.position, treeAvoidanceRadius, _away, isTree);
            if (boxes < treeAvoidanceRadius) this.pushAway(boid, Math.max(boxes, 0), treeAvoidanceRadius, strength);
            if (!isTree) continue;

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
        if (_away.lengthSq() === 0) _away.copy(boid.velocity);
        boid.acceleration.addScaledVector(_away.normalize(), strength * (1 - distance / reach));
    }

    nearbyObstacles(position, radius) {
        if (this.usesBVH()) {
            return this.spatialIndex.queryNeighbours(position, radius, { types: OBSTACLE_TYPES }, this._obstacleEntities);
        }
        this._obstacleEntities.length = 0;
        for (const entity of this.obstacles) {
            const reach = entity.radius + radius;
            if (entity.center.distanceToSquared(position) < reach * reach) this._obstacleEntities.push(entity);
        }
        return this._obstacleEntities;
    }

    /**
     * the boid can not enter the trees: it is moved out of the hitboxes and slides along them
     * @param {Object} boid
     */
    collide(boid) {
        const radius = this.params.bodyRadius;
        if (!this.spatialIndex || radius <= 0) return;

        const { position, velocity } = boid;
        const obstacles = this.nearbyObstacles(position, radius * 2);
        let hit = false;

        for (let step = 0; step < COLLISION_STEPS; step++) {
            const distance = this.closestObstacle(obstacles, position, radius, _normal);
            if (distance >= radius) break;

            hit = true;
            position.addScaledVector(_normal, radius - distance + 1e-3);
            velocity.addScaledVector(_normal, Math.max(-velocity.dot(_normal), 0));
        }
        if (!hit) return;

        // no way out (corner between branches): goes back to where it came from
        if (this.closestObstacle(obstacles, position, radius, _normal) < 0) {
            position.copy(_previous);
            velocity.addScaledVector(_normal, this.params.minSpeed);
        }
        if (velocity.length() < this.params.minSpeed) {
            velocity.addScaledVector(_normal, 0.1).setLength(this.params.minSpeed);
        }
        this.lookForward(boid);
    }

    closestObstacle(obstacles, position, radius, normal) {
        let closest = radius;
        for (const entity of obstacles) {
            closest = Math.min(closest, closestHitbox(entity, position, closest, normal));
        }
        return closest;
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
        _previous.copy(boid.position);
        this.fly(boid, delta);
        this.collide(boid);
    }

    fly(boid, delta) {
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
