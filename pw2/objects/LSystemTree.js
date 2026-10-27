import * as THREE from 'three';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const Z_AXIS = new THREE.Vector3(0, 0, 1);

class LSystemTree extends THREE.Object3D {

    /**
     * constructs the tree by interpreting an l-system string with a turtle
     * @param {Object} options
     * @param {string} options.string           l-system string
     * @param {number} options.angle            rotation angle in degrees
     * @param {number} options.length           internode length
     * @param {number} options.radius           trunk radius
     * @param {number} options.radiusDecay      radius factor for each new branch
     * @param {number} options.leafSize         foliage size
     * @param {string|number} options.colorLog  branch color
     * @param {string|number} options.colorLeaf foliage color
     * @param {number} options.radialSegments   branch radial segments
     */
    constructor({
        string = "F",
        angle = 25,
        length = 0.5,
        radius = 0.08,
        radiusDecay = 0.7,
        leafSize = 0.25,
        colorLog = "#664507",
        colorLeaf = "#226607",
        radialSegments = 6
    } = {}) {
        super();

        this.string = string;
        this.angle = THREE.MathUtils.degToRad(angle);
        this.length = length;
        this.radius = radius;
        this.radiusDecay = radiusDecay;
        this.leafSize = leafSize;

        const { branches, leaves } = this.interpret();

        const branchGeometry = new THREE.CylinderGeometry(1, 1, 1, radialSegments);
        branchGeometry.translate(0, 0.5, 0);
        const branchMaterial = new THREE.MeshPhongMaterial({ color: colorLog });
        this.branches = this.createInstances(branchGeometry, branchMaterial, branches);

        const leafGeometry = new THREE.IcosahedronGeometry(1, 0);
        const leafMaterial = new THREE.MeshPhongMaterial({ color: colorLeaf, flatShading: true });
        this.leaves = this.createInstances(leafGeometry, leafMaterial, leaves);
    }

    interpret() {
        const branches = [];
        const leaves = [];
        const stack = [];
        let turtle = {
            position: new THREE.Vector3(),
            quaternion: new THREE.Quaternion(),
            radius: this.radius
        };

        for (const symbol of this.string) {
            switch (symbol) {
                case "F":
                    branches.push(this.transform(turtle, turtle.radius, this.length, turtle.radius));
                    this.move(turtle);
                    break;
                case "f":
                    this.move(turtle);
                    break;
                case "+": this.rotate(turtle, Z_AXIS, this.angle); break;
                case "-": this.rotate(turtle, Z_AXIS, -this.angle); break;
                case "&": this.rotate(turtle, X_AXIS, this.angle); break;
                case "^": this.rotate(turtle, X_AXIS, -this.angle); break;
                case "\\": this.rotate(turtle, Y_AXIS, this.angle); break;
                case "/": this.rotate(turtle, Y_AXIS, -this.angle); break;
                case "[":
                    stack.push({
                        position: turtle.position.clone(),
                        quaternion: turtle.quaternion.clone(),
                        radius: turtle.radius
                    });
                    turtle.radius *= this.radiusDecay;
                    break;
                case "]":
                    turtle = stack.pop();
                    break;
                case "L":
                    leaves.push(this.transform(turtle, this.leafSize, this.leafSize, this.leafSize));
                    break;
            }
        }

        return { branches, leaves };
    }

    transform(turtle, x, y, z) {
        return new THREE.Matrix4().compose(turtle.position, turtle.quaternion, new THREE.Vector3(x, y, z));
    }

    move(turtle) {
        const heading = Y_AXIS.clone().applyQuaternion(turtle.quaternion);
        turtle.position.addScaledVector(heading, this.length);
    }

    rotate(turtle, axis, angle) {
        const rotation = new THREE.Quaternion().setFromAxisAngle(axis, angle);
        turtle.quaternion.multiply(rotation);
    }

    createInstances(geometry, material, matrices) {
        const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
        matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
        mesh.castShadow = true;
        this.add(mesh);
        return mesh;
    }
}

export { LSystemTree };
