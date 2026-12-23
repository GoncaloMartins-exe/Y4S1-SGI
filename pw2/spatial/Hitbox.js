import * as THREE from 'three';
import { HITBOX_CONSTANTS, DRONE_HITBOX } from '../MyConstants.js';
import { LSystemTree } from '../objects/LSystemTree.js';

const UNIT_BOX_EDGES = (() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(box);
    const array = edges.attributes.position.array;
    edges.dispose();
    box.dispose();
    return array;
})();

const Y_AXIS = new THREE.Vector3(0, 1, 0);
const IDENTITY_QUAT = new THREE.Quaternion();

class Hitbox {
    /**
     * @param {MyContents} contents the contents object
     */
    constructor(contents) {
        this.contents = contents;
        this.objects = [];
        this.materials = new Map();
        this.visible = false;
        this.edgeGeometry = new THREE.BufferGeometry();
        this.edgeGeometry.setAttribute('position', new THREE.BufferAttribute(UNIT_BOX_EDGES, 3));
    }

    /**
     * @param {boolean} visible
     */
    setVisible(visible) {
        this.visible = visible;
        if (visible) this.build();
        else this.clear();
    }

    /**
     * removes the current hitboxes from the scene (and frees their resources)
     */
    clear() {
        for (const object of this.objects) {
            if (object.parent) object.parent.remove(object);
            if (object.geometry && object.geometry !== this.edgeGeometry) {
                object.geometry.dispose();
            }
        }
        for (const material of this.materials.values()) {
            material.dispose();
        }
        this.objects = [];
        this.materials.clear();
    }

    /**
     * (re)builds hitboxes and adds them to the scene
     */
    build() {
        this.clear();
        if (!this.visible) return;

        // Drone
        this.addFixedBox(this.contents.drone, HITBOX_CONSTANTS.COLORS.drone);

        // Árvores centrais, troncos, rocks, owl e bats; arbustos são tratados folha a folha abaixo.
        for (const root of this.collectRoots()) {
            if (this.isTreeLOD(root)) {
                this.addTreeBoxes(root);
            } else {
                this.addBox(root);
            }
        }

        for (const { object } of this.contents.shrubPlacements ?? []) {
            this.addShrubFoliageBoxes(object);
        }

        const tower = this.contents.watchTower;
        for (const matrix of tower?.getHitboxParts().branches ?? []) {
            const lines = this.makeLines(HITBOX_CONSTANTS.COLORS.tower);
            matrix.decompose(lines.position, lines.quaternion, lines.scale);
            tower.add(lines);
            this.objects.push(lines);
        }

        // Árvores distantes (~800): tronco + múltiplas caixas de ramos/folhagem por cada árvore
        this.addBatchedTrees();
    }

    /**
     * Checks if a LOD object is one of the central trees (ignoring shrubs in vegetationGroup)
     * @param {THREE.Object3D} object
     * @returns {boolean}
     */
    isTreeLOD(object) {
        return Boolean(
            object.isLOD &&
            object.parent !== this.contents.vegetationGroup &&
            object.levels?.[0]?.object instanceof LSystemTree
        );
    }

    /**
     * every non-batched object that should get a hitbox
     * @returns {THREE.Object3D[]}
     */
    collectRoots() {
        const roots = [];
        if (this.contents.owl) roots.push(this.contents.owl);
        roots.push(...(this.contents.bats ?? []), ...(this.contents.flockBats ?? []));

        for (const group of [this.contents.forestGroup, this.contents.groundGroup]) {
            if (!group) continue;
            group.traverse((object) => {
                if (object.isLOD && !object.userData.treeEntries) roots.push(object);
            });
        }
        return roots;
    }

    /**
     * adds one fixed-size box (local half extents) as a child of the object
     * @param {THREE.Object3D} object
     * @param {number|string} color
     */
    addFixedBox(object, color) {
        if (!object) return;
        const lines = this.makeLines(color);
        lines.scale.set(DRONE_HITBOX.HALF_X * 2, DRONE_HITBOX.HALF_Y * 2, DRONE_HITBOX.HALF_Z * 2);
        lines.position.set(0, DRONE_HITBOX.CENTER_Y, 0);
        object.add(lines);
        this.objects.push(lines);
    }

    /**
     * adds one box matching the object's local bounding box as a child of the object
     * @param {THREE.Object3D} object
     */
    addBox(object) {
        const box = this.computeLocalBox(object);
        if (box.isEmpty()) return;

        const lines = this.makeLines(this.colorOf(object));
        box.getCenter(lines.position);
        box.getSize(lines.scale);
        object.add(lines);
        this.objects.push(lines);
    }

    /**
     * Adds one visual hitbox for each leaf in a shrub.
     * @param {THREE.LOD} shrubLOD
     */
    addShrubFoliageBoxes(shrubLOD) {
        const shrub = shrubLOD.levels?.[0]?.object;
        if (!(shrub instanceof LSystemTree)) return;

        const { foliage } = shrub.getHitboxParts();
        for (const matrix of foliage) {
            const lines = this.makeLines(HITBOX_CONSTANTS.COLORS.bush);
            matrix.decompose(lines.position, lines.quaternion, lines.scale);
            shrubLOD.add(lines);
            this.objects.push(lines);
        }
    }

    /**
        * adds trunk, branch and individual foliage hitboxes
     * @param {THREE.LOD} treeLOD
     */
    addTreeBoxes(treeLOD) {
        const treeModel = treeLOD.levels[0].object;
        const { trunk, branches, foliage } = treeModel.getHitboxParts();
        const c = HITBOX_CONSTANTS.COLORS;

        if (!trunk.isEmpty()) {
            const trunkLines = this.makeLines(c.treeTrunk ?? c.tree);
            trunk.getCenter(trunkLines.position);
            trunk.getSize(trunkLines.scale);
            treeLOD.add(trunkLines);
            this.objects.push(trunkLines);
        }

        for (const matrix of branches) {
            const lines = this.makeLines(c.treeBranch ?? c.treeTrunk ?? c.tree);
            matrix.decompose(lines.position, lines.quaternion, lines.scale);
            treeLOD.add(lines);
            this.objects.push(lines);
        }

        for (const matrix of foliage) {
            const lines = this.makeLines(c.tree);
            matrix.decompose(lines.position, lines.quaternion, lines.scale);
            treeLOD.add(lines);
            this.objects.push(lines);
        }
    }

    /**
        * adds trunk, branch and individual foliage hitboxes for every instanced tree
     */
    addBatchedTrees() {
        const batches = this.contents.treeBatches;
        const terrain = this.contents.terrain;
        const scene = this.contents.app?.scene;
        if (!batches || !terrain || !scene) return;

        const uniqueTrees = new Set();
        for (const batch of batches) {
            if (batch.mesh.parent !== batch.lod.levels[0].object) continue;
            for (const entry of batch.entries) {
                if (entry.tree.hitboxParts) uniqueTrees.add(entry.tree);
            }
        }

        const trunkPositions = [];
        const branchPositions = [];
        const foliagePositions = [];

        const treePos = new THREE.Vector3();
        const treeQuat = new THREE.Quaternion();
        const treeScale = new THREE.Vector3();
        const treeMatrix = new THREE.Matrix4();

        const boxCenter = new THREE.Vector3();
        const boxSize = new THREE.Vector3();
        const boxMatrix = new THREE.Matrix4();
        const worldBoxMatrix = new THREE.Matrix4();
        const vertex = new THREE.Vector3();

        const appendBoxEdges = (box, targetArray) => {
            if (box.isEmpty()) return;
            box.getCenter(boxCenter);
            box.getSize(boxSize);
            boxMatrix.compose(boxCenter, IDENTITY_QUAT, boxSize);
            worldBoxMatrix.multiplyMatrices(treeMatrix, boxMatrix);

            for (let i = 0; i < UNIT_BOX_EDGES.length; i += 3) {
                vertex.set(UNIT_BOX_EDGES[i], UNIT_BOX_EDGES[i + 1], UNIT_BOX_EDGES[i + 2]);
                vertex.applyMatrix4(worldBoxMatrix);
                targetArray.push(vertex.x, vertex.y, vertex.z);
            }
        };

        for (const tree of uniqueTrees) {
            treePos.set(tree.x, terrain.getHeightAt(tree.x, tree.z), tree.z);
            treeQuat.setFromAxisAngle(Y_AXIS, tree.rotation);
            treeScale.setScalar(tree.scale);
            treeMatrix.compose(treePos, treeQuat, treeScale);

            const { trunk, branches, foliage } = tree.hitboxParts;
            appendBoxEdges(trunk, trunkPositions);
            for (const matrix of branches ?? []) {
                worldBoxMatrix.multiplyMatrices(treeMatrix, matrix);
                for (let i = 0; i < UNIT_BOX_EDGES.length; i += 3) {
                    vertex.set(UNIT_BOX_EDGES[i], UNIT_BOX_EDGES[i + 1], UNIT_BOX_EDGES[i + 2]);
                    vertex.applyMatrix4(worldBoxMatrix);
                    branchPositions.push(vertex.x, vertex.y, vertex.z);
                }
            }
            for (const matrix of foliage) {
                worldBoxMatrix.multiplyMatrices(treeMatrix, matrix);
                for (let i = 0; i < UNIT_BOX_EDGES.length; i += 3) {
                    vertex.set(UNIT_BOX_EDGES[i], UNIT_BOX_EDGES[i + 1], UNIT_BOX_EDGES[i + 2]);
                    vertex.applyMatrix4(worldBoxMatrix);
                    foliagePositions.push(vertex.x, vertex.y, vertex.z);
                }
            }
        }

        const c = HITBOX_CONSTANTS.COLORS;
        const addMergedLines = (positions, color) => {
            if (positions.length === 0) return;
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            const lines = this.makeLines(color, geometry);
            scene.add(lines);
            this.objects.push(lines);
        };

        addMergedLines(trunkPositions, c.treeTrunk ?? c.tree);
        addMergedLines(branchPositions, c.treeBranch ?? c.treeTrunk ?? c.tree);
        addMergedLines(foliagePositions, c.tree);
    }

    /**
     * color of the hitbox according to the object kind
     * @param {THREE.Object3D} object
     * @returns {number|string}
     */
    colorOf(object) {
        const c = HITBOX_CONSTANTS.COLORS;
        if (object === this.contents.owl) return c.owl;
        if (object.parent === this.contents.vegetationGroup) return c.bush;
        if (object.userData.isLog) return c.log;
        if (object.parent === this.contents.groundGroup) return c.rock;
        if (this.contents.bats?.includes(object) || this.contents.flockBats?.includes(object)) return c.bat;
        return c.tree;
    }

    /**
     * @param {number|string} color
     * @param {THREE.BufferGeometry} [geometry]
     * @returns {THREE.LineSegments}
     */
    makeLines(color, geometry = this.edgeGeometry) {
        let material = this.materials.get(color);
        if (!material) {
            material = new THREE.LineBasicMaterial({
                color,
                transparent: true,
                opacity: HITBOX_CONSTANTS.OPACITY,
                depthTest: false
            });
            this.materials.set(color, material);
        }
        const lines = new THREE.LineSegments(geometry, material);
        lines.renderOrder = 999;
        return lines;
    }

    /**
     * bounding box of an object in its own local space
     * @param {THREE.Object3D} object
     * @returns {THREE.Box3}
     */
    computeLocalBox(object) {
        return computeLocalBox(object);
    }
}

/**
 * Bounding box in an object's local space, including child and instance transforms.
 * @param {THREE.Object3D} object
 * @returns {THREE.Box3}
 */
function computeLocalBox(object) {
    object.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(object.matrixWorld).invert();
    const target = object.isLOD ? object.levels[0].object : object;

    const box = new THREE.Box3();
    const base = new THREE.Matrix4();
    const instance = new THREE.Matrix4();
    const matrix = new THREE.Matrix4();
    const geometryBox = new THREE.Box3();

    const visit = (child) => {
        if (child.userData?.excludeFromHitbox) return;

        if (child.isMesh && child.geometry) {
            child.geometry.computeBoundingBox();
            geometryBox.copy(child.geometry.boundingBox);
            base.multiplyMatrices(inverse, child.matrixWorld);

            if (child.isInstancedMesh) {
                for (let i = 0; i < child.count; i++) {
                    child.getMatrixAt(i, instance);
                    matrix.multiplyMatrices(base, instance);
                    box.union(geometryBox.clone().applyMatrix4(matrix));
                }
            } else {
                box.union(geometryBox.clone().applyMatrix4(base));
            }
        }

        for (const descendant of child.children) visit(descendant);
    };
    visit(target);

    return box;
}

export { Hitbox, computeLocalBox };
