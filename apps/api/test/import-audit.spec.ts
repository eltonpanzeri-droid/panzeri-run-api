import { buildImportAudit, ImportAuditRow } from '../src/coach/import-audit';

const row = (over: Partial<ImportAuditRow>): ImportAuditRow => ({ id: 'a', startedAt: new Date('2025-03-10T10:00:00Z'), sport: 'corrida', distanceMeters: 10000, executionClassification: 'alternative', exclusionMode: null, physicalIdentityStatus: 'unique', ...over });

describe('buildImportAudit (conferencia dos treinos importados por arquivo)', () => {
  it('conta classificados, sem classificacao e km de corrida por ano', () => {
    const audit = buildImportAudit([
      row({ id: '1' }),
      row({ id: '2', executionClassification: 'corresponding', distanceMeters: 5000 }),
      row({ id: '3', executionClassification: null }),
      row({ id: '4', sport: 'forca', distanceMeters: null }),
      row({ id: '5', startedAt: new Date('2024-01-02T10:00:00Z'), executionClassification: null, exclusionMode: 'deleted' }),
      row({ id: '6', executionClassification: null, physicalIdentityStatus: 'ambiguous' }),
    ]);
    expect(audit.total).toBe(6);
    expect(audit.byClassification).toEqual({ corresponding: 1, alternative: 2, ambiguous: 0, semClassificacao: 3 });
    expect(audit.excluidas).toBe(1);
    expect(audit.identidadeAmbigua).toBe(1);
    expect(audit.semDistancia).toBe(1);
    expect(audit.porAno).toEqual([{ ano: 2025, total: 5, semClassificacao: 2, kmCorrida: 15 }, { ano: 2024, total: 1, semClassificacao: 1, kmCorrida: 0 }]);
    expect(audit.semClassificacao.map((r) => [r.id, r.motivo])).toEqual([
      ['3', 'ainda nao classificada'], ['6', 'possivel duplicidade (identidade fisica ambigua)'], ['5', 'excluida pelo aluno ou pelo treinador'],
    ]);
  });

  it('limita a lista a 100 e informa quantas ficaram de fora', () => {
    const audit = buildImportAudit(Array.from({ length: 130 }, (_, i) => row({ id: String(i), executionClassification: null })));
    expect(audit.semClassificacao).toHaveLength(100);
    expect(audit.semClassificacaoOmitidas).toBe(30);
  });

  it('sem treinos importados devolve tudo zerado', () => {
    const audit = buildImportAudit([]);
    expect(audit.total).toBe(0);
    expect(audit.porAno).toEqual([]);
  });
});
