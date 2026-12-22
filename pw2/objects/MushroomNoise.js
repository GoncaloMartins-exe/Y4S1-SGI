import { fadeUniforms } from '../lighting/DistanceFade.js';

/**
 * perlin noise in the shader of the mushrooms (bioluminescent fungi)
 *
 * the noise is 3D (position + time), so each mushroom has its own pattern and it never repeats:
 *   color       violet, blue and teal patches that change very slowly
 *   spots       light spots on the cap (only the highest values of a fine noise)
 *   glow        slow pulse of the color and of the spots, different in each part of the cluster
 *   distortion  the surface of the cap moves in and out a little
 *
 * the material is still a MeshPhongMaterial (lights, shadows and fog), only the position
 * (vertex shader) and the color and emissive light (fragment shader) are changed (onBeforeCompile)
 */

// shared by every mushroom, so the time and the toggle are set once per frame
const noiseUniforms = {
    uNoiseTime: { value: 0 },
    uNoiseEnabled: { value: 1 }
};

// classic perlin noise 3D (Stefan Gustavson), result in [-1, 1]
const PERLIN_NOISE = `
    vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
    vec3 fade(vec3 t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

    float perlinNoise(vec3 P) {
        vec3 Pi0 = floor(P);
        vec3 Pi1 = Pi0 + vec3(1.0);
        Pi0 = mod(Pi0, 289.0);
        Pi1 = mod(Pi1, 289.0);
        vec3 Pf0 = fract(P);
        vec3 Pf1 = Pf0 - vec3(1.0);
        vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
        vec4 iy = vec4(Pi0.yy, Pi1.yy);
        vec4 iz0 = Pi0.zzzz;
        vec4 iz1 = Pi1.zzzz;

        vec4 ixy = permute(permute(ix) + iy);
        vec4 ixy0 = permute(ixy + iz0);
        vec4 ixy1 = permute(ixy + iz1);

        vec4 gx0 = ixy0 / 7.0;
        vec4 gy0 = fract(floor(gx0) / 7.0) - 0.5;
        gx0 = fract(gx0);
        vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
        vec4 sz0 = step(gz0, vec4(0.0));
        gx0 -= sz0 * (step(0.0, gx0) - 0.5);
        gy0 -= sz0 * (step(0.0, gy0) - 0.5);

        vec4 gx1 = ixy1 / 7.0;
        vec4 gy1 = fract(floor(gx1) / 7.0) - 0.5;
        gx1 = fract(gx1);
        vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
        vec4 sz1 = step(gz1, vec4(0.0));
        gx1 -= sz1 * (step(0.0, gx1) - 0.5);
        gy1 -= sz1 * (step(0.0, gy1) - 0.5);

        vec3 g000 = vec3(gx0.x, gy0.x, gz0.x);
        vec3 g100 = vec3(gx0.y, gy0.y, gz0.y);
        vec3 g010 = vec3(gx0.z, gy0.z, gz0.z);
        vec3 g110 = vec3(gx0.w, gy0.w, gz0.w);
        vec3 g001 = vec3(gx1.x, gy1.x, gz1.x);
        vec3 g101 = vec3(gx1.y, gy1.y, gz1.y);
        vec3 g011 = vec3(gx1.z, gy1.z, gz1.z);
        vec3 g111 = vec3(gx1.w, gy1.w, gz1.w);

        vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
        g000 *= norm0.x; g010 *= norm0.y; g100 *= norm0.z; g110 *= norm0.w;
        vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
        g001 *= norm1.x; g011 *= norm1.y; g101 *= norm1.z; g111 *= norm1.w;

        float n000 = dot(g000, Pf0);
        float n100 = dot(g100, vec3(Pf1.x, Pf0.yz));
        float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
        float n110 = dot(g110, vec3(Pf1.xy, Pf0.z));
        float n001 = dot(g001, vec3(Pf0.xy, Pf1.z));
        float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
        float n011 = dot(g011, vec3(Pf0.x, Pf1.yz));
        float n111 = dot(g111, Pf1);

        vec3 fadeXYZ = fade(Pf0);
        vec4 nZ = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fadeXYZ.z);
        vec2 nYZ = mix(nZ.xy, nZ.zw, fadeXYZ.y);
        return 2.2 * mix(nYZ.x, nYZ.y, fadeXYZ.x);
    }
`;

/**
 * adds the noise to a material of a mushroom
 * @param {THREE.MeshPhongMaterial} material
 * @param {boolean} cap true for the cap (spots and distortion), false for the stem (only color and glow)
 */
function applyMushroomNoise(material, cap = true) {
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uNoiseTime = noiseUniforms.uNoiseTime;
        shader.uniforms.uNoiseEnabled = noiseUniforms.uNoiseEnabled;
        shader.uniforms.uFadeStart = fadeUniforms.uFadeStart;
        shader.uniforms.uFadeEnd = fadeUniforms.uFadeEnd;

        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
                uniform float uNoiseTime;
                uniform float uNoiseEnabled;
                varying vec3 vNoisePosition;
                ${PERLIN_NOISE}`)
            // distortion: the cap moves in and out along the normal, slowly (it "breathes")
            .replace('#include <begin_vertex>', `#include <begin_vertex>
                #ifdef MUSHROOM_CAP
                if (uNoiseEnabled > 0.5) {
                    float bump = perlinNoise(position * 12.0 + vec3(uNoiseTime * 0.25));
                    transformed += normal * bump * 0.012;
                }
                #endif`)
            // world position of the vertex, used as the input of the noise in the fragment shader
            .replace('#include <project_vertex>',
                '#include <project_vertex>\nvNoisePosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');

        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
                uniform float uNoiseTime;
                uniform float uNoiseEnabled;
                uniform float uFadeStart;
                uniform float uFadeEnd;
                varying vec3 vNoisePosition;
                ${PERLIN_NOISE}

                // colors of the fungi: violet, blue and teal (t from 0 to 1)
                vec3 fungiColor(float t) {
                    vec3 violet = vec3(0.45, 0.15, 0.75);
                    vec3 blue = vec3(0.12, 0.30, 0.90);
                    vec3 teal = vec3(0.10, 0.80, 0.65);
                    return t < 0.5 ? mix(violet, blue, t * 2.0) : mix(blue, teal, t * 2.0 - 1.0);
                }
                vec3 noiseColor;
                float noiseSpots;
                float noisePulse;`)
            // far away the mushroom dissolves: more and more pixels are discarded (with a noise pattern),
            // so it is gone when the lod removes it
            .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
                float fade = smoothstep(uFadeStart, uFadeEnd, distance(vNoisePosition, cameraPosition));
                if (fade > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;`)
            .replace('#include <color_fragment>', `#include <color_fragment>
                if (uNoiseEnabled > 0.5) {
                    // color: big patches that change very slowly
                    float tone = perlinNoise(vNoisePosition * 2.5 + vec3(0.0, 0.0, uNoiseTime * 0.06)) * 0.5 + 0.5;
                    noiseColor = fungiColor(clamp(tone * 1.4 - 0.2, 0.0, 1.0));

                    // pulse: low frequency in space, so near mushrooms pulse at different moments
                    noisePulse = perlinNoise(vec3(vNoisePosition.xz * 1.2, uNoiseTime * 0.35)) * 0.5 + 0.5;
                    noisePulse = smoothstep(0.2, 0.9, noisePulse);

                    #ifdef MUSHROOM_CAP
                        // spots: high frequency, only the highest values
                        noiseSpots = smoothstep(0.3, 0.45, perlinNoise(vNoisePosition * 16.0 + uNoiseTime * 0.03));
                        diffuseColor.rgb = mix(noiseColor * 0.6, vec3(0.85, 1.0, 0.95), noiseSpots);
                    #else
                        noiseSpots = 0.0;
                        diffuseColor.rgb = mix(diffuseColor.rgb, noiseColor, 0.35);
                    #endif
                }`)
            // glow: the color of the fungi and, much stronger, the spots
            .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
                if (uNoiseEnabled > 0.5) {
                    #ifdef MUSHROOM_CAP
                        totalEmissiveRadiance += noiseColor * (0.35 + 0.8 * noisePulse);
                        totalEmissiveRadiance += vec3(0.5, 1.0, 0.9) * noiseSpots * (0.3 + 1.2 * noisePulse);
                    #else
                        totalEmissiveRadiance += noiseColor * (0.15 + 0.45 * noisePulse);
                    #endif
                }`);
    };
    if (cap) material.defines = { ...material.defines, MUSHROOM_CAP: '' };
    // one program for the caps and one for the stems
    material.customProgramCacheKey = () => `mushroom-noise-${cap ? 'cap' : 'stem'}`;
}

function setMushroomNoiseTime(time) {
    noiseUniforms.uNoiseTime.value = time;
}

function setMushroomNoiseEnabled(enabled) {
    noiseUniforms.uNoiseEnabled.value = enabled ? 1 : 0;
}

export { applyMushroomNoise, setMushroomNoiseTime, setMushroomNoiseEnabled };
