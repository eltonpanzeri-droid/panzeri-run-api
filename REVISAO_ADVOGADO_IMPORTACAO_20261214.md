# Para o advogado: importação de histórico de treinos

Preparado em 14/12/2026. O texto abaixo foi redigido por uma IA (Claude) e **não teve revisão jurídica**. Precisamos dela antes de enviar a função às lojas.

## O que a função faz
O aluno envia arquivos de treinos antigos (FIT, GPX, TCX, ZIP, ou a exportação do Strava com a planilha). O Panzeri Run não se conecta ao serviço de origem. O ZIP é aberto no aparelho do aluno; seguem ao servidor os arquivos de treino e a planilha.

## O que guardamos
- Dados do treino (data, duração, distância, ritmo, frequência cardíaca, cadência, potência, calorias).
- Se o aluno marcar: percurso GPS; detalhes (voltas, temperatura, aparelho, nome, anotações, tênis, esforço); o arquivo original completo, que pode conter peso, altura e idade.
- Fica no banco de dados, visível ao aluno e ao treinador, e entra nas cópias de segurança (mantidas por 14 dias).
- Os “detalhes” e o arquivo original não vão à inteligência artificial. O envio dos demais dados à Anthropic só acontece com autorização do aluno e com a função ligada no servidor (hoje desligada).

## Texto de autorização (versão 1.1, de 14/12/2026)

**Importar seu histórico de treinos**

Envie os arquivos dos seus treinos antigos (FIT, GPX, TCX, um ZIP com eles ou o ZIP exportado pelo Strava, com a planilha). Escolha o que o Panzeri Run pode guardar.

Ao autorizar, você permite que o Panzeri Run leia os arquivos que você enviar e guarde e use os dados dos treinos: data e horário, duração, distância, ritmo e velocidade, frequência cardíaca, cadência, potência, calorias e, se você marcar “Percurso GPS”, o trajeto, a localização e a altitude. Se você marcar “Detalhes dos treinos”, guardamos também o que mais o arquivo trouxer sobre cada treino: voltas, dinâmica de corrida, temperatura, aparelho, nome do treino e anotações e, pela planilha do Strava, tênis, esforço percebido e treinos registrados à mão. Se você marcar “Arquivo original”, guardamos o arquivo completo, com tudo o que ele contém (inclusive o trajeto e dados do seu perfil gravados pelo aparelho, como peso, altura e idade); sem essa marcação ele não é guardado. Usamos esses dados para acompanhar o seu treinamento, a sua evolução e o seu histórico, e o seu treinador também pode vê-los.

Envie somente arquivos de treinos seus. Nós não nos conectamos ao aplicativo ou relógio de onde o arquivo veio: recebemos apenas o que você enviar.

Inteligência artificial: os dados que você autorizar, incluindo o percurso GPS, podem ser enviados à Anthropic, fornecedora da tecnologia de inteligência artificial usada pelo Panzeri Run (o Atlas), o que pode envolver transferência internacional de dados, conforme a Política de Privacidade. Você pode desligar esse uso a qualquer momento.

Você pode retirar esta autorização quando quiser e pedir a exclusão dos treinos importados.

**Caixas (todas opcionais):** Treinos dos arquivos; Percurso GPS (dado sensível); Detalhes dos treinos; Arquivo original; Usar os treinos importados nas análises com inteligência artificial.

**Confirmação:** “Os arquivos são de treinos meus. Autorizo o Panzeri Run a ler, guardar e utilizar os dados marcados, para acompanhamento e gestão do meu treinamento, incluindo as análises com inteligência artificial e o envio dos dados necessários à Anthropic, como descrito acima.”

## Perguntas
1. O consentimento é suficiente para dados de saúde e localização (LGPD, dado sensível)?
2. A frase de confirmação cita inteligência artificial mesmo quando essa caixa não é marcada. Precisa mudar?
3. Podemos guardar o arquivo original completo? Por quanto tempo?
4. Importar arquivo exportado de Strava, Garmin, Polar ou COROS esbarra nos termos desses serviços, inclusive no uso por inteligência artificial?
5. Há cuidado adicional para menores de idade?
6. O que a Política de Privacidade e as declarações das lojas precisam dizer a mais?
