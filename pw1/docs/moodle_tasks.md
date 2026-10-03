# Moodle Task

---



## PW1 - A

Não observei diferenças visuais ao alterar a ordem das linhas que atribuem **position**, **rotation** e **scale**. Estas linhas apenas alteram propriedades do objeto antes da renderização. O Three.js constrói posteriormente a matriz do objeto usando uma ordem de composição definida. Contudo, a ordem pode fazer diferença quando usamos operações incrementais que multiplicam diretamente as transformações.

## PW1 - B

Atribuir duas vezes o mesmo valor a **rotation.x** não acumulou a rotação, porque a segunda atribuição substituiu o valor anterior. Assim, a rotação permaneceu em 30°. Pelo contrário, chamar **rotateX()** duas vezes acumulou as rotações, produzindo uma rotação total de 60°. Este comportamento é semelhante ao WebGL/WebCGF, onde chamadas sucessivas de rotação multiplicam a transformação atual. Portanto, **rotateX()** é uma operação relativa, enquanto **rotation.x = ...** define um ângulo absoluto.

## PW1 - C

## PW1 - D

## PW1 - E
