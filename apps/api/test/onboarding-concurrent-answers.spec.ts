import { MeService } from '../src/me/me.service';

// 12/12/2026 — aluno Dante no CEP: rua, bairro, cidade e estado sao gravados ao mesmo tempo. Cada gravacao le o
// conjunto de respostas, soma a sua e regrava tudo: sem fila, uma apagava a outra.
describe('respostas da entrevista gravadas ao mesmo tempo', () => {
  it('nao perde nenhuma', async () => {
    let row: { answers: Record<string, unknown> } | null = null;
    const wait = () => new Promise((resolve) => setTimeout(resolve, 5));
    const prisma = {
      onboardingInterview: {
        findUnique: async () => { const copy = row ? JSON.parse(JSON.stringify(row)) : null; await wait(); return copy; },
        upsert: async ({ create, update }: any) => { await wait(); row = { answers: JSON.parse(JSON.stringify((row ? update : create).answers)) }; return row; },
      },
      user: { update: async () => ({}) },
    };
    const service = new MeService(prisma as never, {} as never, {} as never, {} as never, {} as never);
    const keys = ['personal_address_street', 'personal_address_neighborhood', 'personal_address_city', 'personal_address_state'];
    await Promise.all(keys.map((key) => service.saveOnboardingAnswer('u1', { key, value: 'x', currentStep: 3 })));
    expect(Object.keys(row!.answers).sort()).toEqual([...keys].sort());
  });
});
