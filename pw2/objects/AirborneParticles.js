import * as THREE from 'three';

class AirborneParticles extends THREE.Object3D {

    /**
     * constructs the airborne particles system
     * @param {Object} options
     * @param {number} options.count        number of particles
     * @param {number} options.width        horizontal area width (X axis)
     * @param {number} options.depth        horizontal area depth (Z axis)
     * @param {number} options.height       vertical bounds (Y axis)
     * @param {number} options.size         particle size
     * @param {string|number} options.color particle color
     * @param {number} options.opacity      particle transparency
     */
    constructor({
        count = 800,
        width = 40,
        depth = 40,
        height = 12,
        size = 0.08,
        color = "#ffffff",
        opacity = 0.6
    } = {}) {
        super();

        this.count = count;
        this.width = width;
        this.depth = depth;
        this.height = height;

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(this.count * 3);

        for (let i = 0; i < this.count; i++) {
            positions[i * 3]     = (Math.random() - 0.5) * this.width;  // X
            positions[i * 3 + 1] = Math.random() * this.height;         // Y
            positions[i * 3 + 2] = (Math.random() - 0.5) * this.depth;  // Z
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        this.material = new THREE.PointsMaterial({
            color: color,
            size: size,
            transparent: true,
            opacity: opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.particles = new THREE.Points(geometry, this.material);
        this.add(this.particles);
    }

    update() {

    }
}

export { AirborneParticles };