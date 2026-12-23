import { PolarWebhookService } from '../src/polar/polar-webhook.service';

// 23/12/2026: o webhook da Polar passou a ser registrado sozinho. Cobre: nao configurada, criacao, ja registrado, reativacao e troca de webhook desconhecido.
const URL_OK = 'https://api.example.com/polar/webhook';
const BASIC = 'Basic abc';

function build(opts: { stored?: boolean; remote?: Array<{ id: string; url: string; active: boolean }>; configured?: boolean }) {
  const create = jest.fn().mockResolvedValue({});
  const prisma: any = { polarWebhookSubscription: { findFirst: jest.fn().mockResolvedValue(opts.stored ? { id: 's1' } : null), create } };
  const polar: any = {
    appCredentials: jest.fn(() => { if (opts.configured === false) throw new Error('nao configurada'); return { basic: BASIC, webhookUrl: URL_OK }; }),
    encryptSecret: jest.fn((v: string) => `enc(${v})`),
  };
  const calls: Array<{ url: string; method: string; body?: string; auth?: string }> = [];
  const fetchMock = jest.fn(async (url: string, init?: any) => {
    const method = init?.method ?? 'GET';
    calls.push({ url, method, body: init?.body, auth: init?.headers?.Authorization });
    if (method === 'GET') return { ok: true, status: 200, json: async () => ({ data: opts.remote ?? [] }) } as any;
    if (method === 'DELETE') return { ok: true, status: 204, json: async () => ({}) } as any;
    if (url.endsWith('/activate')) return { ok: true, status: 200, json: async () => ({}) } as any;
    return { ok: true, status: 201, json: async () => ({ data: { id: 'w9', events: ['EXERCISE'], url: URL_OK, signature_secret_key: 'segredo-novo' } }) } as any;
  });
  (global as any).fetch = fetchMock;
  return { service: new PolarWebhookService(prisma, polar, {} as any), calls, create, polar };
}

describe('PolarWebhookService.ensureRegistered', () => {
  const realFetch = (global as any).fetch;
  afterAll(() => { (global as any).fetch = realFetch; });

  it('Polar nao configurada neste ambiente: nao faz nada', async () => {
    const { service, calls } = build({ configured: false });
    expect(await service.ensureRegistered()).toBe('skipped');
    expect(calls).toHaveLength(0);
  });

  it('sem webhook em lugar nenhum: cria com Basic, guarda a chave CIFRADA lida de data.signature_secret_key', async () => {
    const { service, calls, create } = build({});
    expect(await service.ensureRegistered()).toBe('registered');
    const post = calls.find((c) => c.method === 'POST')!;
    expect(post.auth).toBe(BASIC);
    expect(JSON.parse(post.body!)).toEqual({ url: URL_OK, events: ['EXERCISE'] });
    expect(create).toHaveBeenCalledWith({ data: { url: URL_OK, polarWebhookId: 'w9', signatureSecretEncrypted: 'enc(segredo-novo)' } });
  });

  it('ja registrado e ativo: nao cria nada', async () => {
    const { service, calls, create } = build({ stored: true, remote: [{ id: 'w1', url: URL_OK, active: true }] });
    expect(await service.ensureRegistered()).toBe('already');
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0);
    expect(create).not.toHaveBeenCalled();
  });

  it('desativado pela Polar (7 dias de falha): reativa sem recriar', async () => {
    const { service, calls, create } = build({ stored: true, remote: [{ id: 'w1', url: URL_OK, active: false }] });
    expect(await service.ensureRegistered()).toBe('reactivated');
    expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/activate'))).toBe(true);
    expect(create).not.toHaveBeenCalled();
  });

  it('a Polar tem um webhook que nao conhecemos (sem a chave): remove e recria para obter a chave', async () => {
    const { service, calls, create } = build({ stored: false, remote: [{ id: 'velho', url: URL_OK, active: true }] });
    expect(await service.ensureRegistered()).toBe('registered');
    const order = calls.map((c) => c.method);
    expect(order).toEqual(['GET', 'DELETE', 'POST']);
    expect(calls[1].url).toContain('/v3/webhooks/velho');
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('resposta sem chave de assinatura: falha e NUNCA grava assinatura vazia', async () => {
    const { service, create } = build({});
    const base = (global as any).fetch as jest.Mock;
    (global as any).fetch = jest.fn(async (url: string, init?: any) => ((init?.method ?? 'GET') === 'POST' ? ({ ok: true, status: 201, json: async () => ({ data: { id: 'w2' } }) } as any) : base(url, init)));
    expect(await service.ensureRegistered()).toBe('failed');
    expect(create).not.toHaveBeenCalled();
  });

  it('duas execucoes ao mesmo tempo: a segunda e pulada', async () => {
    const { service } = build({});
    const [a, b] = await Promise.all([service.ensureRegistered(), service.ensureRegistered()]);
    expect([a, b].sort()).toEqual(['registered', 'skipped']);
  });
});

describe('PolarController.webhook — PING de criacao', () => {
  const { PolarController } = require('../src/polar/polar.controller');
  it('PING (sem chave ainda) responde ok sem verificar assinatura nem processar', async () => {
    const verifySignature = jest.fn().mockRejectedValue(new Error('nao deveria verificar'));
    const handleEvent = jest.fn();
    const controller = new PolarController({} as any, {} as any, { verifySignature, handleEvent } as any);
    await expect(controller.webhook({ rawBody: Buffer.from('{}'), body: { event: 'PING' } } as any, undefined, 'PING')).resolves.toEqual({ ok: true });
    expect(verifySignature).not.toHaveBeenCalled();
    expect(handleEvent).not.toHaveBeenCalled();
  });
  it('evento real continua exigindo assinatura valida', async () => {
    const verifySignature = jest.fn().mockRejectedValue(new Error('assinatura invalida'));
    const controller = new PolarController({} as any, {} as any, { verifySignature, handleEvent: jest.fn() } as any);
    await expect(controller.webhook({ rawBody: Buffer.from('{}'), body: { event: 'EXERCISE' } } as any, 'x', 'EXERCISE')).rejects.toThrow('assinatura invalida');
  });
});
