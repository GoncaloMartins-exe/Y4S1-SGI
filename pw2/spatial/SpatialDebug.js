import { BVHHelper } from 'three-mesh-bvh';

/**
 * shows the boxes of the bvh in the scene (gui folder "Spatial Index"):
 * static entities in green, dynamic entities in orange and terrain in blue
 */
class SpatialDebug {
    /**
     * @param {THREE.Scene} scene
     * @param {SpatialIndex} index
     */
    constructor(scene, index) {
        this.scene = scene;
        this.index = index;

        // read by the gui
        this.showStaticBVH = false;
        this.showDynamicBVH = false;
        this.showTerrainBVH = false;
        this.depth = 8;

        this.helpers = {};
    }

    /**
     * called every frame (after the spatial index was updated)
     */
    update() {
        this.updateHelper('static', this.showStaticBVH, this.index.staticBVH, 0x33dd66);
        this.updateHelper('dynamic', this.showDynamicBVH, this.index.dynamicBVH, 0xff8833);
        this.updateHelper('terrain', this.showTerrainBVH, this.index.terrainCollider, 0x3399ff);
    }

    /**
     * @param {Object} source EntityBVH or TerrainCollider (both have a mesh and its bvh)
     */
    updateHelper(name, show, source, color) {
        let helper = this.helpers[name];

        // hidden, or the bvh was built again (terrain loaded, new vegetation)
        if (helper && (!show || !source || helper.bvh !== source.bvh)) {
            this.scene.remove(helper);
            helper.dispose();
            helper = this.helpers[name] = null;
        }
        if (!show || !source) return;

        if (!helper) {
            helper = this.helpers[name] = new BVHHelper(source.mesh, source.bvh, this.depth);
            helper.color.set(color);
            this.scene.add(helper);
        } else if (helper.depth !== this.depth || name === 'dynamic') {
            // the dynamic bvh is refitted every frame, so its boxes move
            helper.depth = this.depth;
            helper.update();
        }
    }
}

export { SpatialDebug };
