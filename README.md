# Trampo-Acessivel

Site de vagas de emprego para Pessoas com Deficiência (PcD), feito com HTML, CSS e JavaScript puro. É um protótipo front-end: os dados ficam no navegador (localStorage), sem servidor.

Link da aplicação: https://estevan-pulupa.github.io/Trampo-Acessivel/

Deploy e funcionamento: O index.html fica na raiz do repositório e todos os caminhos de CSS, JS e imagens são relativos (css/style.css, js/app.js, img/...). Não há etapa de build nem dependência local, então o GitHub Pages serve o site direto, sem tela em branco nem lista de pastas. As páginas internas verificam o login e, sem ele, levam para a tela de entrar.

Interatividade sem recarregamento: Todos os formulários (cadastro, login, currículo, atualizar perfil, filtros e barra de busca) usam addEventListener('submit', ...) com event.preventDefault(). Favoritar e desfavoritar, enviar currículo, filtrar vagas, buscar e atualizar informações do perfil mudam a tela via JavaScript, sem recarregar a página. Ao concluir o cadastro ou o login, o JavaScript leva o usuário à tela inicial (navegação entre telas, não recarga do formulário).

Persistência de dados: Tudo é guardado no localStorage e continua na tela depois do F5: contas e sessão, dados do perfil, currículo, vagas favoritas e vagas com currículo enviado (botão cinza "Currículo enviado!"). Os dados ficam separados por usuário.

Estabilidade do console: Testado com navegador automatizado (Playwright) percorrendo todas as telas e ações (cadastro, login, filtros, favoritos, envio, perfil, currículo e anexo de PDF), em 360, 390, 768 e 1280 px de largura: nenhum erro no console. O acesso ao localStorage é protegido com try/catch.

Adaptabilidade e responsividade + acessibilidade: Responsivo: layout testado em 360, 390 e 768 px sem rolagem horizontal; grades viram uma coluna e os atalhos laterais viram uma barra na base no celular.
