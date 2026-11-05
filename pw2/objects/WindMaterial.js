import * as THREE from 'three';

const WIND_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uWindStrength;

    varying vec3 vColor;

    void main() {
        vec4 instanceOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float phase = uTime * 1.8 + instanceOrigin.x * 0.8 + instanceOrigin.z * 0.65;

        vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float sway = sin(phase) * 0.1;
        worldPosition.x += sway * uWindStrength;

        #ifdef USE_INSTANCING_COLOR
            vColor = instanceColor;
        #else
            vColor = vec3(1.0);
        #endif

        gl_Position = projectionMatrix * viewMatrix * worldPosition;
    }
`;

const WIND_FRAGMENT_SHADER = `
    uniform vec3 uBaseColor;
    varying vec3 vColor;

    void main() {
        gl_FragColor = vec4(vColor * uBaseColor, 1.0);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

/**
 * Creates a reusable wind-animated material for InstancedMesh vegetation.
 * @param {Object} options
 * @param {string|number|THREE.Color} options.color Base material color
 * @param {number} options.strength Wind displacement multiplier
 * @returns {THREE.ShaderMaterial}
 */
function createWindMaterial({ color = 0xffffff, strength = 1 } = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uWindStrength: { value: strength },
            uBaseColor: { value: new THREE.Color(color) }
        },
        vertexShader: WIND_VERTEX_SHADER,
        fragmentShader: WIND_FRAGMENT_SHADER,
        vertexColors: true,
        toneMapped: true
    });
}

export { createWindMaterial };