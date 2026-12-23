import * as THREE from 'three';
import { SURVEY_CONSTANTS } from '../MyConstants.js';

const { SPECIES, RANGE, SCAN_TIME, MIN_ANIMAL_DISTANCE, AIM_ANGLE, SEARCH_INTERVAL, LOST_TIME } = SURVEY_CONSTANTS;
const ANIMALS = ['BAT', 'OWL'];
const UNIT_BOX = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));

// monitoring mission: a species is registered after keeping it in the crosshair of the drone camera
class SpeciesSurvey {

    /**
     * @param {SpatialIndex} index
     * @param {Function} getSubjects returns [{ species, object, radius }] of what is not in the static index
     */
    constructor(index, getSubjects) {
        this.index = index;
        this.getSubjects = getSubjects;
        this.enabled = true;
        this.ray = new THREE.Ray();
        this.reset();
    }

    reset() {
        this.registered = Object.fromEntries(Object.keys(SPECIES).map((species) => [species, false]));
        this.target = null;
        this.progress = 0;
        this.lostTime = 0;
        this.searchTime = 0;
    }

    get count() {
        return Object.values(this.registered).filter(Boolean).length;
    }

    get tooClose() {
        return this.target !== null && ANIMALS.includes(this.target.species) && this.target.distance < MIN_ANIMAL_DISTANCE;
    }

    update(camera, delta, active) {
        if (!active || !this.enabled) {
            this.target = null;
            this.progress = 0;
            return;
        }

        this.searchTime -= delta;
        if (this.searchTime <= 0) {
            this.searchTime = SEARCH_INTERVAL;
            this.setTarget(this.findTarget(camera));
        }

        this.lostTime += delta;
        if (this.target && this.lostTime > LOST_TIME) {
            this.target = null;
            this.progress = 0;
        }
        if (!this.target || this.registered[this.target.species]) return;

        this.progress = this.tooClose ? 0 : Math.min(this.progress + delta / SCAN_TIME, 1);
        if (this.progress === 1) this.registered[this.target.species] = true;
    }

    // a target lost for a moment is kept, so the flying animals can be followed
    setTarget(target) {
        if (!target) return;
        if (target.species !== this.target?.species) {
            if (this.target && this.progress > 0 && this.progress < 1 && this.lostTime < LOST_TIME) return;
            this.progress = 0;
        }
        this.target = target;
        this.lostTime = 0;
    }

    findTarget(camera) {
        camera.getWorldPosition(this.ray.origin);
        camera.getWorldDirection(this.ray.direction);

        const plant = this.findPlant();
        return this.findSubject(plant.distance) ?? (plant.species ? plant : null);
    }

    // small things: the nearest to the crosshair, with some tolerance
    findSubject(blockedDistance) {
        const mushrooms = this.index.queryNeighbours(this.ray.origin, RANGE, { types: ['mushroom'] }, _neighbours)
            .map(({ object }) => ({ species: 'MUSHROOM', object, radius: 0.2 }));

        let best = null;
        let bestScore = 1;
        for (const { species, object, radius } of [...this.getSubjects(), ...mushrooms]) {
            object.getWorldPosition(_position);
            const distance = _position.distanceTo(this.ray.origin);
            if (distance > RANGE || distance - radius > blockedDistance + 0.5) continue;

            const angle = _position.sub(this.ray.origin).angleTo(this.ray.direction);
            const score = angle / Math.max(AIM_ANGLE, Math.atan2(radius, distance));
            if (score < bestScore) {
                bestScore = score;
                best = { species, distance };
            }
        }
        return best;
    }

    // first thing hit by the ray: a tree or a shrub, or what blocks the view (species null)
    findPlant() {
        const ground = this.index.terrainCollider?.bvh.raycastFirst(this.ray, THREE.FrontSide);
        const nearest = { species: null, distance: Math.min(ground?.distance ?? Infinity, RANGE) };

        for (const { entity, distance } of this.index.queryRay(this.ray, _hits)) {
            if (distance >= nearest.distance) break;
            if (!entity.hitboxParts) continue;

            const hit = this.hitDistance(entity);
            if (hit >= nearest.distance) continue;
            nearest.distance = hit;
            nearest.species = entity.object.userData.species ?? null;
        }
        return nearest;
    }

    hitDistance({ object, hitboxParts }) {
        const { trunk, box, branches = [], foliage = [] } = hitboxParts;
        let distance = Infinity;
        const test = (bounds, matrix) => {
            _ray.copy(this.ray).applyMatrix4(_inverse.copy(matrix).invert());
            if (!_ray.intersectBox(bounds, _point)) return;
            distance = Math.min(distance, _point.applyMatrix4(matrix).distanceTo(this.ray.origin));
        };

        for (const bounds of [trunk, box]) {
            if (bounds && !bounds.isEmpty()) test(bounds, object.matrixWorld);
        }
        for (const part of [...branches, ...foliage]) {
            test(UNIT_BOX, _matrix.multiplyMatrices(object.matrixWorld, part));
        }
        return distance;
    }

    /**
     * @returns {{ target: string, status: string, total: string, progress: number }} texts for the hud
     */
    getHudState() {
        if (!this.enabled) return { target: '', status: '', total: '', progress: 0 };

        const total = Object.keys(SPECIES).length;
        const state = {
            target: '',
            status: '',
            total: this.count === total ? 'SURVEY COMPLETE' : `SPECIES ${this.count}/${total}`,
            progress: 0
        };
        if (!this.target) return state;

        const { species, distance } = this.target;
        state.target = `${SPECIES[species]} ${distance.toFixed(1)}m`;
        if (this.registered[species]) {
            state.status = 'REGISTERED';
        } else if (this.tooClose) {
            state.status = 'TOO CLOSE';
        } else {
            state.status = `SCANNING ${Math.floor(this.progress * 100)}%`;
            state.progress = this.progress;
        }
        return state;
    }

    addGui(gui) {
        const folder = gui.addFolder('Species Survey');
        folder.add(this, 'enabled');
        for (const [species, name] of Object.entries(SPECIES)) {
            const label = {};
            Object.defineProperty(label, 'state', { get: () => this.registered[species] ? 'registered' : '-' });
            folder.add(label, 'state').name(name.toLowerCase()).listen().disable();
        }
        folder.add(this, 'reset').name('start again');
        folder.close();
    }
}

const _hits = [];
const _neighbours = [];
const _position = new THREE.Vector3();
const _point = new THREE.Vector3();
const _ray = new THREE.Ray();
const _matrix = new THREE.Matrix4();
const _inverse = new THREE.Matrix4();

export { SpeciesSurvey };
