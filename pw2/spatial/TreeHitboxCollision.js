import * as THREE from 'three';
import { DRONE_HITBOX } from '../MyConstants.js';

const TREE_QUERY = { types: ['tree'] };
const LOCAL_AXES = [
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0, 0, 1)
];
const SAMPLE_SPACING = 0.05;

/**
 * Swept oriented-box collision checks against the same trunk and foliage
 * hitboxes used by the hitbox visualizer.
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
        this.treeCenter = new THREE.Vector3();
        this.treeQuaternion = new THREE.Quaternion();
        this.treeScale = new THREE.Vector3();
        this.treeHalfSize = new THREE.Vector3();
        this.treeAxes = makeAxes();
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
     * Tests the drone's swept hitbox against nearby tree hitboxes.
     * @param {THREE.Vector3} start world-space start position
     * @param {THREE.Vector3} end world-space end position
     * @param {THREE.Quaternion} startQuaternion drone orientation at the start
     * @param {THREE.Quaternion} endQuaternion drone orientation at the end
     * @param {THREE.Vector3} scale drone scale
     * @returns {boolean} true if the movement would hit a tree hitbox
     */
    intersectsMotion(start, end, startQuaternion, endQuaternion, scale) {
        this.midpoint.addVectors(start, end).multiplyScalar(0.5);
        const halfX = DRONE_HITBOX.HALF_X * Math.abs(scale.x);
        const halfY = DRONE_HITBOX.HALF_Y * Math.abs(scale.y);
        const halfZ = DRONE_HITBOX.HALF_Z * Math.abs(scale.z);
        const offsetY = DRONE_HITBOX.CENTER_Y * scale.y;
        const reach = Math.hypot(halfX, halfY + Math.abs(offsetY), halfZ);
        const queryRadius = start.distanceTo(end) * 0.5 + reach;
        this.spatialIndex.queryNeighbours(this.midpoint, queryRadius, TREE_QUERY, this.candidates);

        const travel = start.distanceTo(end);
        const rotationTravel = startQuaternion.angleTo(endQuaternion) * reach;
        const steps = Math.max(1, Math.ceil(Math.max(travel, rotationTravel) / SAMPLE_SPACING));
        this.prepareDroneSamples(start, end, startQuaternion, endQuaternion, scale, steps);

        for (const entity of this.candidates) {
            const parts = entity.hitboxParts;
            if (!parts) continue;

            const tree = entity.object;
            tree.updateWorldMatrix(true, false);
            const treeMatrix = tree.matrixWorld;
            treeMatrix.decompose(this.treeCenter, this.treeQuaternion, this.treeScale);
            if (this.treeScale.lengthSq() === 0) continue;
            setAxes(this.treeQuaternion, this.treeAxes);

            if (!parts.trunk.isEmpty()) {
                parts.trunk.getCenter(this.treeCenter).applyMatrix4(treeMatrix);
                parts.trunk.getSize(this.treeHalfSize).multiplyScalar(0.5);
                this.treeHalfSize.multiply(this.treeScale).set(
                    Math.abs(this.treeHalfSize.x),
                    Math.abs(this.treeHalfSize.y),
                    Math.abs(this.treeHalfSize.z)
                );

                if (this.intersectsTreeBox(steps, this.treeCenter, this.treeAxes, this.treeHalfSize)) return true;
            }

            for (const foliageMatrix of parts.foliage) {
                this.boxWorld.multiplyMatrices(treeMatrix, foliageMatrix);
                this.boxWorld.decompose(this.boxCenter, this.boxQuaternion, this.boxScale);
                if (this.boxScale.lengthSq() === 0) continue;
                this.boxHalfSize.set(
                    Math.abs(this.boxScale.x) * 0.5,
                    Math.abs(this.boxScale.y) * 0.5,
                    Math.abs(this.boxScale.z) * 0.5
                );
                setAxes(this.boxQuaternion, this.boxAxes);

                if (this.intersectsTreeBox(steps, this.boxCenter, this.boxAxes, this.boxHalfSize)) return true;
            }
        }

        return false;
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

    intersectsTreeBox(steps, boxCenter, boxAxes, boxHalfSize) {
        for (let step = 0; step < steps; step++) {
            const sample = this.samples[step];
            if (intersectsOBB(
                sample.center,
                sample.axes,
                sample.halfSize,
                boxCenter,
                boxAxes,
                boxHalfSize,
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
