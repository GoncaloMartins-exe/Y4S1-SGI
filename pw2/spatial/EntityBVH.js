import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _point = new THREE.Vector3();

/**
 * bvh of the bounding volumes of a list of entities (trees, drone, owl, bats, ...)
 *
 * three-mesh-bvh builds a bvh over the triangles of a geometry, so each entity becomes one triangle
 * whose bounding box is the box of the entity (two corners of the box are vertices of the triangle).
 * the bvh is built once and, when the entities move, it is only refitted
 * (the tree stays the same, the boxes of its nodes follow the entities)
 *
 * entity: { object, type, center, radius, box, dynamic }
 *   dynamic entities use a sphere around their position (it does not change when they rotate),
 *   static ones use their world bounding box
 */
class EntityBVH {
    /**
     * @param {Object[]} entities
     */
    constructor(entities) {
        this.entities = entities;
        this.types = new Set(entities.map((entity) => entity.type));

        // 3 vertices per entity and each triangle uses its own vertices, so a vertex tells its entity
        const count = Math.max(entities.length, 1);
        this.positions = new Float32Array(count * 9);
        const index = new (count * 3 > 65535 ? Uint32Array : Uint16Array)(count * 3);
        for (let i = 0; i < index.length; i++) index[i] = i;

        this.geometry = new THREE.BufferGeometry();
        this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
        this.geometry.setIndex(new THREE.BufferAttribute(index, 1));

        for (let i = 0; i < entities.length; i++) {
            if (entities[i].dynamic) updateDynamicEntity(entities[i]);
            this.writeBounds(i);
        }

        // few entities per leaf, so a query only tests the entities close to it
        this.bvh = new MeshBVH(this.geometry, { maxLeafSize: 4 });
        this.geometry.boundsTree = this.bvh;

        // only to show the bvh (BVHHelper needs a mesh)
        this.mesh = new THREE.Mesh(this.geometry);

        this.indexArray = this.geometry.index.array;
        this._sphere = null;
        this._callback = null;
        this._sphereCast = {
            intersectsBounds: (box) => this._sphere.intersectsBox(box),
            intersectsRange: (offset, count) => {
                for (let i = offset; i < offset + count; i++) {
                    const entity = this.entityOfTriangle(i);
                    if (touchesSphere(entity, this._sphere)) this._callback(entity);
                }
                return false;
            }
        };

        this._ray = null;
        this._rayCast = {
            intersectsBounds: (box) => this._ray.intersectsBox(box),
            intersectsRange: (offset, count) => {
                for (let i = offset; i < offset + count; i++) {
                    const entity = this.entityOfTriangle(i);
                    const distance = rayDistance(entity, this._ray);
                    if (distance !== null) this._callback(entity, distance);
                }
                return false;
            }
        };
    }

    /**
     * the dynamic entities moved: their boxes are written again and the bvh is refitted
     */
    refit(rebuild = false) {
        let moved = false;
        for (let i = 0; i < this.entities.length; i++) {
            if (!this.entities[i].dynamic) continue;
            updateDynamicEntity(this.entities[i]);
            this.writeBounds(i);
            moved = true;
        }
        if (!moved) return;

        this.geometry.attributes.position.needsUpdate = true;
        if (!rebuild) {
            this.bvh.refit();
            return;
        }
        this.bvh = new MeshBVH(this.geometry, { maxLeafSize: 4 });
        this.geometry.boundsTree = this.bvh;
    }

    /**
     * triangle of the entity i: min corner, max corner and center (its bounding box is the box of the entity)
     */
    writeBounds(i) {
        const { box, center } = this.entities[i];
        const p = this.positions;
        const o = i * 9;
        p[o] = box.min.x; p[o + 1] = box.min.y; p[o + 2] = box.min.z;
        p[o + 3] = box.max.x; p[o + 4] = box.max.y; p[o + 5] = box.max.z;
        p[o + 6] = center.x; p[o + 7] = center.y; p[o + 8] = center.z;
    }

    /**
     * the bvh changes the order of the triangles but not their vertices
     * @returns {Object} entity of a triangle of the bvh
     */
    entityOfTriangle(triangleIndex) {
        return this.entities[(this.indexArray[triangleIndex * 3] / 3) | 0];
    }

    /**
     * calls callback(entity) for each entity whose bounding volume touches the sphere
     * @param {THREE.Sphere} sphere
     * @param {Function} callback
     */
    querySphere(sphere, callback) {
        if (this.entities.length === 0) return;

        this._sphere = sphere;
        this._callback = callback;
        this.bvh.shapecast(this._sphereCast);
    }

    queryRay(ray, callback) {
        if (this.entities.length === 0) return;

        this._ray = ray;
        this._callback = callback;
        this.bvh.shapecast(this._rayCast);
    }
}

function rayDistance(entity, ray) {
    if (entity.dynamic) {
        _sphere.set(entity.center, entity.radius);
        if (_sphere.containsPoint(ray.origin)) return 0;
        return ray.intersectSphere(_sphere, _point) ? _point.distanceTo(ray.origin) : null;
    }
    if (entity.box.containsPoint(ray.origin)) return 0;
    return ray.intersectBox(entity.box, _point) ? _point.distanceTo(ray.origin) : null;
}

/**
 * dynamic entities are spheres, static ones are boxes
 */
function touchesSphere(entity, sphere) {
    if (entity.dynamic) {
        const distance = entity.radius + sphere.radius;
        return entity.center.distanceToSquared(sphere.center) <= distance * distance;
    }
    return sphere.intersectsBox(entity.box);
}

function updateDynamicEntity(entity) {
    entity.object.getWorldPosition(entity.center);
    entity.box.min.copy(entity.center).subScalar(entity.radius);
    entity.box.max.copy(entity.center).addScalar(entity.radius);
}

/**
 * creates the entity of an object
 * @param {THREE.Object3D} object
 * @param {string} type 'tree', 'drone', 'owl', 'bat', ...
 * @param {boolean} dynamic true if it moves (its sphere follows its position)
 * @param {THREE.Box3} box world box, when it can not be computed from the meshes of the object
 */
function createEntity(object, type, dynamic, box = null) {
    object.updateWorldMatrix(true, true);
    if (box) _box.copy(box);
    else _box.setFromObject(object);

    const entity = { object, type, dynamic, center: new THREE.Vector3(), radius: 0, box: new THREE.Box3() };

    if (dynamic) {
        // sphere around the position with every part of the object inside it, whatever its rotation
        object.getWorldPosition(entity.center);
        _box.getBoundingSphere(_sphere);
        entity.radius = entity.center.distanceTo(_sphere.center) + _sphere.radius;
        updateDynamicEntity(entity);
    } else {
        entity.box.copy(_box);
        _box.getCenter(entity.center);
        entity.radius = _box.getSize(_size).length() / 2;
    }
    return entity;
}

export { EntityBVH, createEntity };
