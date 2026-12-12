import * as THREE from 'three';
import './BVHSetup.js';
import { EntityBVH, createEntity } from './EntityBVH.js';
import { TerrainCollider } from './TerrainCollider.js';
import { TreeCollider } from './TreeCollider.js';
import { QueryStats } from './QueryStats.js';

const _sphere = new THREE.Sphere();
const DYNAMIC_REBUILD_FRAMES = 10;

/**
 * spatial index of the scene (bvh)
 *
 *   static entities   trees, shrubs, rocks, log and mushrooms (bvh built again only when they change)
 *   dynamic entities  drone, owl and flocking bats (bvh refitted every frame)
 *   terrain           real geometry of the terrain in a bvh (this.terrainCollider.bvh)
 *   trees             trunk and branches in a bvh, local space of the tree (entity.collider.getBVH())
 *
 * entity: { object, type, center, radius, box, dynamic, collider (trees only) }
 */
class SpatialIndex {
    constructor() {
        this.staticEntities = [];
        this.dynamicEntities = [];
        this.staticBVH = null;
        this.dynamicBVH = null;
        this.terrainCollider = null;

        this.useBVH = true;
        this.stats = new QueryStats();
        this.framesSinceRebuild = 0;

        this._query = { types: null, exclude: null, target: null };
        this._accept = (entity) => {
            const { types, exclude, target } = this._query;
            if (entity.object === exclude) return;
            if (types && !types.includes(entity.type)) return;
            // a hidden object is not in the scene (e.g. the owl turned off, the bats in keyframes mode)
            if (entity.dynamic && !isShown(entity.object)) return;
            target.push(entity);
        };
    }

    recordTime(name, start, average = true) {
        this.stats.record(this.useBVH, name, performance.now() - start, average);
    }

    /**
     * adds an object that does not move (call buildStatic() after adding them)
     * @param {THREE.Object3D} object
     * @param {string} type 'tree', 'shrub', 'rock', 'log', 'mushroom', ...
     * @param {Object} options
     * @param {THREE.Box3} options.box world box, if it can not be computed from the meshes of the object
     * @param {TreeCollider} options.collider trunk and branches of a tree
    * @param {Object} options.hitboxParts trunk, branch and foliage hitboxes of a tree
     */
    addStatic(object, type, { box = null, collider = null, hitboxParts = null } = {}) {
        const entity = createEntity(object, type, false, box);
        entity.hitboxParts = hitboxParts;
        if (type === 'tree') entity.collider = collider ?? TreeCollider.fromTree(object);
        this.staticEntities.push(entity);
        return entity;
    }

    /**
     * adds an object that moves (its bounding sphere follows its position)
     * @param {THREE.Object3D} object
     * @param {string} type 'drone', 'owl', 'bat', ...
     */
    addDynamic(object, type) {
        const entity = createEntity(object, type, true);
        this.dynamicEntities.push(entity);
        return entity;
    }

    buildStatic() {
        this.staticBVH = new EntityBVH(this.staticEntities);
    }

    buildDynamic() {
        this.dynamicBVH = new EntityBVH(this.dynamicEntities);
    }

    clearDynamic() {
        if (this.dynamicBVH) this.dynamicBVH.geometry.dispose();
        this.dynamicEntities = [];
        this.dynamicBVH = null;
    }

    /**
     * removes all the static entities (before adding them again, e.g. new vegetation)
     */
    clearStatic() {
        const colliders = new Set(this.staticEntities.map((entity) => entity.collider).filter(Boolean));
        colliders.forEach((collider) => collider.dispose());
        this.staticEntities = [];
        this.staticBVH = null;
    }

    /**
     * builds the bvh of the terrain (again when its heightmap is loaded)
     * @param {Terrain} terrain
     */
    setTerrain(terrain) {
        if (this.terrainCollider) this.terrainCollider.dispose();
        this.terrainCollider = new TerrainCollider(terrain);
    }

    /**
     * called every frame, after the drone, the owl and the bats moved
     */
    update() {
        if (!this.dynamicBVH) return;
        this.framesSinceRebuild = (this.framesSinceRebuild + 1) % DYNAMIC_REBUILD_FRAMES;
        this.dynamicBVH.refit(this.framesSinceRebuild === 0);
    }

    /**
     * proximity query: entities whose bounding volume touches the sphere (position, radius)
     * @param {THREE.Vector3} position
     * @param {number} radius
     * @param {Object} options
     * @param {string[]} options.types only these types (e.g. ['bat', 'tree']), all of them if null
     * @param {THREE.Object3D} options.exclude object left out (e.g. the bat that asks)
     * @param {Object[]} target array for the result (it is cleared first)
     * @returns {Object[]} entities
     */
    queryNeighbours(position, radius, { types = null, exclude = null } = {}, target = []) {
        target.length = 0;
        _sphere.set(position, radius);
        this._query.types = types;
        this._query.exclude = exclude;
        this._query.target = target;

        if (this.staticBVH && hasType(this.staticBVH, types)) this.staticBVH.querySphere(_sphere, this._accept);
        if (this.dynamicBVH && hasType(this.dynamicBVH, types)) this.dynamicBVH.querySphere(_sphere, this._accept);
        return target;
    }

    queryRay(ray, target = []) {
        target.length = 0;
        const accept = (entity, distance) => {
            if (entity.dynamic && !isShown(entity.object)) return;
            target.push({ entity, distance });
        };
        if (this.staticBVH) this.staticBVH.queryRay(ray, accept);
        if (this.dynamicBVH) this.dynamicBVH.queryRay(ray, accept);
        return target.sort((a, b) => a.distance - b.distance);
    }

    allEntities() {
        return this.staticEntities.concat(this.dynamicEntities);
    }
}

function hasType(bvh, types) {
    return !types || types.some((type) => bvh.types.has(type));
}

/**
 * @returns {boolean} false if the object or one of its parents is hidden
 */
function isShown(object) {
    for (let current = object; current; current = current.parent) {
        if (!current.visible) return false;
    }
    return true;
}

export { SpatialIndex, isShown };
