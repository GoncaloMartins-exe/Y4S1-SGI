import * as THREE from 'three'
import { MyLamp } from './MyLamp.js'


class MyTable extends THREE.Object3D {
    constructor() {
        super()

        const textureLoader = new THREE.TextureLoader()
        const woodTexture = textureLoader.load('textures/wood.jpg')
        woodTexture.colorSpace = THREE.SRGBColorSpace

        const tabletopWidth = 4
        const tabletopHeight = 0.25
        const tabletopDepth = 2.5
        const legHeight = 2.25

        const tabletopGeometry = new THREE.BoxGeometry(
            tabletopWidth,
            tabletopHeight,
            tabletopDepth
        )
        const tabletopMaterial = new THREE.MeshPhongMaterial({
            map: woodTexture,
            specular: "#444444",
            shininess: 30
        })

        const tabletop = new THREE.Mesh(tabletopGeometry, tabletopMaterial)
        tabletop.position.y = legHeight + tabletopHeight / 2

        this.add(tabletop)

        const legRadius = 0.15
        const legGeometry = new THREE.CylinderGeometry(
            legRadius, 
            legRadius, 
            legHeight,
            16         
        )
        // specular material on the table legs
        const legMaterial = new THREE.MeshPhongMaterial({
            color: "#6b7079",
            specular: "#ffffff",
            shininess: 30
        })

        const legInset = 0.3
        const legX = tabletopWidth / 2 - legInset
        const legZ = tabletopDepth / 2 - legInset
        const legPositions = [
            [-legX, -legZ],
            [legX, -legZ],
            [-legX, legZ],
            [legX, legZ]
        ]

        for (const [x, z] of legPositions) {
            const leg = new THREE.Mesh(legGeometry, legMaterial)
            leg.position.set(x, legHeight / 2, z)
            this.add(leg)
        }

        const lamp = new MyLamp()
        lamp.position.set(0, legHeight + tabletopHeight, 0)
        this.add(lamp)
    }
}

export { MyTable }
