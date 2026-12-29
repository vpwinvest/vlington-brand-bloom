# Atualizar as imagens do Camacha Residences

## Imagens a utilizar
O PDF «ARQUITETURA_20261119.pdf» identifica o projeto como «CAMACHA — LOTE 03» e contém seis imagens de exteriores nas páginas 10, 11 e 12. No site, o projeto chama-se Camacha Residences e apresenta atualmente quatro imagens.

- Substituir as quatro imagens atuais pelas seis imagens do novo PDF.
- Usar como imagem principal a perspetiva de esquina na metade inferior da página 10, que mostra a entrada, as varandas e duas fachadas.
- Ordenar a galeria: imagem principal; vista superior da página 10; vista superior da página 11; vista aérea inferior da página 11; perspetiva superior da página 12; fachada inferior da página 12.
- Extrair apenas as imagens, sem margens, títulos ou rodapé das folhas, preservando a qualidade e as proporções originais.
- Não incluir plantas nem cortes técnicos nesta atualização.

## O que se mantém
- Nome Camacha Residences, descrição, características, localização, estado e preço sob consulta.
- Vila Serena em destaque e Camacha no início da grelha dos restantes projetos.
- Restantes projetos e respetivas imagens sem alterações.
- Sem geração de imagens nem alterações ao desenho arquitetónico apresentado no PDF.

## Verificação
- Confirmar a nova imagem principal no cartão e no topo da ficha.
- Confirmar as seis imagens da galeria e a abertura de cada uma em tamanho ampliado.
- Verificar enquadramento e carregamento em computador e telemóvel, em português e inglês.
- Validar a compilação. Não publicar automaticamente.

## Detalhes técnicos
- Extrair os seis renders das páginas 10–12 e guardar novas referências de imagens no armazenamento de ficheiros do projeto, sem eliminar os ficheiros antigos usados por versões publicadas.
- Alterar apenas os imports do Camacha e os campos `image` e `gallery` em `src/components/ProjectsSection.tsx`.
- Reutilizar a galeria e a visualização ampliada existentes em `ProjectModal`, sem modificar a sua lógica.
