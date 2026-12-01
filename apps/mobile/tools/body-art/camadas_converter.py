"""Converte o pacote de camadas do mapa muscular (feito por Elton/Codex, 01/12/2026) para WebP e gera muscleMapAssets.ts.
Uso: python -I camadas_converter.py <pasta panzeri-muscle-maps extraida> <pasta apps/mobile>
Corpos: 320 x 805 (sem reduzir). Corredores: 950 x 1075 reduzidos para 760 de largura. So' converte; nao altera o desenho."""
import os, sys
from PIL import Image

src, mobile = sys.argv[1], sys.argv[2]
dst = os.path.join(mobile, 'assets', 'muscle-maps')
entries = []
for sex in ('male', 'female'):
    for view in ('front', 'back', 'running'):
        d = os.path.join(src, sex, view)
        for name in sorted(os.listdir(d)):
            if not name.endswith('.png'):
                continue
            im = Image.open(os.path.join(d, name)).convert('RGBA')
            if view == 'running':
                im = im.resize((760, round(im.height * 760 / im.width)), Image.LANCZOS)
            out_dir = os.path.join(dst, sex, view)
            os.makedirs(out_dir, exist_ok=True)
            im.save(os.path.join(out_dir, name[:-4] + '.webp'), 'WEBP', quality=88, method=6, alpha_quality=95)
            entries.append((sex, view, name[:-4]))
lines = [
    "// GERADO por tools/body-art/camadas_converter.py (01/12/2026) a partir do pacote de camadas de Elton. NAO editar a mao.",
    "// require() precisa ser estatico no React Native: por isso a lista inteira fica aqui.",
    "import type { ImageSourcePropType } from 'react-native';",
    "export type LayerSex = 'male' | 'female';",
    "export type LayerView = 'front' | 'back' | 'running';",
    "export const MUSCLE_LAYER_ASSETS: Record<LayerSex, Record<LayerView, Record<string, ImageSourcePropType>>> = {",
]
for sex in ('male', 'female'):
    lines.append(f"  {sex}: {{")
    for view in ('front', 'back', 'running'):
        lines.append(f"    {view}: {{")
        for s, v, n in entries:
            if s == sex and v == view:
                lines.append(f"      {n}: require('../../assets/muscle-maps/{sex}/{view}/{n}.webp'),")
        lines.append("    },")
    lines.append("  },")
lines.append("};")
open(os.path.join(mobile, 'src', 'run', 'muscleMapAssets.ts'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print(len(entries), 'arquivos')
