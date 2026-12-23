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
     * @param {number} options.trunkTaper        per-segment trunk radius factor
     * @param {number} options.trunkCurve        per-segment trunk bend in radians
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
     * @param {THREE.Texture} options.foliageMap  foliage texture
     * @param {number} options.foliageGain      brightness of the foliage (the photo textures are dark)
     * @param {THREE.Texture} options.vineMap     leafy strand, used instead of plain vines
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
        trunkTaper = 0.99,
        trunkCurve = 0.018,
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
        barkMap = null,
        bumpMapEnabled = false,
        foliageMap = null,
        foliageGain = 1,
        vineMap = null,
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
        // Keep the species' configured base radius intact and add only subtle
        // per-tree differences to taper and curvature.
        this.trunkTaper = trunkTaper * (0.99 + random() * 0.02);
        this.trunkCurve = trunkCurve * (0.85 + random() * 0.3);
        const leanDirection = random() * Math.PI * 2;
        this.trunkLeanAxis = new THREE.Vector3(
            Math.sin(leanDirection),
            0,
            -Math.cos(leanDirection)
        );
        this.droop = droop;
        this.leafSize = leafSize;
        this.leafVariance = leafVariance;
        this.colorLeaf = new THREE.Color(colorLeaf);
        this.colorVariance = colorVariance;
        this.detail = detail;
        this.random = random;

        const interpreted = this.interpret();
        const vineData = vines
            ? this.createVineMatrices(interpreted.leaves, interpreted.leafLimbIds, vineCount, vineLength ?? length * 6, vineRadius, vineMap !== null)
            : { matrices: [], limbIds: [] };
        const data = this.reduce(interpreted, this.detail);

        const segments = Math.max(3, Math.round(radialSegments * this.detail));
        const branchGeometry = new THREE.CylinderGeometry(0.985, 1, 1, segments);
        branchGeometry.translate(0, 0.5, 0);
        const branchMaterial = wind
            ? createWindMaterial({ color: colorLog })
            : new THREE.MeshPhongMaterial({
                color: colorLog,
                map: barkMap,
                bumpMap: bumpMapEnabled ? barkMap : null,
                shininess: 0,
                specular: 0x000000
            });
        this.branches = this.createInstances(branchGeometry, branchMaterial, data.branches);

        // 20 faces -> 8 faces -> 4 faces
        const leafGeometry = this.detail >= 1 ? new THREE.IcosahedronGeometry(1, 0)
            : this.detail >= 0.5 ? new THREE.OctahedronGeometry(1)
            : new THREE.TetrahedronGeometry(1);
        const leafMaterial = wind
            ? createWindMaterial({ color: new THREE.Color().setScalar(foliageGain), map: foliageMap })
            : new THREE.MeshPhongMaterial({
                color: new THREE.Color().setScalar(foliageGain),
                flatShading: true,
                map: foliageMap,
                shininess: 0,
                specular: 0x000000
            });
        this.leaves = this.createInstances(leafGeometry, leafMaterial, data.leaves, data.leafColors);

        if (vineData.matrices.length > 0) {
            const vineGeometry = vineMap
                ? createStrandGeometry()
                : new THREE.CylinderGeometry(1, 1, 1, Math.max(4, segments));
            const vineMaterial = createWindMaterial({
                color: foliageMap && !vineMap ? new THREE.Color(colorLeaf).multiplyScalar(foliageGain) : vineColor,
                map: vineMap ?? foliageMap,
                side: vineMap ? THREE.DoubleSide : THREE.FrontSide,
                strength: 0.5,
                continuous: true
            });
            this.vines = this.createInstances(vineGeometry, vineMaterial, vineData.matrices, vineData.anchors);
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
            limbId: 0,
            trunkStep: 0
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
                        limbId: turtle.limbId,
                        trunkStep: turtle.trunkStep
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
        if (turtle.depth === 0) {
            // Taper and gently turn each connected trunk segment. Branches
            // inherit the same turtle position/orientation, preserving their
            // attachment points along the trunk.
            turtle.radius *= this.trunkTaper;
            turtle.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(
                this.trunkLeanAxis,
                this.trunkCurve * (0.75 + Math.min(turtle.trunkStep, 8) * 0.05)
            ));
            turtle.trunkStep++;
        }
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

    createVineMatrices(leafMatrices, leafLimbIds, count, length, radius, leafy = false) {
        if (count <= 0 || length <= 0 || radius <= 0 || leafMatrices.length === 0) {
            return { matrices: [], limbIds: [], anchors: [] };
        }

        const anchors = leafMatrices.map((matrix, i) => ({
            point: new THREE.Vector3().setFromMatrixPosition(matrix),
            limbId: leafLimbIds[i] ?? 0
        }));
        let topY = -Infinity;
        for (const { point } of anchors) topY = Math.max(topY, point.y);
        const crownAnchors = anchors.filter(({ point }) => point.y >= topY * 0.55);
        if (crownAnchors.length === 0) return { matrices: [], limbIds: [], anchors: [] };

        const segmentLength = leafy ? 0.5 : 0.22;
        const matrices = [];
        const limbIds = [];
        const windAnchors = [];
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

            if (leafy) chosen = crownAnchors[Math.floor(this.random() * crownAnchors.length)];

            const start = chosen.point.clone();
            let vineLength = length;
            if (leafy) {
                start.x += this.vary(0.25);
                start.z += this.vary(0.25);
                vineLength = Math.min(length * (1 + this.vary(0.35)), start.y - 0.3);
                if (vineLength < segmentLength) continue;
            } else {
                start.x *= 0.8;
                start.z *= 0.8;
            }
            const segmentsPerVine = Math.max(1, Math.ceil(vineLength / segmentLength));

            for (let segment = 0; segment < segmentsPerVine; segment++) {
                const t0 = segment / segmentsPerVine;
                const t1 = (segment + 1) / segmentsPerVine;
                segmentStart.set(start.x, start.y - vineLength * t0, start.z);
                segmentEnd.set(start.x, start.y - vineLength * t1, start.z);
                axis.subVectors(segmentEnd, segmentStart);
                const segmentSize = axis.length();
                midpoint.addVectors(segmentStart, segmentEnd).multiplyScalar(0.5);
                quaternion.setFromUnitVectors(Y_AXIS, axis.normalize());

                const taper = 1 - 0.45 * t0;
                scale.set(radius * taper, segmentSize * 1.02, radius * taper);
                matrices.push(new THREE.Matrix4().compose(midpoint, quaternion, scale));
                limbIds.push(chosen.limbId);
                windAnchors.push(new THREE.Color().setRGB(start.x, start.y, start.z));
            }
        }

        return { matrices, limbIds, anchors: windAnchors };
    }

    createInstances(geometry, material, matrices, colors = []) {
        const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        colors.forEach((color, i) => mesh.setColorAt(i, color));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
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
     * Computes hitbox data for the trunk, branches and each foliage instance.
     * Branch and foliage boxes preserve their orientation and geometry bounds.
     * @returns {{ trunk: THREE.Box3, branches: THREE.Matrix4[], foliage: THREE.Matrix4[] }}
     */
    getHitboxParts() {
        const trunk = new THREE.Box3();
        const instanceBox = new THREE.Box3();
        const branches = [];
        const foliage = [];

        this.branches.geometry.computeBoundingBox();
        const branchGeoBox = this.branches.geometry.boundingBox;
        const branchCenter = new THREE.Vector3();
        const branchSize = new THREE.Vector3();
        const branchBounds = new THREE.Matrix4();
        const identityQuaternion = new THREE.Quaternion();
        for (let i = 0; i < this.hitboxData.branches.length; i++) {
            const matrix = this.hitboxData.branches[i];
            const depth = this.hitboxData.branchDepths[i];
            if (depth === 0) {
                instanceBox.copy(branchGeoBox).applyMatrix4(matrix);
                trunk.union(instanceBox);
                continue;
            }

            branchGeoBox.getCenter(branchCenter);
            branchGeoBox.getSize(branchSize);
            branchBounds.compose(branchCenter, identityQuaternion, branchSize);
            branches.push(matrix.clone().multiply(branchBounds));
        }

        this.leaves.geometry.computeBoundingBox();
        const leafGeoBox = this.leaves.geometry.boundingBox;
        const leafCenter = new THREE.Vector3();
        const leafSize = new THREE.Vector3();
        const leafBoundsMatrix = new THREE.Matrix4();
        leafGeoBox.getCenter(leafCenter);
        leafGeoBox.getSize(leafSize);
        leafBoundsMatrix.compose(leafCenter, identityQuaternion, leafSize);
        for (let i = 0; i < this.hitboxData.leaves.length; i++) {
            foliage.push(this.hitboxData.leaves[i].clone().multiply(leafBoundsMatrix));
        }

        return { trunk, branches, foliage };
    }
}

// two crossed planes, lit from above like the foliage (the strands hang, so their y axis points down)
function createStrandGeometry() {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    for (const [x, z] of [[1, 0], [0, 1]]) {
        const first = positions.length / 3;
        for (const [side, y] of [[-1, -0.5], [1, -0.5], [1, 0.5], [-1, 0.5]]) {
            positions.push(side * x, y, side * z);
            normals.push(0, -1, 0);
            uvs.push((side + 1) / 2, y + 0.5);
        }
        indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    return geometry;
}

export { LSystemTree };
