import * as THREE from 'three'


class MyLamp extends THREE.Object3D {
    constructor() {
        super()

        // lamp base and stem: brass
        const metalMaterial = new THREE.MeshPhongMaterial({
            color: "#7a5c2e",
            specular: "#e0b866",
            shininess: 80
        })
        // bulb: glowing
        const bulbMaterial = new THREE.MeshPhongMaterial({
            color: "#fff2a8",
            emissive: "#ffe9a0"
        })
        // lampshade: fabric
        const shadeMaterial = new THREE.MeshPhongMaterial({
            color: "#b33a3a",
            specular: "#000000",
            emissive: "#3a1010",
            side: THREE.DoubleSide
        })

        // Cylinder 1: lamp base
        const baseGeometry = new THREE.CylinderGeometry(0.35, 0.4, 0.12, 32)
        const base = new THREE.Mesh(baseGeometry, metalMaterial)
        base.position.y = 0.06
        this.add(base)

        // Cylinder 2: vertical stem
        const stemHeight = 0.85
        const stemGeometry = new THREE.CylinderGeometry(0.04, 0.04, stemHeight, 16)
        const stem = new THREE.Mesh(stemGeometry, metalMaterial)
        stem.position.y = 0.12 + stemHeight / 2
        this.add(stem)

        // Complete sphere: light bulb
        const bulbGeometry = new THREE.SphereGeometry(0.14, 24, 16)
        const bulb = new THREE.Mesh(bulbGeometry, bulbMaterial)
        bulb.position.y = 1.03
        this.add(bulb)

        // Complete cone: decorative lampshade
        const shadeGeometry = new THREE.ConeGeometry(0.42, 0.55, 32, 1, true)
        const shade = new THREE.Mesh(shadeGeometry, shadeMaterial)
        shade.position.y = 1.18
        this.add(shade)
    }
}

export { MyLamp }
