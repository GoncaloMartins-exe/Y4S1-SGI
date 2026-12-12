import * as THREE from 'three';

const WIND_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uContinuousWind;

    varying vec3 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    #include <fog_pars_vertex>

    void main() {
        vec4 instanceOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec4 plantOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float distanceFromRoot = length(instanceOrigin.xyz - plantOrigin.xyz);
        float tipFactor = smoothstep(0.0, 1.5, distanceFromRoot);
        float phase = uTime * 1.8 + instanceOrigin.x * 0.8 + instanceOrigin.z * 0.65 + instanceOrigin.y * 0.5;

        vec4 localPosition = instanceMatrix * vec4(position, 1.0);
        vec4 worldPosition = modelMatrix * localPosition;
        if (uContinuousWind > 0.5) {
            // Vine instance color stores its local anchor point. The first
            // vertex at that point stays still, while displacement grows down
            // the hanging vine.
            vec3 vineAnchor = vec3(0.0);
            #ifdef USE_INSTANCING_COLOR
                vineAnchor = instanceColor;
            #endif
            float distanceFromAnchor = length(localPosition.xyz - vineAnchor);
            float vineTipFactor = smoothstep(0.0, 1.5, distanceFromAnchor);
            float vinePhase = uTime * 1.8 - localPosition.y * 2.4
                + localPosition.x * 0.8 + localPosition.z * 0.65;
            worldPosition.x += sin(vinePhase) * 0.12 * vineTipFactor * uWindStrength;
            worldPosition.z += cos(vinePhase * 0.8) * 0.08 * vineTipFactor * uWindStrength;
        } else {
            float localTip = smoothstep(0.0, 0.9, position.y);
            float sway = sin(phase) * (0.12 * tipFactor + 0.025 * localTip);
            float swayDepth = cos(phase * 0.8) * (0.08 * tipFactor + 0.02 * localTip);
            worldPosition.x += sway * uWindStrength;
            worldPosition.z += swayDepth * uWindStrength;
        }

        #ifdef USE_INSTANCING_COLOR
            vColor = uContinuousWind > 0.5 ? vec3(1.0) : instanceColor;
        #else
            vColor = vec3(1.0);
        #endif

        vec3 instanceScale = vec3(
            length(instanceMatrix[0].xyz),
            length(instanceMatrix[1].xyz),
            length(instanceMatrix[2].xyz)
        );
        vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (normal / instanceScale));
        vWorldPosition = worldPosition.xyz;
        vec4 mvPosition = viewMatrix * worldPosition;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }
`;

const WIND_FRAGMENT_SHADER = `
    uniform vec3 uAmbientColor;
    uniform vec3 uLightColor;
    uniform vec3 uLightPosition;
    uniform float uLightIntensity;
    uniform float uLightDistance;
    uniform float uAmbientIntensity;
    uniform vec3 uBaseColor;

    varying vec3 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    #include <fog_pars_fragment>

    void main() {
        vec3 normal = normalize(vNormal);
        vec3 toLight = uLightPosition - vWorldPosition;
        float distanceToLight = length(toLight);
        vec3 lightDirection = normalize(toLight);
        float lightFalloff = 1.0 - smoothstep(uLightDistance * 0.8, uLightDistance, distanceToLight);
        float attenuation = uLightIntensity * lightFalloff / max(distanceToLight * distanceToLight, 4.0);
        // Match MeshPhongMaterial's Lambert diffuse scale. The old custom
        // shader omitted 1/PI and added a strong white highlight, making vines
        // brighter and less like the foliage that supplies their base color.
        float diffuse = max(dot(normal, lightDirection), 0.0) / 3.14159265;

        vec3 color = vColor * uBaseColor
            * (uAmbientColor * uAmbientIntensity + uLightColor * diffuse * attenuation);
        gl_FragColor = vec4(color, 1.0);

        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

/**
 * Creates a reusable wind-animated material for InstancedMesh vegetation.
 * @param {Object} options
 * @param {THREE.Color} options.ambientColor Ambient light color
 * @param {THREE.Color} options.lightColor Directional light color
 * @param {THREE.Vector3} options.lightPosition Directional light position
 * @param {number} options.lightIntensity Directional light intensity
 * @param {string|number|THREE.Color} options.color Base material color
 * @param {number} options.strength Wind displacement multiplier
 * @param {boolean} options.continuous Apply a continuous vertex-based wave across connected instances
 * @returns {THREE.ShaderMaterial}
 */
function createWindMaterial({
    color = 0xffffff,
    strength = 1,
    continuous = false,
    ambientColor = new THREE.Color(0x222222),
    ambientIntensity = 0.3,
    lightColor = new THREE.Color(0xffffff),
    lightPosition = new THREE.Vector3(0, 14, 0),
    lightIntensity = 500,
    lightDistance = 60
} = {}) {
    return new THREE.ShaderMaterial({
        uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
            uTime: { value: 0 },
            uWindStrength: { value: strength },
            uContinuousWind: { value: continuous ? 1 : 0 },
            uAmbientColor: { value: ambientColor.clone() },
            uLightColor: { value: lightColor.clone() },
            uLightPosition: { value: lightPosition.clone() },
            uLightIntensity: { value: lightIntensity },
            uLightDistance: { value: lightDistance },
            uAmbientIntensity: { value: ambientIntensity },
            uBaseColor: { value: new THREE.Color(color) }
        }]),
        vertexShader: WIND_VERTEX_SHADER,
        fragmentShader: WIND_FRAGMENT_SHADER,
        vertexColors: true,
        fog: true,
        toneMapped: true
    });
}

export { createWindMaterial };
