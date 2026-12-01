import json
sp = r'C:\Users\elton\AppData\Local\Temp\claude\872596ad9258ae7f\dedd0104-a70c-42db-b6bc-20ff56a148cb\scratchpad'
out = r'C:\Users\elton\OneDrive\Documentos\GitHub\panzeri-run-api\apps\mobile\src\run\bodyArtFemale.ts'
data = json.load(open(sp + r'\bf_trace.json'))

def q(s):
    return "'" + s.replace("'", "\\'") + "'"

lines = []
lines.append("// GERADO (01/12/2026) pela vetorizacao da ilustracao de referencia do mapa muscular, criada por Elton para o Panzeri Run (apps/mobile/tools/body-art/). NAO editar a mao: refazer pelo script.")
lines.append("// Contorno do corpo e regioes musculares em curvas de Bezier cubicas, no mesmo espaco de coordenadas de bodyMap.ts (figura de 200 x 524, centro em x=100). 'd' = lado direito da vista, 'e' = lado esquerdo.")
lines.append("export type TracedRegion = { id: string; label: string; group: string; d: string | null; e: string | null };")
lines.append("export type TracedView = { outline: string; regions: TracedRegion[] };")
lines.append("export const BODY_ART_FEMALE: { front: TracedView; back: TracedView } = {")
for view in ('front', 'back'):
    v = data[view]
    lines.append("  %s: {" % view)
    lines.append("    outline: %s," % q(v['outline']))
    lines.append("    regions: [")
    for r in v['regions']:
        lines.append("      { id: %s, label: %s, group: %s, d: %s, e: %s }," % (q(r['id']), q(r['label']), q(r['group']), q(r['d']) if r['d'] else 'null', q(r['e']) if r['e'] else 'null'))
    lines.append("    ],")
    lines.append("  },")
lines.append("};")
open(out, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('ok', sum(len(l) for l in lines))
