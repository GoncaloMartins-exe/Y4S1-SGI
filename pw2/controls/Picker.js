import * as THREE from 'three';
import { acceleratedRaycast } from 'three-mesh-bvh';
import { isShown } from '../spatial/SpatialIndex.js';

const PICKABLE_TYPES = new Set(['mushroom', 'rock', 'log', 'shrub', 'tree', 'drone', 'owl', 'bat']);
const CLICK_DISTANCE = 5;

class Picker {
    constructor(app, index, highlightColor) {
        this.app = app;
        this.index = index;
        this.highlightColor = new THREE.Color(highlightColor);
        this.fallback = new THREE.MeshStandardMaterial({
            color: this.highlightColor, emissive: this.highlightColor, emissiveIntensity: 0.4
        });

        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.selected = null;
        this.selectedName = 'none';
        this.originals = new Map();
        this.roots = new Set();
        this._hits = [];
        this._candidates = [];

        this.attach(app.renderer.domElement);
    }

    attach(element) {
        let down = null;
        element.addEventListener('pointerdown', (event) => {
            if (event.button === 0) down = { x: event.clientX, y: event.clientY };
        });
        element.addEventListener('pointerup', (event) => {
            if (event.button !== 0 || !down) return;
            const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
            down = null;
            if (moved <= CLICK_DISTANCE) this.pick(event.clientX, event.clientY, element);
        });
    }

    pick(x, y, element) {
        const rect = element.getBoundingClientRect();
        this.pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.app.cameraManager.activeCamera);
        this.roots = new Set(this.index.allEntities().map((entity) => entity.object));

        const start = performance.now();
        const entity = this.index.useBVH ? this.pickBVH() : this.pickBruteForce();
        this.index.recordTime('picking', start, false);

        this.select(entity);
    }

    pickBVH() {
        let best = this.terrainDistance(true);
        let picked = null;
        for (const { entity, distance } of this.index.queryRay(this.raycaster.ray, this._candidates)) {
            if (distance >= best) break;
            if (!this.isPickable(entity)) continue;
            const hit = this.raycastEntity(entity, true);
            if (hit < best) {
                best = hit;
                picked = entity;
            }
        }
        return picked;
    }

    pickBruteForce() {
        let best = this.terrainDistance(false);
        let picked = null;
        for (const entity of this.index.allEntities()) {
            if (!this.isPickable(entity)) continue;
            const hit = this.raycastEntity(entity, false);
            if (hit < best) {
                best = hit;
                picked = entity;
            }
        }
        return picked;
    }

    isPickable(entity) {
        if (!PICKABLE_TYPES.has(entity.type) || entity.object.parent === null) return false;
        return !entity.dynamic || isShown(entity.object);
    }

    terrainDistance(accelerated) {
        const collider = this.index.terrainCollider;
        if (!collider) return Infinity;

        if (accelerated) {
            const hit = collider.bvh.raycastFirst(this.raycaster.ray, THREE.FrontSide);
            return hit ? hit.distance : Infinity;
        }
        this._hits.length = 0;
        THREE.Mesh.prototype.raycast.call(collider.mesh, this.raycaster, this._hits);
        return nearest(this._hits);
    }

    raycastEntity(entity, accelerated) {
        this._hits.length = 0;
        this.raycastObject(entity.object, entity.object, accelerated);
        return nearest(this._hits);
    }

    raycastObject(object, root, accelerated) {
        if (object.userData.excludeFromHitbox) return;
        if (object !== root && this.roots.has(object)) return;

        if (object.isMesh) {
            if (accelerated && !object.isInstancedMesh && !object.isSkinnedMesh) {
                if (!object.geometry.boundsTree) object.geometry.computeBoundsTree();
                acceleratedRaycast.call(object, this.raycaster, this._hits);
            } else {
                object.raycast(this.raycaster, this._hits);
            }
        }
        for (const child of object.children) this.raycastObject(child, root, accelerated);
    }

    select(entity) {
        this.clearHighlight();
        this.selected = entity;
        this.selectedName = entity ? entity.type : 'none';
        if (!entity) return;

        const parent = entity.object.parent;
        const roots = parent && parent.isLOD ? parent.levels.map((level) => level.object) : [entity.object];
        for (const root of roots) this.highlightObject(root, root);
    }

    highlightObject(object, root) {
        if (object.userData.excludeFromHitbox) return;
        if (object !== root && this.roots.has(object)) return;

        if (object.isMesh) {
            const material = object.material;
            this.originals.set(object, material);
            object.material = Array.isArray(material)
                ? material.map((m) => this.highlightMaterial(m))
                : this.highlightMaterial(material);
        }
        for (const child of object.children) this.highlightObject(child, root);
    }

    highlightMaterial(material) {
        if (!material.emissive) return this.fallback;

        const copy = material.clone();
        copy.emissive.copy(this.highlightColor);
        copy.emissiveIntensity = 0.6;
        return copy;
    }

    clearHighlight() {
        for (const [mesh, original] of this.originals) {
            const current = mesh.material;
            const originals = Array.isArray(original) ? original : [original];
            const copies = Array.isArray(current) ? current : [current];

            originals.forEach((material, i) => {
                material.wireframe = copies[i].wireframe;
                if (copies[i] !== this.fallback) copies[i].dispose();
            });
            mesh.material = original;
        }
        this.originals.clear();
    }
}

function nearest(hits) {
    let distance = Infinity;
    for (const hit of hits) distance = Math.min(distance, hit.distance);
    return distance;
}

export { Picker };
