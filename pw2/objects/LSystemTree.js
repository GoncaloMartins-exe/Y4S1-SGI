import * as THREE from 'three';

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
        this.random = random;

        const { branches, leaves, leafColors } = this.interpret();

        const branchGeometry = new THREE.CylinderGeometry(1, 1, 1, radialSegments);
        branchGeometry.translate(0, 0.5, 0);
        const branchMaterial = new THREE.MeshPhongMaterial({ color: colorLog });
        this.branches = this.createInstances(branchGeometry, branchMaterial, branches);

        const leafGeometry = new THREE.IcosahedronGeometry(1, 0);
        const leafMaterial = new THREE.MeshPhongMaterial({ flatShading: true });
        this.leaves = this.createInstances(leafGeometry, leafMaterial, leaves, leafColors);
    }

    interpret() {
        const branches = [];
        const leaves = [];
        const leafColors = [];
        const stack = [];
        let turtle = {
            position: new THREE.Vector3(),
            quaternion: new THREE.Quaternion(),
            length: this.length,
            radius: this.radius
        };

        for (const symbol of this.string) {
            switch (symbol) {
                case "F": this.move(turtle, branches); break;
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
                        radius: turtle.radius
                    });
                    turtle.length *= this.lengthDecay;
                    turtle.radius *= this.radiusDecay;
                    break;
                case "]":
                    turtle = stack.pop();
                    break;
                case "L":
                    this.addLeaf(turtle, leaves, leafColors);
                    break;
            }
        }

        return { branches, leaves, leafColors };
    }

    move(turtle, branches) {
        const length = turtle.length * (1 + this.vary(this.lengthVariance));
        if (branches) {
            branches.push(this.transform(turtle, turtle.radius, length, turtle.radius));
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

    addLeaf(turtle, leaves, colors) {
        const size = this.leafSize * (1 + this.vary(this.leafVariance));
        leaves.push(this.transform(turtle, size, size, size));
        colors.push(this.colorLeaf.clone().offsetHSL(0, 0, this.vary(this.colorVariance)));
    }

    vary(amount) {
        return (this.random() * 2 - 1) * amount;
    }

    transform(turtle, x, y, z) {
        return new THREE.Matrix4().compose(turtle.position, turtle.quaternion, new THREE.Vector3(x, y, z));
    }

    createInstances(geometry, material, matrices, colors = []) {
        const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        colors.forEach((color, i) => mesh.setColorAt(i, color));
        mesh.castShadow = true;
        this.add(mesh);
        return mesh;
    }

    // LOD: one box for the trunk and one for the canopy, with the size of the foliage
    createLowPoly() {
        const lowPoly = new THREE.Object3D();

        this.leaves.computeBoundingBox();
        const canopy = this.leaves.boundingBox;
        const trunkHeight = Math.max(canopy.min.y, 0);

        const trunkMaterial = new THREE.MeshLambertMaterial({ color: this.branches.material.color });
        const trunk = new THREE.Mesh(new THREE.BoxGeometry(this.radius * 2, trunkHeight, this.radius * 2), trunkMaterial);
        trunk.position.y = trunkHeight / 2;

        const size = canopy.getSize(new THREE.Vector3());
        const crownMaterial = new THREE.MeshLambertMaterial({ color: this.colorLeaf });
        const crown = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), crownMaterial);
        canopy.getCenter(crown.position);

        lowPoly.add(trunk, crown);
        return lowPoly;
    }
}

export { LSystemTree };
