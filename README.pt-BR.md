# Taskbar Tray

Mantenha na barra do Zorin os indicadores que você mais usa e recolha os demais atrás de uma seta. Abra a bandeja para acessar os controles de cada aplicativo e arraste os indicadores para organizá-los.

[Baixar a versão mais recente](https://github.com/Alexsander33set/taskbar-tray/releases/latest) · [Relatar um problema](https://github.com/Alexsander33set/taskbar-tray/issues) · [Read in English](README.md)

![Taskbar Tray aberta com duas linhas de indicadores acima da barra do Zorin](docs/tray-open.png)

## Instalação

A Taskbar Tray foi projetada e testada no **GNOME Shell 46 em Wayland**, com **Zorin Taskbar** e **Zorin AppIndicator**. Mantenha as duas extensões do Zorin ativadas.

1. Baixe o arquivo `taskbar-tray@sander.local.shell-extension.zip` na [versão mais recente](https://github.com/Alexsander33set/taskbar-tray/releases/latest).
2. Na pasta do download, execute:

   ```sh
   gnome-extensions install --force taskbar-tray@sander.local.shell-extension.zip
   ```

3. Encerre a sessão e entre novamente. Depois, ative **Taskbar Tray** no aplicativo **Extensões**.

## Como usar

- Clique na seta para abrir a bandeja. Clique novamente na seta ou fora da bandeja para fechá-la.
- Use os ícones como na barra. Os indicadores mantêm as ações do aplicativo e podem exibir texto, como porcentagens.
- Arraste um indicador sobre outro para mudar a ordem. A ordem é mantida entre sessões.
- Clique com o botão direito na seta ou abra **Extensões → Taskbar Tray → Preferências**. Ligue a opção de um indicador para recolhê-lo na bandeja ou desligue para deixá-lo na barra.

Os indicadores fornecidos pelo Zorin AppIndicator entram na bandeja por padrão. Os demais itens continuam na barra até você movê-los nas preferências. A lista acompanha os itens da sessão, como relógio, menu do sistema e indicadores de dispositivos do Zorin Connect, quando disponíveis. Se a bandeja ficar vazia, a seta desaparece e as preferências continuam acessíveis pelo aplicativo Extensões.

A interface segue o idioma da sessão e está disponível em inglês e português. Os nomes, a posição e a ordem dos indicadores são armazenados localmente.

## Compilação e testes

As instruções de empacotamento e os requisitos dos testes estão no [guia em inglês](README.md#build-and-test). Desativar a Taskbar Tray devolve os indicadores ao painel.

## Suporte

Ao [relatar um problema](https://github.com/Alexsander33set/taskbar-tray/issues/new), informe as versões do GNOME Shell e da Taskbar Tray, o indicador afetado e os passos para reproduzir. Recorte notificações pessoais ou conteúdo da área de transferência das capturas de tela.

[GPL-2.0-or-later](LICENSE)
