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
     * @param {number} options.speed        particle velocity
     */
    constructor({
        count = 800,
        width = 40,
        depth = 40,
        height = 12,
        size = 0.08,
        color = "#ffffff",
        opacity = 0.6,
        speed = 0.005
    } = {}) {
        super();

        this.count = count;
        this.width = width;
        this.depth = depth;
        this.height = height;
        this.speed = speed;

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        this.velocities = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            const i3 = i * 3;

            // Initial random position
            positions[i3] = (Math.random() - 0.5) * width;
            positions[i3 + 1] = Math.random() * height;
            positions[i3 + 2] = (Math.random() - 0.5) * depth;

            // Random movement direction
            this.velocities[i3] = (Math.random() - 0.5) * speed;
            this.velocities[i3 + 1] = (Math.random() - 0.5) * speed;
            this.velocities[i3 + 2] = (Math.random() - 0.5) * speed;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        this.material = new THREE.PointsMaterial({
            color,
            size,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.particles = new THREE.Points(geometry, this.material);
        this.add(this.particles);
    }

    update() {
        const positions = this.particles.geometry.attributes.position;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;

            // Update position
            positions.array[i3] += this.velocities[i3];
            positions.array[i3 + 1] += this.velocities[i3 + 1];
            positions.array[i3 + 2] += this.velocities[i3 + 2];

            // Reverse direction when reaching boundaries
            if (Math.abs(positions.array[i3]) > this.width / 2) {
                this.velocities[i3] *= -1;
            }

            if (positions.array[i3 + 1] < 0 ||
                positions.array[i3 + 1] > this.height) {
                this.velocities[i3 + 1] *= -1;
            }

            if (Math.abs(positions.array[i3 + 2]) > this.depth / 2) {
                this.velocities[i3 + 2] *= -1;
            }
        }
        
        positions.needsUpdate = true;
    }
}

export { AirborneParticles };