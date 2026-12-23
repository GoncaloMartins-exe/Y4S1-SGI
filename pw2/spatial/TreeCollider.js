import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const _matrix = new THREE.Matrix4();
const _vertex = new THREE.Vector3();
const _box = new THREE.Box3();

/**
 * trunk and branches of a tree in a single BufferGeometry, indexed by a bvh
 *
 * the branches are instances of one cylinder, so every instance is copied with its matrix into one geometry
 * (in the local space of the tree, the leaves are not included).
 * the trees of the same batch have the same model, so they share the same collider
 * and each tree only has its own matrix (entity.object.matrixWorld).
 * the geometry is only built the first time it is needed
 */
class TreeCollider {
    /**
     * @param {THREE.BufferGeometry} geometry geometry of one branch (a cylinder)
     * @param {THREE.Matrix4[]} matrices matrix of each branch in the local space of the tree
     */
    constructor(geometry, matrices) {
        this.branchGeometry = geometry;
        this.matrices = matrices;
        this.geometry = null;
        this.bvh = null;
    }

    /**
     * @returns {MeshBVH} bvh of the trunk and branches (local space of the tree)
     */
    getBVH() {
        if (!this.bvh) this.build();
        return this.bvh;
    }

    build() {
        const basePosition = this.branchGeometry.attributes.position;
        const baseIndex = this.branchGeometry.index ? this.branchGeometry.index.array : null;
        const vertexCount = basePosition.count;
        const indexCount = baseIndex ? baseIndex.length : vertexCount;
        const instances = this.matrices.length;

        const positions = new Float32Array(instances * vertexCount * 3);
        const IndexArray = instances * vertexCount > 65535 ? Uint32Array : Uint16Array;
        const index = new IndexArray(instances * indexCount);

        for (let i = 0; i < instances; i++) {
            const vertexOffset = i * vertexCount;
            for (let v = 0; v < vertexCount; v++) {
                _vertex.fromBufferAttribute(basePosition, v).applyMatrix4(this.matrices[i]);
                _vertex.toArray(positions, (vertexOffset + v) * 3);
            }
            for (let k = 0; k < indexCount; k++) {
                index[i * indexCount + k] = vertexOffset + (baseIndex ? baseIndex[k] : k);
            }
        }

        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        this.geometry.setIndex(new THREE.BufferAttribute(index, 1));
        this.bvh = new MeshBVH(this.geometry);
        this.geometry.boundsTree = this.bvh;
    }

    dispose() {
        if (!this.geometry) return;
        this.geometry.disposeBoundsTree();
        this.geometry.dispose();
        this.geometry = null;
        this.bvh = null;
    }

    /**
     * collider of a LSystemTree (the trees in the center of the scene)
     * @param {LSystemTree} tree
     */
    static fromTree(tree) {
        const matrices = [];
        for (let i = 0; i < tree.branches.count; i++) {
            const matrix = new THREE.Matrix4();
            tree.branches.getMatrixAt(i, matrix);
            matrices.push(matrix);
        }
        return new TreeCollider(tree.branches.geometry, matrices);
    }
}

/**
 * the scattered trees are drawn by batches (one InstancedMesh per species, cell and level of detail),
 * so there is no object for each tree. here each tree gets an object (not added to the scene)
 * with its place on the terrain, its world box and the collider of its batch
 * @param {Object[]} treeBatches batches of MyContents (mesh, entries, lod)
 * @param {Terrain} terrain
 * @returns {Object[]} { object, box, collider } for each tree
 */
function scatteredTrees(treeBatches, terrain) {
    // meshes of the high detail level of each batch (branches, leaves and vines)
    const batches = new Map();
    for (const batch of treeBatches) {
        if (batch.mesh.parent !== batch.lod.levels[0].object) continue;
        if (!batches.has(batch.lod)) batches.set(batch.lod, { branches: null, parts: [] });
        const item = batches.get(batch.lod);
        item.parts.push(batch);
        if (batch.mesh.name.endsWith('-branches')) item.branches = batch;
    }

    const trees = [];
    for (const [lod, { branches, parts }] of batches) {
        if (!branches) continue;

        // every tree of the batch has the same model, so the first one is enough
        const model = branches.entries[0].tree;
        const collider = new TreeCollider(
            branches.mesh.geometry,
            branches.entries.filter((entry) => entry.tree === model).map((entry) => entry.localMatrix)
        );

        // box of the whole model (branches, leaves and vines) in the local space of the tree
        const localBox = new THREE.Box3();
        for (const part of parts) {
            const geometry = part.mesh.geometry;
            if (!geometry.boundingBox) geometry.computeBoundingBox();
            for (const entry of part.entries) {
                if (entry.tree !== model) continue;
                localBox.union(_box.copy(geometry.boundingBox).applyMatrix4(entry.localMatrix));
            }
        }

        // same place, rotation and scale used by the batch to draw the tree
        for (const tree of lod.userData.treeEntries) {
            const object = new THREE.Object3D();
            object.position.set(tree.x, terrain.getHeightAt(tree.x, tree.z), tree.z);
            object.rotation.y = tree.rotation;
            object.scale.setScalar(tree.scale);
            object.updateMatrixWorld();
            object.userData.tree = tree;
            object.userData.species = tree.species;

            _matrix.copy(object.matrixWorld);
            trees.push({ object, box: localBox.clone().applyMatrix4(_matrix), collider });
        }
    }
    return trees;
}

export { TreeCollider, scatteredTrees };
