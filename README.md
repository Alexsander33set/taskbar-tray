# Taskbar Tray

Bandeja recolhível para a Zorin Taskbar no GNOME Shell 46 em Wayland. Clique na seta para abrir ou fechar. Um clique fora fecha a bandeja, inclusive sobre uma janela de aplicativo. Passe o ponteiro sobre a seta por um segundo para ver a dica.

Dentro da grade, cada ícone mantém as ações do aplicativo. Arraste um ícone sobre outro para mudar sua posição. A grade acomoda indicadores com texto, como porcentagens. A ordem é salva por aplicativo.

## Escolher o que fica na barra

Clique com o botão direito na seta da bandeja ou abra **Extensões → Taskbar Tray → Preferências**. Ligue a opção de um item para recolhê-lo na bandeja. Desligue para devolvê-lo à barra. As preferências continuam acessíveis quando todos os itens estão na barra e a seta desaparece.

Por padrão, a bandeja recolhe os ícones fornecidos pelo Zorin AppIndicator. Os demais controles da Right Box ficam na barra. Quando presentes, Click Current, indicadores de dispositivo do Zorin Connect, relógio e menu do sistema também podem ser selecionados. As escolhas são salvas por item. A lista acompanha os indicadores disponíveis na sessão.

## Instalação local

Para gerar o pacote, instale as ferramentas GNU gettext (comando `msgfmt`). Na pasta do projeto, execute:

```sh
gnome-extensions pack --extra-source=LICENSE --podir=po --force .
gnome-extensions install --force taskbar-tray@sander.local.shell-extension.zip
```

Após instalar ou atualizar, encerre e abra a sessão do Zorin. Na primeira instalação, ative **Taskbar Tray** no aplicativo Extensões. Mantenha **Zorin AppIndicator** ativo para os indicadores de aplicativos. Desativar **Taskbar Tray** devolve os itens ao painel.

## Idioma

A extensão segue as preferências de idioma da sessão usando gettext. Os textos de origem estão em inglês. O catálogo em `po/pt.po` fornece as traduções em português, inclusive para pt_BR.

## Teste de integração

Execute `bash tests/wayland.sh` em um ambiente com GNOME Shell 46, Zorin Taskbar e GTK 3 para Python. O teste abre uma sessão Wayland isolada, move um ponteiro virtual e verifica a entrega de cliques sobre uma janela GTK.

## Suporte e segurança

O alvo validado é o GNOME Shell 46 em Wayland com Zorin Taskbar e Zorin AppIndicator. A suíte local requer as duas extensões do Zorin, GNU gettext, Python com GTK 3 e libayatana-appindicator3. O teste usa um mouse virtual e uma janela Wayland. Há cobertura para clique simples, sequência de duplo clique, arraste interno, fechamento fora da grade, menus e reinício de aplicativos. Touch e touchpad ainda não foram validados.

As preferências guardam localmente os nomes e identificadores dos indicadores, sua posição e sua ordem. A extensão usa o menu original de cada indicador e não lê o histórico do Clipboard Indicator. O pacote de distribuição contém apenas o código da extensão, estilos, metadados, esquema de configurações, traduções compiladas e licença.

Para relatar uma falha, informe as versões do GNOME Shell e da extensão, o indicador afetado e os passos para reproduzir. Recorte capturas de tela que possam conter histórico de área de transferência ou notificações pessoais.

## Licença

GPL-2.0-or-later. Consulte [LICENSE](LICENSE).
