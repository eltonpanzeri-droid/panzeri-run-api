import { scrollBarGeometry } from '../../mobile/src/scrollBarGeometry';

describe('barra de rolagem do menu', () => {
  it('nao aparece quando tudo cabe ou antes de medir', () => {
    expect(scrollBarGeometry(600, 500, 0)).toBeNull();
    expect(scrollBarGeometry(600, 600, 0)).toBeNull();
    expect(scrollBarGeometry(0, 900, 0)).toBeNull();
  });
  it('aparece com conteudo maior, proporcional, do topo ao fim', () => {
    expect(scrollBarGeometry(600, 1200, 0)).toEqual({ height: 300, top: 0 });
    expect(scrollBarGeometry(600, 1200, 300)).toEqual({ height: 300, top: 150 });
    expect(scrollBarGeometry(600, 1200, 600)).toEqual({ height: 300, top: 300 });
  });
  it('efeito elastico nao tira a barra da tela e o cursor tem tamanho minimo', () => {
    expect(scrollBarGeometry(600, 1200, -80)?.top).toBe(0);
    expect(scrollBarGeometry(600, 1200, 900)?.top).toBe(300);
    expect(scrollBarGeometry(100, 100000, 0)?.height).toBe(36);
  });
});
