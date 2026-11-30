import * as THREE from 'three';
import { HITBOX_CONSTANTS, DRONE_HITBOX } from '../MyConstants.js';

const UNIT_BOX_EDGES = (() => {
    const box = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.EdgesGeometry(box);
    const array = edges.attributes.position.array;
    edges.dispose();
    box.dispose();
    return array;
})();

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
        }
        for (const material of this.materials.values()) {
            material.dispose();
        }
        this.objects = [];
        this.materials.clear();
    }

    /**
     * (re)builds one hitbox per object and adds it to the scene
     */
    build() {
        this.clear();
        if (!this.visible) return;

        // Drone
        this.addFixedBox(this.contents.drone, HITBOX_CONSTANTS.COLORS.drone);

        // Árvores centrais (9), arbustos (bush/fern), tronco (log), pedras (rock), coruja (owl) e morcegos (bat)
        for (const root of this.collectRoots()) this.addBox(root);

        // Árvores distantes: uma caixa individual por cada árvore desenhada
        this.addBatchedTrees();
    }

    /**
     * every non-batched object that should get a hitbox
     * @returns {THREE.Object3D[]}
     */
    collectRoots() {
        const roots = [];
        if (this.contents.owl) roots.push(this.contents.owl);
        roots.push(...(this.contents.bats ?? []), ...(this.contents.flockBats ?? []));

        for (const group of [this.contents.forestGroup, this.contents.vegetationGroup, this.contents.groundGroup]) {
            if (!group) continue;
            group.traverse((object) => {
                // Os LODs das células de árvores batched têm userData.treeEntries e são tratados em addBatchedTrees()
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
     * adds one individual hitbox per tree across all instanced tree batches
     */
    addBatchedTrees() {
        const batches = this.contents.treeBatches;
        const terrain = this.contents.terrain;
        if (!batches || !terrain) return;

        // Agrupa as geometrias locais por cada árvore individual (usando apenas o nível LOD 0)
        const perTree = new Map();
        const geometryBox = new THREE.Box3();
        const instanceBox = new THREE.Box3();

        for (const batch of batches) {
            if (batch.mesh.parent !== batch.lod.levels[0].object) continue;

            batch.mesh.geometry.computeBoundingBox();
            geometryBox.copy(batch.mesh.geometry.boundingBox);

            for (const entry of batch.entries) {
                let record = perTree.get(entry.tree);
                if (!record) {
                    record = { tree: entry.tree, lod: batch.lod, box: new THREE.Box3() };
                    perTree.set(entry.tree, record);
                }
                instanceBox.copy(geometryBox).applyMatrix4(entry.localMatrix);
                record.box.union(instanceBox);
            }
        }

        const center = new THREE.Vector3();
        const size = new THREE.Vector3();
        const yAxis = new THREE.Vector3(0, 1, 0);

        for (const { tree, lod, box } of perTree.values()) {
            if (box.isEmpty()) continue;

            box.getCenter(center);
            box.getSize(size);

            const lines = this.makeLines(HITBOX_CONSTANTS.COLORS.tree);
            const offset = center.clone().multiplyScalar(tree.scale).applyAxisAngle(yAxis, tree.rotation);

            lines.position.set(
                tree.x - lod.position.x + offset.x,
                terrain.getHeightAt(tree.x, tree.z) - lod.position.y + offset.y,
                tree.z - lod.position.z + offset.z
            );
            lines.rotation.y = tree.rotation;
            lines.scale.set(size.x * tree.scale, size.y * tree.scale, size.z * tree.scale);

            lod.add(lines);
            this.objects.push(lines);
        }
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
        if (object.parent === this.contents.groundGroup) {
            return object.userData.isLog ? c.log : c.rock;
        }
        if (this.contents.bats?.includes(object) || this.contents.flockBats?.includes(object)) return c.bat;
        return c.tree;
    }

    /**
     * @param {number|string} color
     * @returns {THREE.LineSegments}
     */
    makeLines(color) {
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
        const lines = new THREE.LineSegments(this.edgeGeometry, material);
        lines.renderOrder = 999;
        return lines;
    }

    /**
     * bounding box of an object in its own local space
     * @param {THREE.Object3D} object
     * @returns {THREE.Box3}
     */
    computeLocalBox(object) {
        object.updateMatrixWorld(true);
        const inverse = new THREE.Matrix4().copy(object.matrixWorld).invert();
        const target = object.isLOD ? object.levels[0].object : object;

        const box = new THREE.Box3();
        const base = new THREE.Matrix4();
        const instance = new THREE.Matrix4();
        const matrix = new THREE.Matrix4();
        const geometryBox = new THREE.Box3();

        target.traverse((child) => {
            if (!child.isMesh || !child.geometry) return;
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
        });

        return box;
    }
}

export { Hitbox };