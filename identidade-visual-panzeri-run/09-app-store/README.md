# App Store — cabeçalho da página do Panzeri Run (15/12/2026)

- `cabecalho-app-store-3840x2160.png` e `cabecalho-app-store-1672x941.png` (16:9).
- Gerado por `gerar_cabecalho.py` com o ARQUIVO OFICIAL da logo (`../00-logo-oficial/panzeri-run-logo-oficial.webp`), verde único `#B1F700` e fundo `#06122B`.
- Frase: "Sua melhor preparação é aqui." (não promete evolução linear).
- A primeira versão enviada por Elton usava um verde mais amarelado (`#DEFD08`) e a logo parecia redesenhada; foi refeita.
- Medidas exigidas pela Apple para o cabeçalho: conferir no link "Veja as práticas recomendadas" da tela da versão no App Store Connect e ajustar `gerar(W, H, ...)` se não for 16:9.

## Resultado de busca (15/12/2026)
- `resultado-busca-3072x2048.png` (3:2), gerado por `gerar_resultado_busca.py`.
- Tela do celular = CAPTURA REAL do Panzeri Run (`tela-treinos-recortada.png`), recortada abaixo do cabeçalho do app: foto, nome e e-mail do aluno ficam de fora. A captura original era da conta pessoal de Elton; não guardar o original no repositório.
- Para trocar por uma tela da conta de revisão da Apple (dados sintéticos), basta substituir `tela-treinos-recortada.png` e rodar o script.
- Medida exigida pela Apple para o resultado de busca: conferir na aba "Resultados da busca" da versão no App Store Connect.

## Celular 3D (15/12/2026)
- O celular da arte de resultado de busca agora é renderizado em 3D (`mockup3d/`, three.js): estrutura em titânio, botões laterais, linhas de antena, USB-C e alto-falantes, perspectiva 3/4 e inclinação diagonal, conforme a diretriz de Elton.
- A tela é a CAPTURA REAL como textura (sem redesenhar a interface); o topo/rodapé do aparelho (ilha dinâmica e indicador de início) são do hardware, não do app.
- Resultado intermediário: `celular-3d.png` (fundo transparente). Passo a passo em `mockup3d/LEIA-ME.md`.

## Tela completa (15/12/2026)
- Por decisão de Elton, o celular 3D usa a captura COMPLETA (com o cabeçalho do app: logo, nome, e-mail e foto da conta pessoal dele), guardada em `mockup3d/tela.png`.
- Atenção: a imagem publicada na App Store mostra esses dados pessoais. Para uma versão sem dados pessoais, trocar `mockup3d/tela.png` por uma captura da conta de revisão da Apple (`revisao-apple-ativa`).

## Medida aceita pela Apple (15/12/2026)
- O cabeçalho rejeitou 3840x2160. Medidas aceitas, segundo a tela: 5244 × 2950 px e 3840 × 1646 px. Usar `cabecalho-app-store-5244x2950.png` (16:9).
