/**
 * Primeiro item do Tab em todas as páginas: pula o cabeçalho e o menu e leva
 * direto ao conteúdo. Fica invisível até receber o foco pelo teclado.
 * O destino é o <main id="conteudo" tabIndex={-1}> do layout.
 */
export function SkipLink({ label }: { label: string }) {
  return (
    <a
      href="#conteudo"
      onClick={(event) => {
        // Sem mudar o endereço (#conteudo), que o roteador trataria como navegação.
        event.preventDefault();
        const main = document.getElementById('conteudo');
        main?.focus();
        main?.scrollIntoView();
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-lg focus:bg-cocoa focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-surface"
    >
      {label}
    </a>
  );
}
