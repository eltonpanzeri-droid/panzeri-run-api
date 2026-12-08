import { BadRequestException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { isStaffRole, resolveEffectiveRole } from '../common/staff-roles';
import { LEGAL_VERSION } from '../legal/legal-content';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { readRoutineState } from '../common/routine-state';
import { LoginDto } from './dto/login.dto';
import { AcquisitionAttributionDto, RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { MetaCapiService } from '../meta/meta-capi.service';
import { Logger as NestLogger } from '@nestjs/common';
import { isIosAppOrigin } from './client-origin';
import { EmailService } from '../messaging/email.service';
import { ResetPasswordWithCodeDto } from './dto/reset-password-code.dto';
import { TelegramService, formatStudentCode } from '../billing/telegram.service';
import { isValidCpf, normalizeBrPhone, onlyDigits } from '../common/short-signup';
import { LATEST_TEST_ORDER } from '../fitness-tests/performance-calculations';

const RESET_CODE_TTL_MS = 15 * 60 * 1000;
const RESET_CODE_MAX_ATTEMPTS = 5;
const RESET_CODE_MAX_PER_HOUR = 3;
const RESET_CODE_NEUTRAL_MESSAGE = 'Se este e-mail estiver cadastrado, enviamos um codigo de 6 digitos. Ele vale por 15 minutos.';

function hasAnyAttributionField(a: AcquisitionAttributionDto): boolean {
  return !!(a.source || a.medium || a.campaign || a.content || a.term || a.referrer || a.fbclid || a.gclid || a.sessionId || a._fbp || a._fbc);
}

@Injectable()
export class AuthService {
  private readonly logger = new NestLogger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly metaCapi: MetaCapiService,
    @Optional() private readonly emailService?: EmailService,
    @Optional() private readonly telegram?: TelegramService,
  ) {}

  async register(dto: RegisterDto, clientIp?: string, userAgent?: string, clientPlatform?: string | string[]) {
    if (!dto.acceptedTerms) {
      throw new BadRequestException('Aceite de termos e LGPD e obrigatorio.');
    }
    if (!dto.acceptedExerciseResponsibility) {
      throw new BadRequestException('A declaracao de aptidao e responsabilidade e obrigatoria.');
    }

    const email = dto.email.trim().toLowerCase();
    const canonicalEmail = canonicalizeEmail(email);
    const existingUsers = await this.prisma.user.findMany({ select: { email: true } });
    if (existingUsers.some((existingUser) => canonicalizeEmail(existingUser.email) === canonicalEmail)) {
      throw new BadRequestException('E-mail ja cadastrado.');
    }

    // 13/11/2026 — cadastro curto: telefone + CPF juntos (ou nenhum dos dois, fluxo antigo dos aplicativos ja publicados).
    const hasShort = dto.cpf !== undefined || dto.phone !== undefined;
    let shortCpf: string | null = null;
    let shortPhone: string | null = null;
    if (hasShort) {
      if (!isValidCpf(dto.cpf)) throw new BadRequestException('CPF invalido. Confira os 11 numeros.');
      shortPhone = normalizeBrPhone(dto.phone);
      if (!shortPhone) throw new BadRequestException('Telefone invalido. Informe o WhatsApp com DDD.');
      shortCpf = onlyDigits(dto.cpf);
      if (await this.prisma.user.findFirst({ where: { cpf: shortCpf }, select: { id: true } })) {
        throw new BadRequestException('Este CPF ja esta cadastrado. Entre na sua conta ou use "Esqueci minha senha".');
      }
    }
    const trimmedName = dto.name.trim();

    const passwordHash = await bcrypt.hash(dto.password, 12);
    let user;
    try {
      user = await this.prisma.user.create({
        data: {
          email,
          name: trimmedName,
          passwordHash,
          // Cadastro curto: grava CPF/telefone e ja cria a entrevista com essas respostas e o marco de "cadastro inicial concluido" (mesmo campo que o funil, o painel e o roteamento ja leem:
          // quickIntakeCompletedAt). A aluna segue direto para o pagamento; a entrevista completa pula o que ja foi respondido aqui. Tudo na mesma gravacao (atomico).
          ...(shortCpf && shortPhone ? {
            cpf: shortCpf,
            phone: shortPhone,
            onboardingInterview: { create: { answers: { personal_name: trimmedName, personal_phone: shortPhone, personal_cpf: shortCpf }, currentStep: 0, quickIntakeCompletedAt: new Date() } },
          } : {}),
          acceptedTermsAt: new Date(),
          acceptedPrivacyAt: new Date(),
          // Versao dos documentos exibidos no momento do aceite (usuarios antigos ficam com null).
          acceptedTermsVersion: LEGAL_VERSION,
          acceptedPrivacyVersion: LEGAL_VERSION,
          acceptedExerciseResponsibilityAt: new Date(),
          // Atribuição de aquisição — somente quando o cliente envia pelo menos um campo preenchido.
          // Null quando o aluno chega diretamente (sem UTM/referrer). Nunca inventar origem.
          acquisitionAttribution: dto.attribution && hasAnyAttributionField(dto.attribution)
            ? (dto.attribution as unknown as Prisma.InputJsonValue)
            : undefined,
        },
        select: this.publicUserSelect(),
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? (error.meta?.target as string[]).join(',') : String(error.meta?.target ?? '');
        if (target.includes('cpf')) throw new BadRequestException('Este CPF ja esta cadastrado. Entre na sua conta ou use "Esqueci minha senha".');
        throw new BadRequestException('E-mail ja cadastrado.');
      }
      throw error;
    }

    // Aviso ao treinador (melhor esforco): so' no cadastro curto; o fluxo antigo avisa ao concluir as 5 perguntas.
    if (shortCpf && this.telegram) {
      void this.telegram.notifyCoach(`📝 Aluno fez o cadastro, aguardando pagamento\n\nAluno: ${trimmedName} (Cod. ${formatStudentCode(null)})\nE-mail: ${email}`).catch(() => undefined);
    }

    const registrationEventId = `reg_${user.id}`;
    // Primeira versao na App Store sem rastreamento publicitario: cadastro vindo do app iPhone NAO e' enviado a Meta (site e Android seguem iguais).
    if (isIosAppOrigin(userAgent, clientPlatform)) {
      this.logger.log('Meta CAPI ignorado: cadastro originado do aplicativo iPhone.');
    } else this.metaCapi.sendEvent({
      eventName: 'CompleteRegistration',
      eventId: registrationEventId,
      userData: {
        em: user.email,
        _fbp: dto.attribution?._fbp,
        _fbc: dto.attribution?._fbc,
        clientIpAddress: clientIp,
        clientUserAgent: userAgent,
      },
      eventSourceUrl: 'https://panzerirun.eltonpanzeripersonal.com.br',
    });

    return {
      user,
      tokens: await this.signTokens(user.id, user.email, user.role),
      registrationEventId,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user || user.accountStatus === 'deleted') {
      throw new UnauthorizedException('Credenciais invalidas.');
    }

    const role = this.effectiveRole(user.email, user.role);

    // accountStatus (pausado/vencido/arquivado) e um conceito de matricula/cobranca de ALUNO —
    // nunca deveria poder trancar o proprio treinador para fora do painel dele. Isso ja
    // aconteceu uma vez e o treinador ficou sem nenhum jeito de se autocorrigir (nao da pra
    // editar o proprio status sem antes conseguir entrar no painel). Para o coach, esse campo
    // simplesmente nao se aplica.
    // admin tem a mesma isencao do coach: status de matricula/cobranca nunca tranca a equipe para fora.
    if (!isStaffRole(role) && user.accountStatus !== 'active') {
      throw new UnauthorizedException('Conta sem acesso ativo.');
    }

    const validPassword = await bcrypt.compare(dto.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedException('Credenciais invalidas.');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role,
      },
      tokens: await this.signTokens(user.id, user.email, role),
    };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        ...this.publicUserSelect(),
        healthProfile: true,
        preferences: true,
        availability: {
          orderBy: { weekday: 'asc' },
        },
        tests: {
          where: { testType: '3km' },
          orderBy: LATEST_TEST_ORDER,
          take: 1,
        },
      },
    });
    // (26/10/2026) Estado da rotina (cadastrada?, revisao, pausa): o app decide se pede o formulario da rotina por AQUI, nunca por "existe algum dia ativo".
    const routine = await readRoutineState(this.prisma, userId);
    return { ...user, routine: { configured: routine.configured, revision: routine.revision, allRest: routine.allRest } };
  }

  async startPasswordReset(email: string) {
    const cleanEmail = (email ?? '').trim().toLowerCase();
    if (!cleanEmail) {
      throw new BadRequestException('Informe o e-mail.');
    }

    const user = await this.prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, email: true },
    });

    // 30/10/2026: a resposta e' SEMPRE a mesma (nunca revela se o e-mail existe e NUNCA devolve segredo): o codigo de 6 digitos so' existe no e-mail da pessoa.
    // (Ate 30/10 a API devolvia o token ao app: qualquer pessoa que soubesse o e-mail de um aluno conseguia trocar a senha dele.)
    const neutral = { email: cleanEmail, message: RESET_CODE_NEUTRAL_MESSAGE };
    if (!user) return neutral;
    const account = await this.prisma.user.findUnique({ where: { id: user.id }, select: { accountStatus: true } });
    if (!account || account.accountStatus === 'deleted') return neutral;

    // Limite por conta (alem do limite por IP): evita encher a caixa de e-mail de alguem e gastar o envio.
    const sentLastHour = await this.prisma.passwordResetCode.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } } });
    if (sentLastHour >= RESET_CODE_MAX_PER_HOUR) return neutral;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const now = new Date();
    // Um codigo valido por vez: o pedido novo invalida os anteriores.
    await this.prisma.passwordResetCode.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: now } });
    await this.prisma.passwordResetCode.create({
      data: { userId: user.id, codeHash: resetCodeHash(user.id, code), expiresAt: new Date(now.getTime() + RESET_CODE_TTL_MS) },
    });
    // Sem aguardar o envio: o tempo de resposta nao pode diferenciar e-mail cadastrado de nao cadastrado.
    void this.deliverEmail(user.email, 'Seu codigo de recuperacao de senha - Panzeri Run', `Seu codigo para criar uma nova senha no Panzeri Run: ${code}\n\nEle vale por 15 minutos e so pode ser usado uma vez.\n\nSe voce nao pediu isso, ignore este e-mail: sua senha continua a mesma.`);
    return neutral;
  }

  async resetPasswordWithCode(dto: ResetPasswordWithCodeDto) {
    const invalid = () => new BadRequestException('Codigo invalido ou expirado. Peca um novo codigo.');
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.trim().toLowerCase() }, select: { id: true, email: true, accountStatus: true } });
    if (!user || user.accountStatus === 'deleted') throw invalid();

    const record = await this.prisma.passwordResetCode.findFirst({ where: { userId: user.id, usedAt: null }, orderBy: { createdAt: 'desc' } });
    if (!record || record.expiresAt.getTime() < Date.now() || record.attempts >= RESET_CODE_MAX_ATTEMPTS) throw invalid();

    if (record.codeHash !== resetCodeHash(user.id, dto.code)) {
      await this.prisma.passwordResetCode.update({ where: { id: record.id }, data: { attempts: { increment: 1 } } });
      throw invalid();
    }

    // Uso unico mesmo com dois envios simultaneos: so' quem marcar o codigo como usado (usedAt ainda nulo) troca a senha.
    const claimed = await this.prisma.passwordResetCode.updateMany({ where: { id: record.id, usedAt: null }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw invalid();

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash, refreshTokenHash: null } });
    void this.deliverEmail(user.email, 'Sua senha foi alterada - Panzeri Run', 'A senha da sua conta no Panzeri Run acabou de ser alterada. Se nao foi voce, responda a este e-mail ou fale com o treinador agora.');
    return { message: 'Senha atualizada.' };
  }

  private async deliverEmail(to: string, subject: string, text: string): Promise<void> {
    try {
      const result = await this.emailService?.send(to, subject, text);
      if (!result?.ok) this.logger.warn(`E-mail de recuperacao de senha nao enviado: ${result?.error ?? 'servico de e-mail ausente'}`);
    } catch (error) {
      this.logger.warn(`E-mail de recuperacao de senha falhou: ${(error as Error).message}`);
    }
  }

  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(dto.token) },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('Link de recuperacao invalido ou expirado.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, accountStatus: 'active', refreshTokenHash: null },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return { message: 'Senha atualizada.' };
  }

  // 18/08: "link magico" usado nos e-mails de aquecimento de prospecto ("Continuar de onde
  // parei"). Gerado sob demanda por quem envia o e-mail (ProspectNurtureService) — nunca
  // reaproveitado entre envios, cada e-mail leva o SEU proprio token. So o token bruto e' devolvido
  // aqui (pra ir no link); o banco guarda so o hash, igual PasswordResetToken. Validade generosa
  // (14 dias) porque o e-mail pode ser lido varios dias depois de chegar, mas o token continua de
  // uso unico — clicar e' que "gasta" ele, nao o tempo de leitura.
  async createLoginLink(userId: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    await this.prisma.loginLinkToken.create({
      data: {
        userId,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14),
      },
    });
    return token;
  }

  // Troca o token do link magico por uma sessao de verdade (mesmo par de tokens que o login
  // normal emite). Proposital: NAO fazer essa troca automaticamente so por causa de um GET na URL
  // — scanners de link de seguranca de e-mail corporativo/Gmail costumam pre-visitar (prefetch)
  // qualquer link antes do usuario clicar de verdade, o que "gastaria" um token de uso unico sem
  // ninguem ter clicado. Por isso o app so chama isso via POST, depois de carregar a pagina (ver
  // App.tsx) — bots de preview normalmente nao executam JS pra disparar esse POST.
  async exchangeLoginLink(rawToken: string) {
    const record = await this.prisma.loginLinkToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Link invalido ou expirado.');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: record.userId } });
    const role = this.effectiveRole(user.email, user.role);

    await this.prisma.loginLinkToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });

    return {
      user: { id: user.id, email: user.email, name: user.name, role },
      tokens: await this.signTokens(user.id, user.email, role),
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; email: string; role: string }>(refreshToken, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET') ?? 'dev-refresh-secret',
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        select: { email: true, role: true, accountStatus: true, refreshTokenHash: true },
      });
      // Papel recalculado com a configuracao ATUAL de ADMIN_EMAILS/COACH_EMAILS (nao o do token anterior).
      // Mesma regra do login: equipe (coach/admin) renova independentemente de accountStatus; aluno inativo nao.
      const role = user && user.accountStatus !== 'deleted' ? this.effectiveRole(user.email, user.role) : null;
      if (!user || !role || (!isStaffRole(role) && user.accountStatus !== 'active') || user.refreshTokenHash !== hashToken(refreshToken)) {
        throw new UnauthorizedException('Refresh token invalido.');
      }

      return {
        tokens: await this.signTokens(payload.sub, user.email, role),
      };
    } catch {
      throw new UnauthorizedException('Refresh token invalido.');
    }
  }

  private async signTokens(userId: string, email: string, role: string) {
    const payload = { sub: userId, email, role };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(payload, {
        secret: this.config.get<string>('JWT_ACCESS_SECRET') ?? 'dev-access-secret',
        expiresIn: '12h',
      }),
      this.jwt.signAsync(payload, {
        secret: this.config.get<string>('JWT_REFRESH_SECRET') ?? 'dev-refresh-secret',
        expiresIn: '30d',
      }),
    ]);

    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: hashToken(refreshToken) },
    });

    return { accessToken, refreshToken };
  }

  private publicUserSelect() {
    return {
      id: true,
      email: true,
      name: true,
      role: true,
      accountStatus: true,
      // 18/08 (Bloco 2 de onboarding): o app precisa saber se o aluno ja pagou pra decidir se
      // mostra as 5 perguntas rapidas (pre-pagamento) ou a entrevista completa (pos-pagamento) —
      // sem esse campo, alunas que ja pagaram mas ainda estavam no meio da entrevista antiga
      // (antes dessa mudanca) seriam mandadas de volta pras perguntas rapidas por engano.
      subscriptionStatus: true,
      birthDate: true,
      sex: true,
      heightCm: true,
      weightKg: true,
      address: true,
      phone: true,
      acceptedExerciseResponsibilityAt: true,
      lastRoutineChangeAt: true,
      createdAt: true,
      updatedAt: true,
    };
  }

  private publicAppUrl() {
    return this.config.get<string>('APP_PUBLIC_URL') ?? 'https://agenteselton-panzeri-run-api.hbljgk.easypanel.host';
  }

  private effectiveRole(email: string, role: string) {
    return resolveEffectiveRole(email, role, this.config.get<string>('ADMIN_EMAILS'), this.config.get<string>('COACH_EMAILS'));
  }
}

function resetCodeHash(userId: string, code: string) {
  return createHash('sha256').update(`${userId}:${code}`).digest('hex');
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function canonicalizeEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) {
    return email;
  }
  // Gmail ignora pontos no usuario e tudo depois de "+", entao
  // "fulano.x+aluno@gmail.com" cai na mesma caixa de "fulanox@gmail.com".
  // Sem essa normalizacao, a mesma pessoa cria "varias contas" so brincando
  // com esses aliases.
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const canonicalLocal = local.replace(/\./g, '').split('+')[0];
    return `${canonicalLocal}@gmail.com`;
  }
  return email;
}

