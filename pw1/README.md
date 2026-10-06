a

# SGI 2025/2026 - PW1

## Group: T06G06

| Name               | Number    | E-Mail            |
| ------------------ | --------- | ----------------- |
| Guilherme Oliveira | 202304717 | up202304717@up.pt |
| Luís Martins      | 202304025 | up202304025@up.pt |
| Gonçalo Martins   | 202306967 | up202306967@up.pt |

---

## Project information

- A 3D room built with Three.js, featuring a wooden table and a lamp composed of basic geometries.
- Textured floor and walls, a framed landscape, a clock, a decorative tapestry, and partial sphere, cylinder, and cone objects.
- Ambient, point, directional, and spot lighting, with interactive controls for the spotlight, materials, textures, and object transforms.
- Perspective and orthographic cameras (left, right, top, front, and back views), with orbit controls.
- Scene: [open the 3D room](index.html).

## Screenshots

### Final 1

![Final 1](screenshot/final_1.png)

### Final 2

![Final 2](screenshot/final_2.png)

### 2.1

![2.1](screenshot/2.1.png)

### 2.2

![2.2](screenshot/2.2.png)

### 4.1

![4.1](screenshot/4.1.png)

### 4.2

![4.2](screenshot/4.2.png)

### 4.3

![4.3](screenshot/4.3.png)

### 4.4

![4.4](screenshot/4.4.png)

### 4.5

![4.5](screenshot/4.5.png)

### 4.6

![4.6](screenshot/4.6.png)

### 5.1

![5.1](screenshot/5.1.png)

### 5.2

![5.2](screenshot/5.2.png)

---

## AI Usage Declaration

| Onde foi usada                                      | Finalidade                                                                                     | Ferramenta | Categoria (secção A) |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------- | ---------------------- |
| `pw1/README.md` — Screenshots                    | Organização das imagens e das legendas de acordo com os nomes dos ficheiros                  | ChatGPT    | 🟩 Formatação        |
| `pw1/README.md` — AI Usage Declaration           | Estrutura e formatação desta declaração                                                    | ChatGPT    | 🟩 Formatação        |
| `pw1/docs/moodle_tasks.md` — PW1-A e PW1-B       | Correção linguística e tradução para inglês de respostas existentes                      | ChatGPT    | 🟩 Apoio linguístico  |
| `pw1/MyTable.js` — posições das pernas         | Como realizar o cálculo de`legInset`, `legX` e `legZ` para o posicionamento das pernas | Codex      | 🟩 Atividade formativa |
| `pw1/MyTable.js` e `pw1/MyLamp.js` — materiais | Discussão de cores, reflexos e materiais para os objetos da cena                              | Codex      | 🟩 Brainstorming       |
| `pw1/MyContents.js` — luzes em `init()`        | Discussão da posição e da cor da luz pontual junto ao candeeiro                             | Codex      | 🟩 Brainstorming       |
| `pw1/MyContents.js` — wrapping de texturas     | Pesquisa na documentação do Three.js sobre `RepeatWrapping`, `MirroredRepeatWrapping`, `ClampToEdgeWrapping` e `repeat` | Claude     | 🟩 Assistência na pesquisa |
| `pw1/MyContents.js` — `updateWindowWrapMode()` | Identificação do motivo pelo qual a mudança de `wrapS`/`wrapT` não era visível em tempo real (falta de `needsUpdate`) | Claude     | 🟩 Debugging assistido |
| `pw1/MyContents.js` — `updateWindowRotation()` | Identificação do problema da janela ficar descentrada após rodar a textura (ajuste do `offset`) | Claude     | 🟩 Debugging assistido |
| `pw1/MyContents.js` — decorações e geometrias parciais | Ideias de materiais para o relógio com aro de madeira, a gema, e a esfera, cilindro e cone parciais (ouro, madeira, cerâmica) | Claude     | 🟩 Brainstorming       |
| `pw1/MyLamp.js` e `pw1/MyTable.js` — materiais | Ideias para o latão do candeeiro, a lâmpada emissiva, o abajur em tecido e as pernas especulares da mesa | Claude     | 🟩 Brainstorming       |
| `pw1/docs/moodle_tasks.md` — PW1-E               | Correção linguística da resposta sobre o wrap mode e `needsUpdate`                           | Claude     | 🟩 Apoio linguístico  |
