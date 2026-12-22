import * as THREE from 'three';
import { FOG_CONSTANTS } from '../MyConstants.js';

/**
 * fading of the scene with the distance to the camera
 *
 * fog: three.js uses the depth of each point along the view direction, so when the camera turns the objects
 * at the sides of the screen get more or less fog (they seem to appear and disappear while turning).
 * here it is the real distance to the camera, so turning the camera does not change the fog of anything.
 * the chunk is changed once, before any material is compiled, so it works for all of them
 *
 * small objects that are not drawn far away (mushrooms, their spores and the falling pollen) do not
 * disappear at once: they dissolve in the last units before that distance, and only then they are removed
 */
THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace(
    'vFogDepth = - mvPosition.z;',
    'vFogDepth = length( mvPosition.xyz );'
);

// the camera sees a bit further than the end of the fog, so nothing is cut while it is still visible
const CAMERA_MARGIN = 15;

const fadeSettings = {
    // where the fog starts and where everything has the color of the night
    fogStart: FOG_CONSTANTS.NEAR,
    fogEnd: FOG_CONSTANTS.FAR,
    // where the small objects are no longer drawn, and how many units before that they start to dissolve
    objectsDistance: 40,
    objectsFade: 12
};

// shared by the materials that dissolve (the mushrooms)
const fadeUniforms = {
    uFadeStart: { value: fadeSettings.objectsDistance - fadeSettings.objectsFade },
    uFadeEnd: { value: fadeSettings.objectsDistance }
};

/**
 * @param {number} distance distance to the camera
 * @returns {number} 1 near the camera and 0 where the small objects are no longer drawn
 */
function objectFade(distance) {
    return 1 - THREE.MathUtils.smoothstep(distance, fadeUniforms.uFadeStart.value, fadeUniforms.uFadeEnd.value);
}

/**
 * puts the distances of fadeSettings in the scene
 * @param {MyApp} app
 * @param {MyContents} contents
 */
function applyDistanceFade(app, contents) {
    const fog = app.scene.fog;
    fadeSettings.fogStart = Math.min(fadeSettings.fogStart, fadeSettings.fogEnd - 1);
    fog.near = fadeSettings.fogStart;
    fog.far = fadeSettings.fogEnd;

    const far = Math.max(FOG_CONSTANTS.CAMERA_FAR, fadeSettings.fogEnd + CAMERA_MARGIN);
    for (const camera of Object.values(app.cameraManager.cameras)) {
        if (camera.far === far) continue;
        camera.far = far;
        camera.updateProjectionMatrix();
    }

    fadeUniforms.uFadeEnd.value = fadeSettings.objectsDistance;
    fadeUniforms.uFadeStart.value = Math.max(0, fadeSettings.objectsDistance - fadeSettings.objectsFade);
    if (!contents) return;

    // the mushroom clusters (and their spores) are removed only where they are already dissolved
    for (const cluster of contents.scatteredMushrooms ?? []) {
        const lod = cluster.parent;
        if (!lod?.isLOD) continue;
        lod.levels[lod.levels.length - 1].distance = fadeSettings.objectsDistance;
        for (const mushroom of cluster.children) {
            if (mushroom.spores) mushroom.spores.maxDistance = fadeSettings.objectsDistance;
        }
    }
    if (contents.particles) contents.particles.maxDistance = fadeSettings.objectsDistance;
}

/**
 * folder 'Distance Fade': where the fog starts and ends, and where the small objects dissolve
 * @param {GUI} gui
 * @param {MyApp} app
 * @param {MyContents} contents
 */
function addDistanceFadeGui(gui, app, contents) {
    const apply = () => applyDistanceFade(app, contents);
    const folder = gui.addFolder('Distance Fade');
    folder.add(fadeSettings, 'fogStart', 0, 200, 1).name('Fog Start').listen().onChange(apply);
    folder.add(fadeSettings, 'fogEnd', 10, 250, 1).name('Fog End (all faded)').onChange(apply);
    folder.add(fadeSettings, 'objectsDistance', 10, 100, 1).name('Small Objects Distance').onChange(apply);
    folder.add(fadeSettings, 'objectsFade', 1, 40, 1).name('Small Objects Fade Length').onChange(apply);
    folder.close();
}

export { fadeSettings, fadeUniforms, objectFade, applyDistanceFade, addDistanceFadeGui };
