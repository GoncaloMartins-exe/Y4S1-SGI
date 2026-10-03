# Moodle Task

---



## PW1 - A

Não observei diferenças visuais ao alterar a ordem das linhas que atribuem **position**, **rotation** e **scale**. Estas linhas apenas alteram propriedades do objeto antes da renderização. O Three.js constrói posteriormente a matriz do objeto usando uma ordem de composição definida. Contudo, a ordem pode fazer diferença quando usamos operações incrementais que multiplicam diretamente as transformações.

## PW1 - B

Atribuir duas vezes o mesmo valor a **rotation.x** não acumulou a rotação, porque a segunda atribuição substituiu o valor anterior. Assim, a rotação permaneceu em 30°. Pelo contrário, chamar **rotateX()** duas vezes acumulou as rotações, produzindo uma rotação total de 60°. Este comportamento é semelhante ao WebGL/WebCGF, onde chamadas sucessivas de rotação multiplicam a transformação atual. Portanto, **rotateX()** é uma operação relativa, enquanto **rotation.x = ...** define um ângulo absoluto.

## PW1 - C

### 1 
Shininess only affects the specular component. Higher values ​​produce a sharper, smaller focal point. Lower values ​​produce a softer, broader point. Diffuse and specular do not depend on shininess so they stay the same.

### 2
Red Point: diffuse gradient and specular highlight are still the same but now red instead of white. The gradient still exists but in red. Red Ambient: The whole scene is more white, so the red now is pinkish, probably due to the white light that adds blue and green to the ambient.


### 3
After the light source was moved it was below the floor so it no longer receives specular or diffuse light, only showing the ambient component only for the ground floor. The walls are still lit but from below, so the gradient is inverted.

## PW1 - D

### 1

### 2

## PW1 - E
