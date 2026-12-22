import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../src/prisma/prisma.service';
import { PhysicalTestNoticesModule } from '../src/physiology/physical-test-notices.module';
import { PhysicalTestNoticesService } from '../src/physiology/physical-test-notices.service';
import { PhysiologyService } from '../src/physiology/physiology.service';
import { BillingModule } from '../src/billing/billing.module';

describe('Avisos dos testes fisicos (smoke de DI)', () => {
  it('o Billing sozinho resolve (base do modulo novo)', async () => {
    const ref = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true }), BillingModule] }).overrideProvider(PrismaService).useValue({}).compile();
    expect(ref).toBeDefined();
  }, 60000);
  it('o modulo dos avisos resolve e recebe o MESMO PhysiologyService que registra os testes', async () => {
    const ref = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true }), PhysicalTestNoticesModule] }).overrideProvider(PrismaService).useValue({}).compile();
    const svc = ref.get(PhysicalTestNoticesService);
    expect(svc).toBeDefined();
    expect((svc as unknown as { physiology: unknown }).physiology).toBe(ref.get(PhysiologyService, { strict: false }));
  }, 60000);
});
