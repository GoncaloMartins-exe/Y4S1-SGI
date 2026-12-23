/**
 * instructions folder of the gui: what each key (and the mouse) does
 * lil-gui has no text controller, so the rows are plain html inside the folder
 */

const INSTRUCTIONS = [
    {
        title: 'Drone',
        keys: [
            ['W / S', 'move forward / back'],
            ['A / D', 'turn left / right'],
            ['I / J', 'go up / down'],
            ['L', 'drone lights on / off']
        ]
    },
    {
        title: 'Cameras',
        keys: [
            ['C', 'next camera (Perspective, Drone TPS, Drone FPS, Telescope)'],
            ['Wheel', 'Drone TPS: distance to the drone / Telescope: zoom'],
            ['Drag', 'Perspective: orbit (right button moves) / Telescope: turn']
        ]
    },
    {
        title: 'Drone FPS',
        keys: [
            ['V', 'next vision (normal, night vision, thermal)'],
            ['T', 'thermal camera / night vision']
        ]
    },
    {
        title: 'Scene',
        keys: [
            ['H', 'hitboxes on / off'],
            ['Click', 'select an animal or an object']
        ]
    }
];

/**
 * @param {GUI} gui
 */
function addInstructionsGui(gui) {
    const folder = gui.addFolder('Instructions');
    const list = document.createElement('div');
    list.style.cssText = 'padding: 4px 8px 8px; line-height: 1.5;';

    for (const { title, keys } of INSTRUCTIONS) {
        const heading = document.createElement('div');
        heading.textContent = title;
        heading.style.cssText = 'margin-top: 6px; font-weight: bold; opacity: 0.8;';
        list.appendChild(heading);

        for (const [key, action] of keys) {
            const row = document.createElement('div');
            row.style.cssText = 'display: flex; gap: 8px; align-items: baseline;';

            const keyLabel = document.createElement('span');
            keyLabel.textContent = key;
            keyLabel.style.cssText = 'flex: 0 0 52px; text-align: center; padding: 0 4px; border-radius: 3px;'
                + ' background: var(--widget-color); color: var(--text-color); font-family: monospace;';

            const actionLabel = document.createElement('span');
            actionLabel.textContent = action;

            row.append(keyLabel, actionLabel);
            list.appendChild(row);
        }
    }

    folder.$children.appendChild(list);
    return folder;
}

export { addInstructionsGui };
