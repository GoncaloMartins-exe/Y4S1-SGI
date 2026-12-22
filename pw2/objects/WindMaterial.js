import * as THREE from 'three';

const WIND_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uContinuousWind;

    varying vec3 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    varying vec3 vViewPosition;
    varying vec2 vUv;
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
        vUv = uv;
        vec4 mvPosition = viewMatrix * worldPosition;
        vViewPosition = mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
    }
`;

const WIND_FRAGMENT_SHADER = `
    #include <common>
    #include <lights_pars_begin>

    uniform vec3 uAmbientColor;
    uniform float uAmbientIntensity;
    uniform vec3 uLightColor;
    uniform vec3 uLightDirection;
    uniform float uLightIntensity;
    uniform vec3 uBaseColor;
    uniform sampler2D uMap;
    uniform float uHasMap;

    varying vec3 vColor;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    varying vec3 vViewPosition;
    varying vec2 vUv;
    #include <fog_pars_fragment>

    // leaves let light through, so they are also lit from the side
    vec3 leafIrradiance(IncidentLight light, vec3 normal) {
        return light.color * (dot(normal, light.direction) * 0.5 + 0.5);
    }

    void main() {
        vec3 normal = normalize(vNormal);
        float diffuse = max(dot(normal, uLightDirection), 0.0);
        vec3 irradiance = uAmbientColor * uAmbientIntensity + uLightColor * uLightIntensity * diffuse;

        // drone, mushrooms and fireflies
        vec3 viewNormal = normalize((viewMatrix * vec4(normal, 0.0)).xyz);
        IncidentLight localLight;
        #if NUM_POINT_LIGHTS > 0
        for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
            getPointLightInfo(pointLights[i], vViewPosition, localLight);
            irradiance += leafIrradiance(localLight, viewNormal);
        }
        #endif
        #if NUM_SPOT_LIGHTS > 0
        for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
            getSpotLightInfo(spotLights[i], vViewPosition, localLight);
            irradiance += leafIrradiance(localLight, viewNormal);
        }
        #endif

        vec3 textureColor = vec3(1.0);
        if (uHasMap > 0.5) {
            vec4 texel = texture2D(uMap, vUv);
            if (texel.a < 0.4) discard;
            textureColor = texel.rgb;
        }
        vec3 color = vColor * uBaseColor * textureColor * irradiance / 3.14159265;
        gl_FragColor = vec4(color, 1.0);

        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
    }
`;

const windLighting = {
    uAmbientColor: { value: new THREE.Color() },
    uAmbientIntensity: { value: 0 },
    uLightColor: { value: new THREE.Color() },
    uLightDirection: { value: new THREE.Vector3(0, 1, 0) },
    uLightIntensity: { value: 0 }
};

/**
 * Creates a reusable wind-animated material for InstancedMesh vegetation.
 * The lighting uniforms are shared by every wind material and driven by SceneLighting.
 * @param {Object} options
 * @param {string|number|THREE.Color} options.color Base material color
 * @param {number} options.strength Wind displacement multiplier
 * @param {boolean} options.continuous Apply a continuous vertex-based wave across connected instances
 * @param {THREE.Texture|null} options.map Optional color texture (its transparent parts are not drawn)
 * @param {number} options.side Faces that are drawn
 * @returns {THREE.ShaderMaterial}
 */
function createWindMaterial({
    color = 0xffffff,
    strength = 1,
    continuous = false,
    map = null,
    side = THREE.FrontSide
} = {}) {
    return new THREE.ShaderMaterial({
        uniforms: {
            ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
            ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
            ...windLighting,
            uTime: { value: 0 },
            uWindStrength: { value: strength },
            uContinuousWind: { value: continuous ? 1 : 0 },
            uBaseColor: { value: new THREE.Color(color) },
            uMap: { value: map },
            uHasMap: { value: map ? 1 : 0 }
        },
        vertexShader: WIND_VERTEX_SHADER,
        fragmentShader: WIND_FRAGMENT_SHADER,
        vertexColors: true,
        side,
        fog: true,
        lights: true,
        toneMapped: true
    });
}

export { createWindMaterial, windLighting };
