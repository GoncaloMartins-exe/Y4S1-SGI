import * as THREE from 'three';
import { createWindMaterial } from './WindMaterial.js';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const DOWN = new THREE.Vector3(0, -1, 0);

class LSystemTree extends THREE.Object3D {

    /**
     * constructs the tree by interpreting an l-system string with a turtle
     * @param {Object} options
     * @param {string} options.string           l-system string
     * @param {number} options.angle            rotation angle in degrees
     * @param {number} options.angleVariance    random angle offset in degrees
     * @param {number} options.length           internode length
     * @param {number} options.lengthVariance   random length factor (0.2 = ±20%)
     * @param {number} options.lengthDecay      length factor for each new branch
     * @param {number} options.radius           trunk radius
     * @param {number} options.radiusDecay      radius factor for each new branch
     * @param {number} options.droop            how much branches bend down (negative bends up)
     * @param {number} options.leafSize        foliage size
     * @param {number} options.leafVariance     random foliage size factor
     * @param {string|number} options.colorLog  branch color
     * @param {string|number} options.colorLeaf foliage color
     * @param {number} options.colorVariance    random foliage lightness offset
     * @param {number} options.radialSegments   branch radial segments
     * @param {boolean} options.wind            animate branches and foliage in the wind
        * @param {boolean} options.vines           add hanging vines to the canopy
        * @param {number} options.vineCount        number of vines per tree
        * @param {number} options.vineLength       hanging vine length
        * @param {number} options.vineRadius       vine radius
        * @param {string|number} options.vineColor vine color
     * @param {Function} options.random         random generator (default Math.random)
     */
    constructor({
        string = "F",
        angle = 25,
        angleVariance = 8,
        length = 0.5,
        lengthVariance = 0.2,
        lengthDecay = 0.85,
        radius = 0.08,
        radiusDecay = 0.7,
        droop = 0,
        leafSize = 0.25,
        leafVariance = 0.3,
        colorLog = "#664507",
        colorLeaf = "#226607",
        colorVariance = 0.05,
        radialSegments = 6,
        wind = false,
        vines = false,
        vineCount = 4,
        vineLength = 2,
        vineRadius = 0.025,
        vineColor = colorLeaf,
        detail = 1,
        random = Math.random
    } = {}) {
        super();

        this.string = string;
        this.angle = THREE.MathUtils.degToRad(angle);
        this.angleVariance = THREE.MathUtils.degToRad(angleVariance);
        this.length = length;
        this.lengthVariance = lengthVariance;
        this.lengthDecay = lengthDecay;
        this.radius = radius;
        this.radiusDecay = radiusDecay;
        this.droop = droop;
        this.leafSize = leafSize;
        this.leafVariance = leafVariance;
        this.colorLeaf = new THREE.Color(colorLeaf);
        this.colorVariance = colorVariance;
        this.detail = detail;
        this.random = random;

        const interpreted = this.interpret();
        const vineData = vines
            ? this.createVineMatrices(interpreted.leaves, interpreted.leafLimbIds, vineCount, vineLength ?? length * 6, vineRadius)
            : { matrices: [], limbIds: [] };
        const data = this.reduce(interpreted, this.detail);

        const segments = Math.max(3, Math.round(radialSegments * this.detail));
        const branchGeometry = new THREE.CylinderGeometry(1, 1, 1, segments);
        branchGeometry.translate(0, 0.5, 0);
        const branchMaterial = wind
            ? createWindMaterial({ color: colorLog })
            : new THREE.MeshPhongMaterial({ color: colorLog });
        this.branches = this.createInstances(branchGeometry, branchMaterial, data.branches);

        // 20 faces -> 8 faces -> 4 faces
        const leafGeometry = this.detail >= 1 ? new THREE.IcosahedronGeometry(1, 0)
            : this.detail >= 0.5 ? new THREE.OctahedronGeometry(1)
            : new THREE.TetrahedronGeometry(1);
        const leafMaterial = wind
            ? createWindMaterial()
            : new THREE.MeshPhongMaterial({ flatShading: true });
        this.leaves = this.createInstances(leafGeometry, leafMaterial, data.leaves, data.leafColors);

        if (vineData.matrices.length > 0) {
            const vineGeometry = new THREE.CylinderGeometry(1, 1, 1, Math.max(4, segments));
            const vineMaterial = createWindMaterial({ color: vineColor, strength: 0.5, continuous: true });
            this.vines = this.createInstances(vineGeometry, vineMaterial, vineData.matrices);
        }

        this.hitboxData = {
            ...data,
            vineMatrices: vineData.matrices,
            vineLimbIds: vineData.limbIds
        };
    }

    interpret() {
        const branches = [];
        const branchDepths = [];
        const branchLimbIds = [];
        const leaves = [];
        const leafColors = [];
        const leafLimbIds = [];
        const stack = [];
        let nextLimbId = 0;

        let turtle = {
            position: new THREE.Vector3(),
            quaternion: new THREE.Quaternion(),
            length: this.length,
            radius: this.radius,
            depth: 0,
            limbId: 0
        };

        for (const symbol of this.string) {
            switch (symbol) {
                case "F": this.move(turtle, branches, branchDepths, branchLimbIds); break;
                case "f": this.move(turtle); break;
                case "+": this.rotate(turtle, Z_AXIS, 1); break;
                case "-": this.rotate(turtle, Z_AXIS, -1); break;
                case "&": this.rotate(turtle, X_AXIS, 1); break;
                case "^": this.rotate(turtle, X_AXIS, -1); break;
                case "\\": this.rotate(turtle, Y_AXIS, 1); break;
                case "/": this.rotate(turtle, Y_AXIS, -1); break;
                case "[":
                    stack.push({
                        position: turtle.position.clone(),
                        quaternion: turtle.quaternion.clone(),
                        length: turtle.length,
                        radius: turtle.radius,
                        depth: turtle.depth,
                        limbId: turtle.limbId
                    });
                    if (turtle.depth === 0) {
                        nextLimbId++;
                        turtle.limbId = nextLimbId;
                    }
                    turtle.length *= this.lengthDecay;
                    turtle.radius *= this.radiusDecay;
                    turtle.depth++;
                    break;
                case "]":
                    turtle = stack.pop();
                    break;
                case "L":
                    this.addLeaf(turtle, leaves, leafColors, leafLimbIds);
                    break;
            }
        }

        return { branches, branchDepths, branchLimbIds, leaves, leafColors, leafLimbIds };
    }

    move(turtle, branches, depths, limbIds) {
        const length = turtle.length * (1 + this.vary(this.lengthVariance));
        if (branches) {
            branches.push(this.transform(turtle, turtle.radius, length, turtle.radius));
            depths.push(turtle.depth);
            limbIds.push(turtle.limbId);
        }
        const heading = Y_AXIS.clone().applyQuaternion(turtle.quaternion);
        turtle.position.addScaledVector(heading, length);
        this.bend(turtle, heading);
    }

    // tropism: rotates the heading towards the ground, thinner and more horizontal branches bend more
    bend(turtle, heading) {
        const axis = new THREE.Vector3().crossVectors(heading, DOWN);
        const angle = this.droop * axis.length() * this.radius / turtle.radius;
        if (angle === 0) return;
        turtle.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.normalize(), angle));
    }

    rotate(turtle, axis, direction) {
        const angle = direction * (this.angle + this.vary(this.angleVariance));
        turtle.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(axis, angle));
    }

    addLeaf(turtle, leaves, colors, limbIds) {
        const size = this.leafSize * (1 + this.vary(this.leafVariance));
        leaves.push(this.transform(turtle, size, size, size));
        colors.push(this.colorLeaf.clone().offsetHSL(0, 0, this.vary(this.colorVariance)));
        limbIds.push(turtle.limbId);
    }

    vary(amount) {
        return (this.random() * 2 - 1) * amount;
    }

    transform(turtle, x, y, z) {
        return new THREE.Matrix4().compose(turtle.position, turtle.quaternion, new THREE.Vector3(x, y, z));
    }

    createVineMatrices(leafMatrices, leafLimbIds, count, length, radius) {
        if (count <= 0 || length <= 0 || radius <= 0 || leafMatrices.length === 0) {
            return { matrices: [], limbIds: [] };
        }

        const anchors = leafMatrices.map((matrix, i) => ({
            point: new THREE.Vector3().setFromMatrixPosition(matrix),
            limbId: leafLimbIds[i] ?? 0
        }));
        let topY = -Infinity;
        for (const { point } of anchors) topY = Math.max(topY, point.y);
        const crownAnchors = anchors.filter(({ point }) => point.y >= topY * 0.55);
        if (crownAnchors.length === 0) return { matrices: [], limbIds: [] };

        const segmentLength = 0.22;
        const segmentsPerVine = Math.max(1, Math.ceil(length / segmentLength));
        const matrices = [];
        const limbIds = [];
        const axis = new THREE.Vector3();
        const segmentStart = new THREE.Vector3();
        const segmentEnd = new THREE.Vector3();
        const midpoint = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        const scale = new THREE.Vector3();

        for (let vineIndex = 0; vineIndex < count; vineIndex++) {
            const targetAngle = (vineIndex / count) * Math.PI * 2;
            let chosen = crownAnchors[0];
            let closestAngle = Infinity;
            for (const candidate of crownAnchors) {
                const candidateAngle = Math.atan2(candidate.point.z, candidate.point.x);
                const angleDifference = Math.abs(Math.atan2(
                    Math.sin(candidateAngle - targetAngle),
                    Math.cos(candidateAngle - targetAngle)
                ));
                if (angleDifference < closestAngle) {
                    closestAngle = angleDifference;
                    chosen = candidate;
                }
            }

            const start = chosen.point.clone();
            start.x *= 0.8;
            start.z *= 0.8;

            for (let segment = 0; segment < segmentsPerVine; segment++) {
                const t0 = segment / segmentsPerVine;
                const t1 = (segment + 1) / segmentsPerVine;
                segmentStart.set(start.x, start.y - length * t0, start.z);
                segmentEnd.set(start.x, start.y - length * t1, start.z);
                axis.subVectors(segmentEnd, segmentStart);
                const segmentSize = axis.length();
                midpoint.addVectors(segmentStart, segmentEnd).multiplyScalar(0.5);
                quaternion.setFromUnitVectors(Y_AXIS, axis.normalize());

                const taper = 1 - 0.45 * t0;
                scale.set(radius * taper, segmentSize * 1.02, radius * taper);
                matrices.push(new THREE.Matrix4().compose(midpoint, quaternion, scale));
                limbIds.push(chosen.limbId);
            }
        }

        return { matrices, limbIds };
    }

    createInstances(geometry, material, matrices, colors = []) {
        const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        colors.forEach((color, i) => mesh.setColorAt(i, color));
        mesh.castShadow = true;
        this.add(mesh);
        return mesh;
    }

    reduce(data, detail) {
        if (detail >= 1) return data;

        const target = Math.ceil(data.branches.length * detail);
        const counts = [];
        data.branchDepths.forEach((d) => counts[d] = (counts[d] || 0) + 1);

        let cutoff = 0, kept = 0;
        for (; cutoff < counts.length; cutoff++) {
            kept += counts[cutoff] || 0;
            if (kept >= target) break;
        }
        const branches = [];
        const branchDepths = [];
        const branchLimbIds = [];
        data.branches.forEach((matrix, i) => {
            if (data.branchDepths[i] <= cutoff) {
                branches.push(matrix);
                branchDepths.push(data.branchDepths[i]);
                branchLimbIds.push(data.branchLimbIds[i]);
            }
        });

        const step = Math.round(1 / detail);
        const grow = new THREE.Vector3().setScalar(Math.sqrt(1 / detail));
        const leaves = [], leafColors = [], leafLimbIds = [];
        data.leaves.forEach((matrix, i) => {
            if (i % step !== 0) return;
            leaves.push(matrix.clone().scale(grow));
            leafColors.push(data.leafColors[i]);
            leafLimbIds.push(data.leafLimbIds[i]);
        });

        return { branches, branchDepths, branchLimbIds, leaves, leafColors, leafLimbIds };
    }

    /**
     * Computes local bounding boxes separated into:
     * - trunk: a single Box3 for the main trunk (depth === 0)
     * - canopy: one Box3 per primary limb + its sub-branches, leaves and vines
     * @returns {{ trunk: THREE.Box3, canopy: THREE.Box3[] }}
     */
    getHitboxParts() {
        const trunk = new THREE.Box3();
        const canopyMap = new Map();
        const instanceBox = new THREE.Box3();

        const getLimbBox = (limbId) => {
            let box = canopyMap.get(limbId);
            if (!box) {
                box = new THREE.Box3();
                canopyMap.set(limbId, box);
            }
            return box;
        };

        this.branches.geometry.computeBoundingBox();
        const branchGeoBox = this.branches.geometry.boundingBox;
        for (let i = 0; i < this.hitboxData.branches.length; i++) {
            const matrix = this.hitboxData.branches[i];
            const depth = this.hitboxData.branchDepths[i];
            const limbId = this.hitboxData.branchLimbIds[i];
            instanceBox.copy(branchGeoBox).applyMatrix4(matrix);
            if (depth === 0) {
                trunk.union(instanceBox);
            } else {
                getLimbBox(limbId).union(instanceBox);
            }
        }

        this.leaves.geometry.computeBoundingBox();
        const leafGeoBox = this.leaves.geometry.boundingBox;
        for (let i = 0; i < this.hitboxData.leaves.length; i++) {
            const limbId = this.hitboxData.leafLimbIds[i];
            instanceBox.copy(leafGeoBox).applyMatrix4(this.hitboxData.leaves[i]);
            getLimbBox(limbId).union(instanceBox);
        }

        if (this.vines && this.hitboxData.vineMatrices.length > 0) {
            this.vines.geometry.computeBoundingBox();
            const vineGeoBox = this.vines.geometry.boundingBox;
            for (let i = 0; i < this.hitboxData.vineMatrices.length; i++) {
                const limbId = this.hitboxData.vineLimbIds[i];
                instanceBox.copy(vineGeoBox).applyMatrix4(this.hitboxData.vineMatrices[i]);
                getLimbBox(limbId).union(instanceBox);
            }
        }

        const canopy = [];
        for (const box of canopyMap.values()) {
            if (!box.isEmpty()) canopy.push(box);
        }

        return { trunk, canopy };
    }
}

export { LSystemTree };
