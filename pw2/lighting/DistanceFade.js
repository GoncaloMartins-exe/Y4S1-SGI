import * as THREE from 'three';
import { FOG_CONSTANTS } from '../MyConstants.js';

/**
 * fading of the scene with the distance to the camera
 *
 * fog: three.js uses the depth of each point along the view direction, so when the camera turns the objects
 * at the sides of the screen get more or less fog (they seem to appear and disappear while turning).
 * here it is the real distance to the camera, so turning the camera does not change the fog of anything.
 * the chunk is changed once, before any material is compiled, so it works for all of them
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
    fogEnd: FOG_CONSTANTS.FAR
};

/**
 * puts the distances of fadeSettings in the scene
 * @param {MyApp} app
 */
function applyDistanceFade(app) {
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
}

export { fadeSettings, applyDistanceFade };
