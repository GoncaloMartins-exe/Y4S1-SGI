import * as THREE from 'three';

const UNIT_BOX = new THREE.Box3(new THREE.Vector3(-0.5, -0.5, -0.5), new THREE.Vector3(0.5, 0.5, 0.5));

const _inverse = new THREE.Matrix4();
const _local = new THREE.Vector3();
const _point = new THREE.Vector3();
const _outside = new THREE.Vector3();
const _normal = new THREE.Vector3();

// the trees of the same batch share the same hitboxParts, so their boxes are only computed once
const boxesOfParts = new WeakMap();

function makeBox(box, matrix, soft) {
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    matrix.decompose(position, quaternion, scale);
    const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5).multiply(scale);
    half.set(Math.abs(half.x), Math.abs(half.y), Math.abs(half.z));
    return {
        center: box.getCenter(new THREE.Vector3()).applyMatrix4(matrix),
        quaternion,
        inverse: quaternion.clone().invert(),
        half,
        reach: half.length(),
        soft
    };
}

function getBoxes(parts) {
    let boxes = boxesOfParts.get(parts);
    if (!boxes) {
        const identity = new THREE.Matrix4();
        boxes = [parts.trunk, parts.box]
            .filter((box) => box && !box.isEmpty())
            .map((box) => makeBox(box, identity, false));
        for (const matrix of parts.branches ?? []) boxes.push(makeBox(UNIT_BOX, matrix, false));
        for (const matrix of parts.foliage ?? []) boxes.push(makeBox(UNIT_BOX, matrix, true));
        boxesOfParts.set(parts, boxes);
    }
    return boxes;
}

/**
 * closest hitbox of a static entity to a point
 * @param {Object} entity
 * @param {THREE.Vector3} position world space
 * @param {number} radius only the hitboxes closer than this
 * @param {THREE.Vector3} normal result: direction from the hitbox to the point
 * @param {boolean} onlyFoliage
 * @returns {number} distance to the hitbox (negative inside), Infinity if there is none
 */
function closestHitbox(entity, position, radius, normal, onlyFoliage = false) {
    if (!entity.hitboxParts) return Infinity;
    if (entity.type === 'tower' && !entity.object.visible) return Infinity;

    const matrix = entity.object.matrixWorld;
    const scale = matrix.getMaxScaleOnAxis();
    _local.copy(position).applyMatrix4(_inverse.copy(matrix).invert());

    let closest = radius / scale;
    let found = false;
    for (const box of getBoxes(entity.hitboxParts)) {
        if (onlyFoliage && !box.soft) continue;

        _point.subVectors(_local, box.center);
        if (_point.lengthSq() > (box.reach + Math.max(closest, 0)) ** 2) continue;
        _point.applyQuaternion(box.inverse);

        const { half } = box;
        _outside.set(Math.abs(_point.x) - half.x, Math.abs(_point.y) - half.y, Math.abs(_point.z) - half.z);
        const inside = Math.max(_outside.x, _outside.y, _outside.z);

        if (inside <= 0) {
            if (inside >= closest) continue;
            closest = inside;
            const axis = inside === _outside.x ? 'x' : inside === _outside.y ? 'y' : 'z';
            _normal.set(0, 0, 0);
            _normal[axis] = Math.sign(_point[axis]) || 1;
        } else {
            _outside.max(_normal.set(0, 0, 0));
            const distance = _outside.length();
            if (distance >= closest) continue;
            closest = distance;
            _normal.set(
                _outside.x * Math.sign(_point.x),
                _outside.y * Math.sign(_point.y),
                _outside.z * Math.sign(_point.z)
            );
        }
        normal.copy(_normal).applyQuaternion(box.quaternion);
        found = true;
    }
    if (!found) return Infinity;

    normal.transformDirection(matrix);
    return closest * scale;
}

export { closestHitbox };
