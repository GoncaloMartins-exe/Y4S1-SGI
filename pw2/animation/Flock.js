import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;

const FLOOR_CLEARANCE = 0.5;    // boids never fly lower than this above the ground

const _forward = new THREE.Vector3();
const _toOther = new THREE.Vector3();
const _alignment = new THREE.Vector3();
const _cohesion = new THREE.Vector3();
const _separation = new THREE.Vector3();
const _steer = new THREE.Vector3();
const _target = new THREE.Vector3();
const BAT_TYPES = ['bat'];

// flock of boids with the Reynolds rules: separation, alignment and cohesion
// each boid only sees the neighbours inside its perception radius and field of view
class Flock {

    /**
     * @param {THREE.Object3D[]} objects objects moved by the flock (they look along +Z)
     * @param {Object} params                   rule parameters, read every frame (the gui can change them)
     * @param {number} params.separation        weight of the separation rule
     * @param {number} params.alignment         weight of the alignment rule
     * @param {number} params.cohesion          weight of the cohesion rule
     * @param {number} params.perceptionRadius  distance at which a boid sees its neighbours
     * @param {number} params.separationRadius  distance at which a boid moves away from a neighbour
     * @param {number} params.fieldOfView       field of view in degrees
     * @param {number} params.minSpeed
     * @param {number} params.maxSpeed
     * @param {number} params.maxAcceleration
     * @param {Object} bounds                   area where the flock flies
     * @param {number} bounds.radius            horizontal radius around the roost
     * @param {number} bounds.minAltitude       above the ground
     * @param {number} bounds.maxAltitude       above the ground
     * @param {number} bounds.strength          how hard the boids are pushed back inside
     * @param {Function} bounds.groundHeight    (x, z) => ground height
     */
    constructor(objects, params, bounds) {
        this.params = params;
        this.bounds = bounds;

        this.time = 0;
        this.roosts = [];
        this.random = Math.random;

        // only the active boids fly (the others are still in the roost)
        this.boids = objects.map((object) => ({
            object,
            position: object.position,
            velocity: new THREE.Vector3(),
            acceleration: new THREE.Vector3(),
            active: false,
            releaseTime: 0,
            roost: null
        }));

        this.spatialIndex = null;
        this.neighbourTypes = BAT_TYPES;
        this.boidOf = new Map(this.boids.map((boid) => [boid.object, boid]));
        this._entities = [];
        this._candidates = [];
        this._query = { types: this.neighbourTypes, exclude: null };
    }

    setSpatialIndex(index) {
        this.spatialIndex = index;
    }

    usesBVH() {
        return this.spatialIndex !== null && this.spatialIndex.useBVH;
    }

    neighbourRadius() {
        return this.params.perceptionRadius;
    }

    neighbourCandidates(boid) {
        if (!this.usesBVH()) return this.boids;

        this._query.types = this.neighbourTypes;
        this._query.exclude = boid.object;
        this.spatialIndex.queryNeighbours(boid.position, this.neighbourRadius(), this._query, this._entities);
        this._candidates.length = 0;
        for (const entity of this._entities) {
            const other = this.boidOf.get(entity.object);
            if (other) this._candidates.push(other);
        }
        return this._candidates;
    }

    /**
     * crepuscular emergence: the boids are shared by the roosts and leave them one at a time
     * each group flies around its own roost
     * @param {Object[]} roosts
     * @param {THREE.Vector3} roosts[].position   exit of the roost
     * @param {THREE.Vector3} roosts[].direction  direction in which the boids leave (normalized)
     * @param {number} interval                   average time between two boids of the colony (seconds)
     * @param {Function} random                   returns numbers in [0, 1)
     */
    emerge(roosts, interval, random = Math.random) {
        this.roosts = roosts;
        this.random = random;
        this.time = 0;

        const roostInterval = interval * roosts.length;
        const releaseTimes = roosts.map(() => roostInterval * random());
        this.boids.forEach((boid, i) => {
            const index = Math.floor(i * roosts.length / this.boids.length);
            boid.roost = roosts[index];
            boid.active = false;
            boid.releaseTime = releaseTimes[index];
            boid.object.visible = false;

            // irregular gaps between the boids
            releaseTimes[index] += roostInterval * (0.5 + random());
        });
    }

    /**
     * @param {number} delta seconds since the last frame
     */
    update(delta) {
        if (delta <= 0) return;

        this.time += delta;
        for (const boid of this.boids) {
            if (!boid.active && boid.roost && this.time >= boid.releaseTime) this.release(boid);
        }

        // first every boid decides where to go, then they all move
        // (so no boid reacts to a neighbour that already moved in this frame)
        const start = performance.now();
        for (const boid of this.boids) if (boid.active) this.computeAcceleration(boid);
        if (this.spatialIndex) this.spatialIndex.recordTime('flocking', start);

        for (const boid of this.boids) if (boid.active) this.move(boid, delta);
    }

    /**
     * the boid leaves the roost: it appears at the exit, flying outwards
     * @param {Object} boid
     */
    release(boid) {
        const { position, direction } = boid.roost;
        const { minSpeed, maxSpeed } = this.params;
        const random = this.random;

        _toOther.set(random() - 0.5, random() - 0.5, random() - 0.5);
        boid.position.copy(position).addScaledVector(_toOther, 0.3);

        _toOther.set(random() - 0.5, random() - 0.5, random() - 0.5);
        boid.velocity.copy(direction).addScaledVector(_toOther, 0.6)
            .setLength(lerp(minSpeed, maxSpeed, random()));
        boid.acceleration.set(0, 0, 0);

        boid.active = true;
        boid.object.visible = true;
        this.lookForward(boid);
    }

    /**
     * sum of the three rules (limited to the max acceleration) and the bounds
     * @param {Object} boid
     */
    computeAcceleration(boid) {
        const params = this.params;
        const cosHalfFov = Math.cos(THREE.MathUtils.degToRad(params.fieldOfView) / 2);

        _forward.copy(boid.velocity).normalize();
        _alignment.set(0, 0, 0);
        _cohesion.set(0, 0, 0);
        _separation.set(0, 0, 0);

        let neighbours = 0;

        for (const other of this.neighbourCandidates(boid)) {
            if (other === boid || !other.active) continue;

            _toOther.subVectors(other.position, boid.position);
            const distance = _toOther.length();
            if (distance === 0 || distance > params.perceptionRadius) continue;

            // outside the field of view (behind the boid)
            if (_forward.dot(_toOther) < cosHalfFov * distance) continue;

            _alignment.add(other.velocity);
            _cohesion.add(other.position);
            neighbours++;

            if (distance < params.separationRadius) {
                // away from the neighbour, stronger when it is closer (1 when touching, 0 at the radius)
                _separation.addScaledVector(_toOther, -(1 - distance / params.separationRadius) / distance);
            }
        }

        const acceleration = boid.acceleration.set(0, 0, 0);
        const maxAcceleration = params.maxAcceleration;

        if (neighbours > 0) {
            // rule 2 (alignment): steer to the average direction of the neighbours
            // (desired velocity minus current velocity)
            _alignment.setLength(params.maxSpeed).sub(boid.velocity).clampLength(0, maxAcceleration);
            acceleration.addScaledVector(_alignment, params.alignment);

            // rule 3 (cohesion): towards the center of the neighbours, stronger when it is further away
            _cohesion.divideScalar(neighbours).sub(boid.position)
                .multiplyScalar(maxAcceleration / params.perceptionRadius);
            acceleration.addScaledVector(_cohesion, params.cohesion);
        }

        // rule 1 (separation): away from the neighbours that are too close
        _separation.clampLength(0, 1).multiplyScalar(maxAcceleration);
        acceleration.addScaledVector(_separation, params.separation);

        acceleration.clampLength(0, maxAcceleration);

        // added after the limit so the boids always come back
        this.addBoundsAcceleration(boid);
    }

    /**
     * pushes the boid back inside the area and between the min and max altitude
     * it works like a damped spring: the further outside, the stronger the push,
     * and the speed going outwards is braked so the boid does not go too far
     * @param {Object} boid
     */
    addBoundsAcceleration(boid) {
        const { radius, minAltitude, maxAltitude, strength, groundHeight } = this.bounds;
        const { position, velocity, acceleration } = boid;
        const center = boid.roost.position;
        const damping = 2 * Math.sqrt(strength);    // critical damping

        // horizontal: back towards the roost
        _steer.set(center.x - position.x, 0, center.z - position.z);
        const distance = _steer.length();
        if (distance > radius) {
            _steer.divideScalar(distance);
            const outwardSpeed = Math.max(-velocity.dot(_steer), 0);
            acceleration.addScaledVector(_steer, strength * (distance - radius) + damping * outwardSpeed);
        }

        // vertical: between the min and max altitude above the ground
        const altitude = position.y - groundHeight(position.x, position.z);
        if (altitude < minAltitude) {
            acceleration.y += strength * (minAltitude - altitude) + damping * Math.max(-velocity.y, 0);
        } else if (altitude > maxAltitude) {
            acceleration.y -= strength * (altitude - maxAltitude) + damping * Math.max(velocity.y, 0);
        }
    }

    /**
     * integrates the velocity and position, and turns the object to where it is flying
     * @param {Object} boid
     * @param {number} delta
     */
    move(boid, delta) {
        const { minSpeed, maxSpeed } = this.params;
        const velocity = boid.velocity;

        velocity.addScaledVector(boid.acceleration, delta);

        // bats cannot hover, so they keep a minimum speed
        const speed = velocity.length();
        if (speed > maxSpeed) {
            velocity.setLength(maxSpeed);
        } else if (speed < minSpeed) {
            if (speed === 0) velocity.set(0, 0, 1);
            velocity.setLength(minSpeed);
        }

        const position = boid.position;
        position.addScaledVector(velocity, delta);

        const floor = this.bounds.groundHeight(position.x, position.z) + FLOOR_CLEARANCE;
        if (position.y < floor) {
            position.y = floor;
            if (velocity.y < 0) velocity.y = 0;
        }

        this.lookForward(boid);
    }

    /**
     * +Z of the object looks along the velocity
     * @param {Object} boid
     */
    lookForward(boid) {
        _target.addVectors(boid.position, boid.velocity);
        boid.object.lookAt(_target);
    }
}

export { Flock };
