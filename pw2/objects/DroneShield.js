import * as THREE from 'three';

/** A lightweight animated protective field surrounding the drone. */
class DroneShield extends THREE.Mesh {
    constructor({ radius = 1.65 } = {}) {
        const geometry = new THREE.SphereGeometry(radius, 48, 32);
        const material = new THREE.ShaderMaterial({
            uniforms: { uTime: { value: 0 } },
            vertexShader: `
                varying vec3 vWorldNormal;
                varying vec3 vWorldPosition;
                varying vec3 vLocalPosition;
                void main() {
                    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
                    vWorldNormal = normalize(mat3(modelMatrix) * normal);
                    vWorldPosition = worldPosition.xyz;
                    vLocalPosition = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uTime;
                varying vec3 vWorldNormal;
                varying vec3 vWorldPosition;
                varying vec3 vLocalPosition;
                void main() {
                    vec3 viewDir = normalize(cameraPosition - vWorldPosition);
                    float rim = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDir)), 2.2);
                    float bands = 0.5 + 0.5 * sin(vLocalPosition.y * 22.0 - uTime * 2.4);
                    float dots = smoothstep(0.94, 1.0, sin(vLocalPosition.x * 17.0) * sin(vLocalPosition.z * 17.0));
                    float strength = 0.22 + rim * 0.58 + bands * 0.12 + dots * 0.18;
                    vec3 color = mix(vec3(0.02, 0.42, 0.72), vec3(0.18, 0.92, 1.0), rim + dots * 0.35);
                    gl_FragColor = vec4(color, clamp(strength, 0.12, 0.82));
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }
            `,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        super(geometry, material);
        this.timeUniform = material.uniforms.uTime;
        this.visible = false;
        this.renderOrder = 2;
        // Render on a dedicated layer so Drone FPS can omit the shield.
        this.layers.set(1);
        this.userData.excludeFromHitbox = true;
    }

    update(delta) {
        const timeUniform = this.material?.uniforms?.uTime ?? this.timeUniform;
        if (timeUniform) timeUniform.value += delta;
        this.rotation.y += delta * 0.7;
        this.rotation.x += delta * 0.18;
    }
}

export { DroneShield };
