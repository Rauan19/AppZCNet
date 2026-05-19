---
name: Zcnet Digital Experience
colors:
  surface: '#fbf8fe'
  surface-dim: '#dcd9de'
  surface-bright: '#fbf8fe'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f2f8'
  surface-container: '#f0edf2'
  surface-container-high: '#eae7ed'
  surface-container-highest: '#e4e1e7'
  on-surface: '#1b1b1f'
  on-surface-variant: '#454652'
  inverse-surface: '#303034'
  inverse-on-surface: '#f3f0f5'
  outline: '#757684'
  outline-variant: '#c5c5d4'
  surface-tint: '#4456b6'
  primary: '#4153b4'
  on-primary: '#ffffff'
  primary-container: '#5b6dcf'
  on-primary-container: '#fffbff'
  inverse-primary: '#bac3ff'
  secondary: '#4e56ac'
  on-secondary: '#ffffff'
  secondary-container: '#99a1fd'
  on-secondary-container: '#2c3389'
  tertiary: '#585c66'
  on-tertiary: '#ffffff'
  tertiary-container: '#71747f'
  on-tertiary-container: '#fefcff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#dee0ff'
  primary-fixed-dim: '#bac3ff'
  on-primary-fixed: '#00105a'
  on-primary-fixed-variant: '#293d9d'
  secondary-fixed: '#e0e0ff'
  secondary-fixed-dim: '#bec2ff'
  on-secondary-fixed: '#010568'
  on-secondary-fixed-variant: '#363d93'
  tertiary-fixed: '#e0e2ef'
  tertiary-fixed-dim: '#c3c6d2'
  on-tertiary-fixed: '#181b24'
  on-tertiary-fixed-variant: '#434751'
  background: '#fbf8fe'
  on-background: '#1b1b1f'
  surface-variant: '#e4e1e7'
typography:
  display-lg:
    fontFamily: Manrope
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.01em
  title-sm:
    fontFamily: Manrope
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-md:
    fontFamily: Manrope
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Manrope
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-caps:
    fontFamily: Manrope
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  container-margin: 24px
  stack-gap-lg: 32px
  stack-gap-md: 16px
  stack-gap-sm: 8px
  card-padding: 24px
  section-padding: 40px
---

## Brand & Style

O objetivo deste sistema de design é transmitir confiança, eficiência técnica e transparência. A personalidade da marca é centrada no conceito de "conectividade sem esforço", eliminando fricções visuais para que o usuário sinta que o serviço de internet é invisível e onipresente.

O estilo escolhido é o **Minimalismo Corporativo Moderno**. Esta abordagem utiliza o espaço em branco não apenas como estética, mas como uma ferramenta funcional para reduzir a carga cognitiva. A interface evita ornamentos desnecessários, focando em hierarquia clara, tipografia robusta e uma paleta de cores que equilibra a sobriedade do azul com a modernidade do roxo. O resultado é uma experiência que se sente premium, objetiva e extremamente limpa, alinhada aos padrões de excelência de fintechs e grandes operadoras de telecomunicações.

## Colors

A paleta de cores é fundamentada em um "Azul Periwinkle" — um tom de azul com uma infusão sutil de violeta que evoca inovação e calma. 

- **Primary (#6C7EE1):** Utilizado para ações principais (CTAs), ícones ativos e elementos de destaque que guiam o fluxo do usuário.
- **Secondary (#9BA3FF):** Uma variação mais suave para estados de hover, ilustrações secundárias ou elementos de interface menos urgentes.
- **Surface & Background:** O branco puro (#FFFFFF) domina a interface para maximizar a claridade. O tom de suporte (#F0F2FF) é aplicado em fundos de seção e cards para criar uma separação visual suave sem o uso de linhas pesadas.
- **Typography:** O uso de um cinza quase preto (#1A1A1E) garante legibilidade máxima e um contraste moderno contra o fundo branco.

## Typography

Este sistema de design utiliza a família **Manrope** em todos os níveis. A escolha se deve ao seu equilíbrio geométrico e legibilidade excepcional em telas digitais, mantendo um tom tecnológico, porém amigável.

A hierarquia é construída através de variações significativas de peso (Weight) e tamanho. Títulos principais utilizam pesos Bold (700) para ancorar a atenção do usuário, enquanto o corpo do texto mantém um peso Regular (400) com espaçamento entre linhas generoso para facilitar a leitura rápida de informações técnicas de planos e faturas. Labels e categorias pequenas utilizam o peso Bold com leve tracking (espaçamento entre letras) para diferenciar metadados de conteúdos narrativos.

## Layout & Spacing

O sistema adota um modelo de **Grade Fluida** baseada em um incremento de 8px, garantindo ritmo visual constante. 

- **Margens:** Em dispositivos móveis, utilizamos uma margem segura de 24px nas laterais para evitar que o conteúdo pareça comprimido.
- **Espaçamento Vertical:** Priorizamos o "espaço negativo" para agrupar informações logicamente. Elementos relacionados mantêm 8px ou 16px de distância, enquanto seções distintas do app são separadas por 32px ou 40px.
- **Densidade:** A densidade é baixa. Cada card ou bloco de informação deve "respirar", permitindo que o usuário processe um dado de cada vez (ex: valor da fatura isolado de detalhes técnicos do plano).

## Elevation & Depth

A profundidade neste sistema de design é comunicada de forma extremamente sutil, evitando sombras pesadas ou realismo exagerado.

1.  **Camadas Tonais:** A principal forma de hierarquia é o contraste entre o fundo da página (geralmente branco ou um cinza azulado muito claro) e os containers.
2.  **Sombras Ambiente:** Utilizamos sombras de "baixa densidade". Elas possuem um raio de desfoque (blur) amplo (20px a 30px) e uma opacidade muito baixa (entre 4% e 6%), levemente matizadas com o tom primário para evitar o aspecto "sujo" do preto puro.
3.  **Bordas de Baixo Contraste:** Para separar elementos dentro de um mesmo card, preferimos o uso de linhas finas (1px) em tons neutros muito claros em vez de novas sombras.

## Shapes

O sistema de formas é amigável e moderno, utilizando cantos arredondados para suavizar a interface tecnológica.

- **Cards Principais:** Utilizam um raio de 16px (1rem), criando uma aparência de "bolha" de conteúdo que se destaca do fundo.
- **Botões e Inputs:** Adotam o estilo **Pill-shaped** (totalmente arredondados nas laterais) para botões de ação principal, reforçando o aspecto de interatividade e suavidade.
- **Elementos de Feedback:** Pequenas tags e chips utilizam um raio de 8px para manter a consistência com os containers maiores, mas em uma escala reduzida.

## Components

### Buttons
Os botões primários são preenchidos com a cor primária e utilizam texto branco em negrito. Devem ter altura mínima de 56px para facilitar o toque. Botões secundários utilizam apenas o contorno ou fundos em tons pastéis (tertiary color).

### Cards
Os cards são o coração da interface. Devem ter fundo branco, bordas arredondadas de 16px e uma sombra quase imperceptível. O conteúdo interno deve respeitar o padding de 24px em todos os lados.

### Input Fields
Campos de entrada possuem bordas finas em cinza claro que se transformam na cor primária quando em foco. O rótulo (label) deve estar sempre visível acima do campo para evitar confusão durante o preenchimento.

### Chips & Status
Para estados como "Pago", "Aberto" ou "Vencido", utilizamos chips com fundos coloridos em baixa opacidade e texto na mesma cor em tom mais escuro, garantindo legibilidade e uma estética moderna.

### Bottom Navigation
A barra de navegação inferior deve ser puramente branca, com ícones lineares finos. O item ativo recebe a cor primária e, opcionalmente, um pequeno indicador visual (ponto ou traço) abaixo do ícone.