import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

/**
 * geometry of the terrain for the spatial queries, indexed by a bvh
 *
 * the terrain mesh is displaced in the shader (displacementMap), so its BufferGeometry is still flat.
 * here the same plane gets the real heights (terrain.getHeightAt), so the bvh has the real triangles
 * (world space, so no matrix is needed to use it)
 */
class TerrainCollider {
    /**
     * @param {Terrain} terrain
     * @param {number} segments segments along each side (the terrain mesh uses 256)
     */
    constructor(terrain, segments = 256) {
        const size = terrain.terrainWidth;

        // same orientation as the terrain mesh (plane rotated -90 degrees in X)
        this.geometry = new THREE.PlaneGeometry(size, size, segments, segments);
        this.geometry.rotateX(-Math.PI / 2);

        const position = this.geometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
            position.setY(i, terrain.getHeightAt(position.getX(i), position.getZ(i)));
        }
        this.geometry.computeVertexNormals();
        this.geometry.computeBoundingBox();

        this.bvh = new MeshBVH(this.geometry);
        this.geometry.boundsTree = this.bvh;

        // only to show the bvh (BVHHelper needs a mesh)
        this.mesh = new THREE.Mesh(this.geometry);
    }

    dispose() {
        this.geometry.disposeBoundsTree();
        this.geometry.dispose();
    }
}

export { TerrainCollider };
