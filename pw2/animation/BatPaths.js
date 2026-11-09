import * as THREE from 'three';

const lerp = THREE.MathUtils.lerp;

/**
 * random closed path around a center (y is the height above the terrain)
 * @param {Function} random
 * @param {Object} options
 */
function generateFlightPath(random, {
    center = new THREE.Vector3(),
    keyframes = 7,
    minRadius = 3,
    maxRadius = 8,
    minAltitude = 4,
    maxAltitude = 8,
    minSpeed = 2.5,
    maxSpeed = 4
} = {}) {
    const direction = random() < 0.5 ? 1 : -1;
    const startAngle = random() * Math.PI * 2;
    const step = (Math.PI * 2) / keyframes;

    const positions = [];
    for (let i = 0; i < keyframes; i++) {
        const angle = startAngle + direction * (i + (random() - 0.5) * 0.6) * step;
        const radius = lerp(minRadius, maxRadius, random());
        const x = center.x + Math.cos(angle) * radius;
        const z = center.z + Math.sin(angle) * radius;
        const altitude = lerp(minAltitude, maxAltitude, random());
        positions.push(new THREE.Vector3(x, altitude, z));
    }

    const speed = lerp(minSpeed, maxSpeed, random());
    const times = [0];
    for (let i = 0; i < keyframes; i++) {
        const next = positions[(i + 1) % keyframes];
        const segmentSpeed = speed * lerp(0.8, 1.2, random());
        times.push(times[i] + positions[i].distanceTo(next) / segmentSpeed);
    }

    // back to the first keyframe
    const duration = times.pop();

    return { positions, times, duration };
}

/**
 * same path moved by an offset, with some noise
 * @param {Object} path
 * @param {Function} random
 * @param {THREE.Vector3} offset
 * @param {number} noise
 */
function followFlightPath(path, random, offset, noise = 0.3) {
    const positions = path.positions.map((position) => position.clone().add(offset).add(
        new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(noise)
    ));

    return { positions, times: [...path.times], duration: path.duration };
}

/**
 * paths for a flock: a leader and similar paths around it
 * @param {Function} random
 * @param {number} size     number of bats
 * @param {number} spacing  distance to the leader
 * @param {Object} options  options for generateFlightPath
 */
function generateFlockPaths(random, size, spacing, options) {
    const leader = generateFlightPath(random, options);
    const paths = [{ ...leader, startTime: 0 }];

    const baseAngle = random() * Math.PI * 2;
    for (let i = 1; i < size; i++) {
        const angle = baseAngle + (i * Math.PI * 2) / size;
        const offset = new THREE.Vector3(
            Math.cos(angle) * spacing,
            (random() - 0.5) * spacing * 0.2,
            Math.sin(angle) * spacing
        );

        const follower = followFlightPath(leader, random, offset);
        paths.push({ ...follower, startTime: random() * 0.1 });
    }

    return paths;
}

export { generateFlightPath, followFlightPath, generateFlockPaths };
