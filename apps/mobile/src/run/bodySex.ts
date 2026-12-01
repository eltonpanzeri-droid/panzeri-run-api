import React from 'react';

// Versao da figura (musculacao e corredor) por sexo (01/12/2026, ordem de Elton: uma versao para os homens e outra para as mulheres, em todos os cartoes que tem figura).
// O sexo e' o que a propria pessoa informou na entrevista (`sex`: "Feminino" / "Masculino" / "prefiro nao informar"). Quem nao informou recebe a versao masculina, que e' a unica que existe hoje para esse caso.
export type BodySex = 'male' | 'female';
export const bodySexOf = (sex?: string | null): BodySex => (typeof sex === 'string' && sex.trim().toLowerCase() === 'feminino' ? 'female' : 'male');
// Contexto lido pelos cartoes de compartilhar: o aplicativo coloca o sexo da pessoa logada aqui, uma vez, no topo.
export const BodySexContext = React.createContext<BodySex>('male');
