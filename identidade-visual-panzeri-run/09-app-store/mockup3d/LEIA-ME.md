# Celular 3D (three.js)
Renderiza o celular com estrutura metálica e a captura real (`tela.png`) como textura da tela.
1. `npm install three@0.170.0` nesta pasta.
2. `python -I server.py` (serve em http://127.0.0.1:8765 e grava o PNG enviado pela página).
3. Abrir http://127.0.0.1:8765/index.html: a página renderiza e grava `phone.png` na mesma pasta.
4. Copiar `phone.png` para `../celular-3d.png` e rodar `python -I ../gerar_resultado_busca.py`.
Ângulos: parâmetros `ry`, `rx`, `rz` na URL (radianos).
