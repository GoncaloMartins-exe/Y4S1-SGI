import * as THREE from 'three';
import { HIGH_SEGMENTS, MID_SEGMENTS } from '../MyConstants.js';

// Placeholder: cylinder trunk + sphere canopy
class Tree extends THREE.Object3D {

    /**
     * constructs the tree
     * @param {Object} options
     * @param {number} options.width            trunk diameter
     * @param {number} options.height           trunk height
     * @param {string|number} options.colorLog  trunk color
     * @param {string|number} options.colorLeaf canopy color
     * @param {Object} options.segments         geometry segment counts (defaults to high poly)
     */
    constructor({
        width = 1,
        height = 10,
        colorLog = "#664507",
        colorLeaf = "#226607",
        segments = {}
    } = {}) {
        super();

        const seg = { ...HIGH_SEGMENTS, ...segments };

        this.width = width;
        this.height = height;
        this.colorLog = colorLog;
        this.colorLeaf = colorLeaf;
        this.segments = seg;

        // trunk
        this.trunkMaterial = new THREE.MeshPhongMaterial({ color: this.colorLog });
        const trunkGeometry = new THREE.CylinderGeometry(
            this.width / 2 * 0.8,
            this.width / 2,
            this.height,
            seg.trunkRadial
        );
        this.trunk = new THREE.Mesh(trunkGeometry, this.trunkMaterial);
        this.trunk.position.y = this.height / 2;
        this.trunk.castShadow = true;

        // canopy (main sphere)
        this.leafMaterial = new THREE.MeshPhongMaterial({ color: this.colorLeaf });
        const canopyRadius = this.height * 0.4;
        const canopyScaleXZ = 1.6;
        const canopyY = this.height + canopyRadius * 0.5;

        const canopyGeometry = new THREE.SphereGeometry(canopyRadius, seg.canopyWidth, seg.canopyHeight);
        this.canopy = new THREE.Mesh(canopyGeometry, this.leafMaterial);
        this.canopy.scale.set(canopyScaleXZ, 1 , canopyScaleXZ);
        this.canopy.position.y = canopyY;
        this.canopy.castShadow = true;

        // canopy (secondary sphere)
        const canopyRadius2 = this.height * 0.2;
        const canopyGeometry2 = new THREE.SphereGeometry(canopyRadius2, seg.canopyWidth, seg.canopyHeight);
        this.canopy2 = new THREE.Mesh(canopyGeometry2, this.leafMaterial);
        this.canopy2.position.x = canopyRadius + canopyRadius2 * 0.4;
        this.canopy2.position.y = canopyY - canopyRadius;
        this.canopy2.castShadow = true;

        // branch
        const startX = 0;
        const startY = this.height * 0.6;
        const endX = this.canopy2.position.x;   // center of the canopy2
        const endY = this.canopy2.position.y;

        const dx = endX - startX;
        const dy = endY - startY;
        const branchLength = Math.sqrt(dx * dx + dy * dy);
        const branchRadius = this.width / 2 * 0.3;

        const branchGeometry = new THREE.CylinderGeometry(
            branchRadius * 0.8,
            branchRadius,
            branchLength,
            seg.branchRadial
        );
        this.branch = new THREE.Mesh(branchGeometry, this.trunkMaterial);
        this.branch.rotation.z = -Math.atan2(dx, dy);     // tilts the cylinder towards the sphere
        this.branch.position.set((startX + endX) / 2, (startY + endY) / 2, 0);
        this.branch.castShadow = true;

        this.add(this.trunk);
        this.add(this.canopy);
        this.add(this.canopy2);
        this.add(this.branch);
        this.addHangingFoliage(canopyY, canopyRadius, canopyScaleXZ, canopyRadius2);
        this.traverse((object) => {
            if (object.isMesh) object.receiveShadow = true;
        });
    }

    addHangingFoliage(canopyY, canopyRadius, canopyScaleXZ, canopyRadius2) {
        const protrusion = 0.8;

        // Center Y of a downward-pointing cone whose tip sticks out below the surface
        const coneCenterY = (surfaceBottomY, length) =>
            surfaceBottomY - length * protrusion + length / 2;

        // Main canopy
        const lengthMain = canopyRadius * 2;
        const radiusMain = canopyRadius * 0.22;
        const geometryMain = new THREE.ConeGeometry(radiusMain, lengthMain, this.segments.coneRadial);

        const countMain = 3;
        const fracMain = 0.75;

        for (let i = 0; i < countMain; i++) {
            const angle = (i / countMain) * Math.PI * 2 + Math.PI / 3; // added offset to avoid cut through (Math.PI / 3) where 3 is the number of spikes
            const frac = fracMain * (i % 2 === 0 ? 1 : 0.7);

            const x = Math.cos(angle) * frac * canopyRadius * canopyScaleXZ;
            const z = Math.sin(angle) * frac * canopyRadius;

            const surfaceY = canopyY - canopyRadius * Math.sqrt(1 - frac * frac);
            const y = coneCenterY(surfaceY, lengthMain);

            const hanging = new THREE.Mesh(geometryMain, this.leafMaterial);
            hanging.position.set(x, y, z);
            hanging.rotation.z = Math.PI + Math.sin(angle) * 0.1;
            hanging.rotation.x = Math.cos(angle) * 0.1;
            hanging.castShadow = true;

            this.add(hanging);
        }
    }
}

class TreeMidPoly extends Tree {
    constructor({ width = 1, height = 10, colorLog = "#664507", colorLeaf = "#226607" } = {}) {
        super({ width, height, colorLog, colorLeaf, segments: MID_SEGMENTS });
    }
}

class TreeLowPoly extends THREE.Object3D {
    constructor({ width = 1, height = 10, colorLog = "#664507", colorLeaf = "#226607" } = {}) {
        super();

        const trunkMaterial = new THREE.MeshLambertMaterial({ color: colorLog });
        const leafMaterial = new THREE.MeshLambertMaterial({ color: colorLeaf });

        // Trunk
        const trunkGeometry = new THREE.BoxGeometry(width, height, width);
        const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
        trunk.position.y = height / 2;

        // Parameters
        const canopyRadius = height * 0.3;
        const canopyScaleXZ = 1.6;
        const canopyY = height + canopyRadius * 0.5;

        // canopy 1
        const canopy1Geometry = new THREE.BoxGeometry(
            canopyRadius * 2 * canopyScaleXZ,
            canopyRadius * 2,
            canopyRadius * 2 * canopyScaleXZ
        );
        const canopy1 = new THREE.Mesh(canopy1Geometry, leafMaterial);
        canopy1.position.y = canopyY;

        // canopy 2
        const canopyRadius2 = height * 0.1;
        const canopy2Geometry = new THREE.BoxGeometry(
            canopyRadius2 * 2,
            canopyRadius2 * 2,
            canopyRadius2 * 2
        );
        const canopy2 = new THREE.Mesh(canopy2Geometry, leafMaterial);
        canopy2.position.set(
            canopyRadius + canopyRadius2 * 0.4,
            canopyY - canopyRadius,
            0
        );

        this.add(trunk, canopy1, canopy2);
        // trunk and canopy also cast shadows in the low poly version
        this.traverse((object) => {
            if (object.isMesh) {
                object.castShadow = true;
                object.receiveShadow = true;
            }
        });
    }
}

export { Tree, TreeMidPoly, TreeLowPoly }