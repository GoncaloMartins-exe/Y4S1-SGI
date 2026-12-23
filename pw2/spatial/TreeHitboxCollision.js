import * as THREE from 'three';
import { DRONE_HITBOX } from '../MyConstants.js';

const OBSTACLE_QUERY = { types: ['tree', 'shrub', 'rock', 'log', 'tower'] };
const LOCAL_AXES = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1)
];
const SAMPLE_SPACING = 0.05;
const UNIT_BOX = new THREE.Box3(
    new THREE.Vector3(-0.5, -0.5, -0.5),
    new THREE.Vector3(0.5, 0.5, 0.5)
);

/**
 * Swept oriented-box collision checks against tree, shrub, rock, log and tower hitboxes.
 */
class TreeHitboxCollision {
    constructor(spatialIndex) {
        this.spatialIndex = spatialIndex;
        this.candidates = [];
        this.midpoint = new THREE.Vector3();
        this.samplePosition = new THREE.Vector3();
        this.droneCenter = new THREE.Vector3();
        this.droneOffset = new THREE.Vector3();
        this.droneQuaternion = new THREE.Quaternion();
        this.droneHalfSize = new THREE.Vector3();
        this.droneAxes = makeAxes();
        this.samples = [];
        this.boxCenter = new THREE.Vector3();
        this.boxQuaternion = new THREE.Quaternion();
        this.boxScale = new THREE.Vector3();
        this.boxHalfSize = new THREE.Vector3();
        this.boxAxes = makeAxes();
        this.centerDelta = new THREE.Vector3();
        this.satAxis = new THREE.Vector3();
        this.boxWorld = new THREE.Matrix4();
    }

    /**
    * Tests the drone's swept hitbox against nearby vegetation, rocks and logs.
     * @param {THREE.Vector3} start world-space start position
     * @param {THREE.Vector3} end world-space end position
     * @param {THREE.Quaternion} startQuaternion drone orientation at the start
     * @param {THREE.Quaternion} endQuaternion drone orientation at the end
     * @param {THREE.Vector3} scale drone scale
    * @returns {'trunk'|'branch'|'rock'|'soft'|null} solid hits stop the drone
     */
    intersectsMotion(start, end, startQuaternion, endQuaternion, scale) {
        this.midpoint.addVectors(start, end).multiplyScalar(0.5);
        const halfX = DRONE_HITBOX.HALF_X * Math.abs(scale.x);
        const halfY = DRONE_HITBOX.HALF_Y * Math.abs(scale.y);
        const halfZ = DRONE_HITBOX.HALF_Z * Math.abs(scale.z);
        const offsetY = DRONE_HITBOX.CENTER_Y * scale.y;
        const reach = Math.hypot(halfX, halfY + Math.abs(offsetY), halfZ);
        const queryRadius = start.distanceTo(end) * 0.5 + reach;
        this.spatialIndex.queryNeighbours(this.midpoint, queryRadius, OBSTACLE_QUERY, this.candidates);

        const travel = start.distanceTo(end);
        const rotationTravel = startQuaternion.angleTo(endQuaternion) * reach;
        const steps = Math.max(1, Math.ceil(Math.max(travel, rotationTravel) / SAMPLE_SPACING));
        this.prepareDroneSamples(start, end, startQuaternion, endQuaternion, scale, steps);

        // Trunks, branches and rocks stop the drone before soft obstacles are checked.
        for (const entity of this.candidates) {
            const parts = entity.hitboxParts;
            if (!parts) continue;

            const obstacle = entity.object;
            if (entity.type === 'tower' && !obstacle.visible) continue;
            obstacle.updateWorldMatrix(true, false);
            const obstacleMatrix = obstacle.matrixWorld;

            if (parts.trunk && !parts.trunk.isEmpty() && this.intersectsLocalBox(steps, parts.trunk, obstacleMatrix)) {
                return 'trunk';
            }

            if (entity.type === 'rock' && parts.box && !parts.box.isEmpty()
                && this.intersectsLocalBox(steps, parts.box, obstacleMatrix)) {
                return 'rock';
            }

            for (const branchMatrix of parts.branches ?? []) {
                this.boxWorld.multiplyMatrices(obstacleMatrix, branchMatrix);
                if (this.intersectsLocalBox(steps, UNIT_BOX, this.boxWorld)) return 'branch';
            }
        }

        for (const entity of this.candidates) {
            const parts = entity.hitboxParts;
            if (!parts) continue;

            const obstacle = entity.object;
            obstacle.updateWorldMatrix(true, false);
            const obstacleMatrix = obstacle.matrixWorld;

            if (parts.box && !parts.box.isEmpty() && this.intersectsLocalBox(steps, parts.box, obstacleMatrix)) {
                return 'soft';
            }

            for (const foliageMatrix of parts.foliage ?? []) {
                this.boxWorld.multiplyMatrices(obstacleMatrix, foliageMatrix);
                if (this.intersectsLocalBox(steps, UNIT_BOX, this.boxWorld)) return 'soft';
            }
        }

        return null;
    }

    prepareDroneSamples(start, end, startQuaternion, endQuaternion, scale, steps) {
        this.droneHalfSize.set(
            DRONE_HITBOX.HALF_X * Math.abs(scale.x),
            DRONE_HITBOX.HALF_Y * Math.abs(scale.y),
            DRONE_HITBOX.HALF_Z * Math.abs(scale.z)
        );

        while (this.samples.length < steps) {
            this.samples.push({
                center: new THREE.Vector3(),
                halfSize: new THREE.Vector3(),
                axes: makeAxes()
            });
        }

        for (let step = 1; step <= steps; step++) {
            const t = step / steps;
            this.samplePosition.lerpVectors(start, end, t);
            this.droneQuaternion.copy(startQuaternion).slerp(endQuaternion, t);
            this.droneCenter.copy(this.samplePosition);
            this.droneOffset.set(0, DRONE_HITBOX.CENTER_Y * scale.y, 0)
                .applyQuaternion(this.droneQuaternion);
            this.droneCenter.add(this.droneOffset);
            setAxes(this.droneQuaternion, this.droneAxes);
            const sample = this.samples[step - 1];
            sample.center.copy(this.droneCenter);
            sample.halfSize.copy(this.droneHalfSize);
            for (let i = 0; i < 3; i++) sample.axes[i].copy(this.droneAxes[i]);
        }
    }

    intersectsLocalBox(steps, localBox, matrix) {
        matrix.decompose(this.boxCenter, this.boxQuaternion, this.boxScale);
        if (this.boxScale.lengthSq() === 0) return false;
        localBox.getCenter(this.boxCenter).applyMatrix4(matrix);
        localBox.getSize(this.boxHalfSize).multiplyScalar(0.5).multiply(this.boxScale);
        this.boxHalfSize.set(
            Math.abs(this.boxHalfSize.x),
            Math.abs(this.boxHalfSize.y),
            Math.abs(this.boxHalfSize.z)
        );
        setAxes(this.boxQuaternion, this.boxAxes);

        for (let step = 0; step < steps; step++) {
            const sample = this.samples[step];
            if (intersectsOBB(
                sample.center,
                sample.axes,
                sample.halfSize,
                this.boxCenter,
                this.boxAxes,
                this.boxHalfSize,
                this.centerDelta,
                this.satAxis
            )) return true;
        }
        return false;
    }
}

function makeAxes() {
    return LOCAL_AXES.map((axis) => axis.clone());
}

function setAxes(quaternion, axes) {
    for (let i = 0; i < 3; i++) axes[i].copy(LOCAL_AXES[i]).applyQuaternion(quaternion);
}

function intersectsOBB(centerA, axesA, halfA, centerB, axesB, halfB, delta, axis) {
    delta.subVectors(centerB, centerA);

    for (let i = 0; i < 3; i++) {
        if (separatesOnAxis(axesA[i], delta, axesA, halfA, axesB, halfB)) return false;
        if (separatesOnAxis(axesB[i], delta, axesA, halfA, axesB, halfB)) return false;
    }

    for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
            axis.crossVectors(axesA[i], axesB[j]);
            if (axis.lengthSq() > 1e-12 && separatesOnAxis(axis, delta, axesA, halfA, axesB, halfB)) {
                return false;
            }
        }
    }
    return true;
}

function separatesOnAxis(axis, delta, axesA, halfA, axesB, halfB) {
    const distance = Math.abs(delta.dot(axis));
    let radiusA = 0;
    let radiusB = 0;
    for (let i = 0; i < 3; i++) {
        radiusA += halfA.getComponent(i) * Math.abs(axis.dot(axesA[i]));
        radiusB += halfB.getComponent(i) * Math.abs(axis.dot(axesB[i]));
    }
    return distance > radiusA + radiusB + 1e-8;
}

export { TreeHitboxCollision };
