# Vila Serena em destaque e atualização dos projetos vendidos

## Alterações na página inicial
- Atualizar a Vila Serena com as 10 imagens enviadas: duas vistas aéreas do condomínio e oito renders de fachadas, piscina, jardim e estacionamento.
- Usar `CAM_03.webp` como imagem principal, por mostrar a piscina, a arquitetura e a envolvência numa composição adequada ao cartão panorâmico. As restantes imagens ficam na galeria da ficha, com as vistas aéreas no início para dar contexto ao condomínio.
- Colocar a Vila Serena no cartão grande "Projeto em Destaque", no topo da secção de projetos, substituindo a Abyss House nesse lugar.
- Manter o Camacha Residences no início da grelha normal; a Abyss House volta a aparecer nessa grelha e os restantes projetos conservam a ordem atual.

## Estados de venda
- Bridge House: Vendido / Sold.
- Mont House: Vendido / Sold.
- Abyss House: Vendido / Sold.
- Nas três fichas, mostrar o selo de vendido, retirar o preço "Sob consulta" e atualizar também o campo "Estado" para "Vendido" ou "Sold", evitando manter "Em Projeto" ou "Em Construção".
- Não alterar descrições, características, localizações ou estados dos outros projetos.

## Verificação
- Conferir a página inicial em desktop e mobile: Vila Serena em destaque, Camacha no início da grelha e imagens sem cortes desadequados.
- Abrir a ficha da Vila Serena e percorrer a galeria para confirmar as novas imagens.
- Abrir Bridge House, Mont House e Abyss House em português e inglês para confirmar o selo, o estado e a ausência de preço.
- Confirmar que a compilação e o preview não apresentam erros.

## Detalhes técnicos
- Carregar as imagens enviadas como assets CDN com nomes `villa-serena-aerial-1.jpg`, `villa-serena-aerial-2.jpg` e `villa-serena-cam-02.webp` a `villa-serena-cam-10.webp`, criando os respetivos ficheiros `.asset.json` em `src/assets/`.
- Editar `src/components/ProjectsSection.tsx`: substituir o import antigo `property-1.jpg`, importar os novos assets, atualizar `image` e `gallery` da Vila Serena e ajustar a montagem final de `featured` e `list`.
- Aplicar `sold: true` e o estado bilingue aos três projetos vendidos. O `ProjectModal` já trata o selo e esconde o preço quando `sold` está ativo, pelo que não precisa de alteração.
